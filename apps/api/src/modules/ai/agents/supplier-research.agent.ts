import { Injectable } from '@nestjs/common';
import { AiProviderService } from '../../integrations/ai-provider.service';
import { TavilyService } from '../../integrations/tavily.service';
import {
  buildSupplierResearchPrompt,
  SUPPLIER_RESEARCH_PROMPT_VERSION,
  SupplierResearchOutput,
  SupplierResearchOutputSchema,
} from '../prompts/supplier-research.prompt';

@Injectable()
export class SupplierResearchAgent {
  readonly promptVersion = SUPPLIER_RESEARCH_PROMPT_VERSION;

  constructor(
    private readonly aiProvider: AiProviderService,
    private readonly tavily: TavilyService,
  ) {}

  async run(input: {
    productName: string;
    quantity: number;
    unit: string;
    targetCountries: string[];
  }): Promise<{ output: SupplierResearchOutput; isDemo: boolean; queries: string[] }> {
    const queries = input.targetCountries.map(
      (country) => `${input.productName} exporter supplier ${country} wholesale`,
    );

    const allResults: unknown[] = [];
    let tavilyDemo = false;

    for (const q of queries.slice(0, 3)) {
      const res = await this.tavily.searchSuppliers(q, 4);
      if (res.isDemo) tavilyDemo = true;
      allResults.push(...res.results);
    }

    const model = this.aiProvider.createChatModel();
    if (!model) {
      // Demo Mode fallback
      const demoSuppliers = (allResults as Array<{ title: string; url: string; content: string }>).map(
        (r, idx) => ({
          companyName: r.title.replace(/^Demo Result:\s*/i, '').split(' - ')[0] || `Demo Supplier ${idx + 1}`,
          country: input.targetCountries[idx % input.targetCountries.length] || 'India',
          website: r.url,
          email: null,
          productCategory: input.productName,
          productDescription: r.content,
          sourceUrl: r.url,
          sourceTitle: r.title,
          verificationStatus: 'UNVERIFIED' as const,
          confidenceNotes: 'نتيجة بحث تجريبية (Demo Mode) — غير موثقة',
        }),
      );

      const parsed = SupplierResearchOutputSchema.parse({
        suppliers: demoSuppliers,
        summaryAr: `تم العثور على ${demoSuppliers.length} موردين محتملين في وضع العرض التجريبي (Demo Mode). جميع النتائج غير موثقة وتحتاج مراجعة بشرية.`,
      });

      return { output: parsed, isDemo: true, queries };
    }

    const structuredModel = model.withStructuredOutput(SupplierResearchOutputSchema);
    const prompt = buildSupplierResearchPrompt({
      ...input,
      rawSearchResults: allResults,
    });

    const output = await structuredModel.invoke(prompt);
    const validated = SupplierResearchOutputSchema.parse(output);

    return { output: validated, isDemo: tavilyDemo, queries };
  }
}

import { Injectable } from '@nestjs/common';
import { AiProviderService } from '../../integrations/ai-provider.service';
import {
  buildSupplierAnalysisPrompt,
  SUPPLIER_ANALYSIS_PROMPT_VERSION,
  SupplierAnalysisOutput,
  SupplierAnalysisOutputSchema,
} from '../prompts/supplier-analysis.prompt';

@Injectable()
export class SupplierAnalysisAgent {
  readonly promptVersion = SUPPLIER_ANALYSIS_PROMPT_VERSION;

  constructor(private readonly aiProvider: AiProviderService) {}

  async run(input: {
    productName: string;
    quantity: number;
    unit: string;
    budget: number;
    currency: string;
    quotations: Array<{
      supplierName: string;
      pricePerUnit: number;
      totalPrice: number;
      availableQuantity: number;
      shippingTerms?: string | null;
      deliveryDays?: number | null;
      certificates: string[];
    }>;
  }): Promise<{ output: SupplierAnalysisOutput; isDemo: boolean }> {
    const model = this.aiProvider.createChatModel();

    if (!model) {
      const sortedByPrice = [...input.quotations].sort((a, b) => a.totalPrice - b.totalPrice);
      const lowest = sortedByPrice[0]?.supplierName || null;
      const bestMatch =
        input.quotations.find((q) => q.availableQuantity >= input.quantity && q.certificates.length > 0)
          ?.supplierName || lowest;

      const parsed = SupplierAnalysisOutputSchema.parse({
        lowestPriceSupplier: lowest,
        bestMatchSupplier: bestMatch,
        recommendationAr: bestMatch
          ? `نوصي بمراجعة عرض المورد (${bestMatch}) كأفضل خيار متوازن، مع التحقق من الشهادات وشروط الشحن.`
          : 'لا توجد عروض أسعار كافية لتقديم توصية.',
        explanationAr:
          'تم التحليل في وضع العرض التجريبي (Demo Mode): لم يتم اختيار العرض الأرخص تلقائياً، بل تم أخذ توفر الكمية المطلوبة والشهادات بعين الاعتبار. هذه التوصية لدعم القرار وليست ضماناً لموثوقية المورد.',
        missingInfo: input.quotations.length === 0 ? ['لا توجد عروض أسعار مسجلة'] : ['تأكيد فحص الجودة قبل الشحن'],
        riskIndicators: ['الاعتماد على بيانات أولية تتطلب التحقق من مستندات التصدير'],
      });

      return { output: parsed, isDemo: true };
    }

    const structuredModel = model.withStructuredOutput(SupplierAnalysisOutputSchema);
    const prompt = buildSupplierAnalysisPrompt(input);
    const output = await structuredModel.invoke(prompt);
    const validated = SupplierAnalysisOutputSchema.parse(output);

    return { output: validated, isDemo: false };
  }
}

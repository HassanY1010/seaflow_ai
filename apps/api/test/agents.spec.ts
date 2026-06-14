import { describe, it, expect } from 'vitest';
import {
  buildSupplierResearchPrompt,
  SupplierResearchOutputSchema,
} from '../src/modules/ai/prompts/supplier-research.prompt';
import {
  buildSupplierAnalysisPrompt,
  SupplierAnalysisOutputSchema,
} from '../src/modules/ai/prompts/supplier-analysis.prompt';
import {
  buildCommunicationPrompt,
  CommunicationDraftOutputSchema,
} from '../src/modules/ai/prompts/communication.prompt';
import { AiProviderService } from '../src/modules/integrations/ai-provider.service';
import { SupplierResearchAgent } from '../src/modules/ai/agents/supplier-research.agent';
import { SupplierAnalysisAgent } from '../src/modules/ai/agents/supplier-analysis.agent';
import { CommunicationAgent } from '../src/modules/ai/agents/communication.agent';
import { TavilyService } from '../src/modules/integrations/tavily.service';

describe('Prompt Engineering & Zod Schemas', () => {
  it('builds supplier research prompt with untrusted data guard', () => {
    const prompt = buildSupplierResearchPrompt({
      productName: 'Frozen Shrimp',
      quantity: 5000,
      unit: 'KG',
      targetCountries: ['India', 'Vietnam', 'Ecuador'],
      rawSearchResults: [],
    });
    expect(prompt).toContain('UNTRUSTED DATA');
    expect(prompt).toContain('Frozen Shrimp');
  });

  it('validates SupplierResearchOutputSchema', () => {
    const parsed = SupplierResearchOutputSchema.parse({
      suppliers: [
        {
          companyName: 'Apex Marine',
          country: 'India',
          website: 'https://example.com',
          email: null,
          productCategory: 'Frozen Shrimp',
          productDescription: 'IQF Vannamei',
          sourceUrl: 'https://example.com',
          sourceTitle: 'Demo',
          verificationStatus: 'UNVERIFIED',
          confidenceNotes: 'Unverified',
        },
      ],
      summaryAr: 'تم العثور على مورد واحد',
    });
    expect(parsed.suppliers).toHaveLength(1);
    expect(parsed.suppliers[0].verificationStatus).toBe('UNVERIFIED');
  });

  it('validates SupplierAnalysisOutputSchema and CommunicationDraftOutputSchema', () => {
    const analysisPrompt = buildSupplierAnalysisPrompt({
      productName: 'Frozen Shrimp',
      quantity: 5000,
      unit: 'KG',
      budget: 25000,
      currency: 'USD',
      quotations: [],
    });
    expect(analysisPrompt).toContain('Do NOT treat the cheapest offer');

    const analysis = SupplierAnalysisOutputSchema.parse({
      lowestPriceSupplier: 'A',
      bestMatchSupplier: 'B',
      recommendationAr: 'توصية',
      explanationAr: 'تفسير',
      missingInfo: [],
      riskIndicators: [],
    });
    expect(analysis.bestMatchSupplier).toBe('B');

    const commPrompt = buildCommunicationPrompt({
      draftType: 'RFQ',
      productName: 'Frozen Shrimp',
      quantity: 5000,
      unit: 'KG',
    });
    expect(commPrompt).toContain('DRAFT only');

    const draft = CommunicationDraftOutputSchema.parse({
      subject: 'RFQ',
      body: 'Dear Sales Team',
      arabicSummary: 'ملخص',
    });
    expect(draft.subject).toBe('RFQ');
  });
});

describe('AI Provider & Agents (Demo Mode)', () => {
  it('detects unconfigured provider and falls back safely', async () => {
    const provider = new AiProviderService();
    const tavily = new TavilyService();
    const researchAgent = new SupplierResearchAgent(provider, tavily);
    const analysisAgent = new SupplierAnalysisAgent(provider);
    const commAgent = new CommunicationAgent(provider);

    const res1 = await researchAgent.run({
      productName: 'Frozen Shrimp',
      quantity: 5000,
      unit: 'KG',
      targetCountries: ['India', 'Vietnam', 'Ecuador'],
    });
    expect(res1.isDemo).toBe(true);
    expect(res1.output.suppliers.length).toBeGreaterThan(0);

    const res2 = await analysisAgent.run({
      productName: 'Frozen Shrimp',
      quantity: 5000,
      unit: 'KG',
      budget: 25000,
      currency: 'USD',
      quotations: [
        {
          supplierName: 'Apex Marine',
          pricePerUnit: 4.85,
          totalPrice: 24250,
          availableQuantity: 5000,
          certificates: ['HACCP'],
        },
      ],
    });
    expect(res2.isDemo).toBe(true);
    expect(res2.output.bestMatchSupplier).toBe('Apex Marine');

    const res3 = await commAgent.run({
      draftType: 'RFQ',
      productName: 'Frozen Shrimp',
      quantity: 5000,
      unit: 'KG',
    });
    expect(res3.isDemo).toBe(true);
    expect(res3.output.subject).toContain('Frozen Shrimp');
  });
});

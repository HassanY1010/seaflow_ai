import { z } from 'zod';
import { SHARED_SYSTEM_RULES } from './shared-system.prompt';

export const SUPPLIER_ANALYSIS_PROMPT_VERSION = '1.0.0';

export const SupplierAnalysisOutputSchema = z.object({
  lowestPriceSupplier: z.string().nullable(),
  bestMatchSupplier: z.string().nullable(),
  recommendationAr: z.string(),
  explanationAr: z.string(),
  missingInfo: z.array(z.string()),
  riskIndicators: z.array(z.string()),
});

export type SupplierAnalysisOutput = z.infer<typeof SupplierAnalysisOutputSchema>;

export function buildSupplierAnalysisPrompt(input: {
  productName: string;
  quantity: number;
  unit: string;
  budget: number;
  currency: string;
  quotations: unknown[];
}): string {
  return `${SHARED_SYSTEM_RULES}

AGENT IDENTITY: Supplier Analysis Agent (v${SUPPLIER_ANALYSIS_PROMPT_VERSION})
OBJECTIVE: Analyze and compare supplier quotations transparently.
INPUT REQUEST:
- Product: ${input.productName}
- Required Quantity: ${input.quantity} ${input.unit}
- Budget: ${input.budget} ${input.currency}

QUOTATIONS:
${JSON.stringify(input.quotations, null, 2)}

RULES:
- Do NOT treat the cheapest offer as automatically the best offer.
- Evaluate price, quantity availability, shipping terms, delivery days, and certificates.
- Identify missing information and risk indicators.
- Write recommendationAr and explanationAr in clear professional Arabic, explicitly stating that this is decision support and not a guarantee of supplier reliability.
`;
}

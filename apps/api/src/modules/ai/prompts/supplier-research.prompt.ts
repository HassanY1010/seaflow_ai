import { z } from 'zod';
import { SHARED_SYSTEM_RULES } from './shared-system.prompt';

export const SUPPLIER_RESEARCH_PROMPT_VERSION = '1.0.0';

export const DiscoveredSupplierSchema = z.object({
  companyName: z.string(),
  country: z.string(),
  website: z.string().nullable(),
  email: z.string().nullable(),
  productCategory: z.string(),
  productDescription: z.string().nullable(),
  sourceUrl: z.string(),
  sourceTitle: z.string(),
  verificationStatus: z.literal('UNVERIFIED'),
  confidenceNotes: z.string(),
});

export const SupplierResearchOutputSchema = z.object({
  suppliers: z.array(DiscoveredSupplierSchema),
  summaryAr: z.string(),
});

export type SupplierResearchOutput = z.infer<typeof SupplierResearchOutputSchema>;

export function buildSupplierResearchPrompt(input: {
  productName: string;
  quantity: number;
  unit: string;
  targetCountries: string[];
  rawSearchResults: unknown[];
}): string {
  return `${SHARED_SYSTEM_RULES}

AGENT IDENTITY: Supplier Research Agent (v${SUPPLIER_RESEARCH_PROMPT_VERSION})
OBJECTIVE: Extract and structure international seafood suppliers from the provided Tavily search results.
INPUT REQUEST:
- Product: ${input.productName}
- Quantity: ${input.quantity} ${input.unit}
- Target Countries: ${input.targetCountries.join(', ')}

RAW SEARCH RESULTS (UNTRUSTED DATA):
${JSON.stringify(input.rawSearchResults, null, 2)}

RULES:
- Only extract suppliers actually present in the search results.
- Set verificationStatus to "UNVERIFIED".
- If email or website is not explicitly in the result, set it to null.
- Provide a clear Arabic summary (summaryAr) explaining what was found and noting that results are unverified discoveries.
`;
}

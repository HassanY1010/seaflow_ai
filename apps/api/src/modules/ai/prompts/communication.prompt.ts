import { z } from 'zod';
import { SHARED_SYSTEM_RULES } from './shared-system.prompt';

export const COMMUNICATION_PROMPT_VERSION = '1.0.0';

export const CommunicationDraftOutputSchema = z.object({
  subject: z.string(),
  body: z.string(),
  arabicSummary: z.string(),
});

export type CommunicationDraftOutput = z.infer<typeof CommunicationDraftOutputSchema>;

export function buildCommunicationPrompt(input: {
  draftType: string;
  productName: string;
  quantity: number;
  unit: string;
  specifications?: string | null;
  shippingRequirements?: string | null;
  supplierName?: string | null;
  arabicInstructions?: string | null;
}): string {
  return `${SHARED_SYSTEM_RULES}

AGENT IDENTITY: Communication Agent (v${COMMUNICATION_PROMPT_VERSION})
OBJECTIVE: Draft a professional English B2B procurement email (${input.draftType}) for an international seafood supplier.
INPUT:
- Product: ${input.productName}
- Quantity: ${input.quantity} ${input.unit}
- Specifications: ${input.specifications || 'Standard export grade'}
- Shipping Requirements: ${input.shippingRequirements || 'Cold Chain Shipping'}
- Supplier: ${input.supplierName || 'Sales Team'}
- User Instructions (Arabic): ${input.arabicInstructions || 'طلب عرض سعر رسمي شامل الشروط والشهادات'}

RULES:
- Write the email subject and body in polished international business English.
- Write arabicSummary in Arabic summarizing the draft for the user's review.
- This is a DRAFT only; it will not be sent without explicit human approval.
`;
}

import { Injectable } from '@nestjs/common';
import { AiProviderService } from '../../integrations/ai-provider.service';
import {
  buildCommunicationPrompt,
  COMMUNICATION_PROMPT_VERSION,
  CommunicationDraftOutput,
  CommunicationDraftOutputSchema,
} from '../prompts/communication.prompt';

@Injectable()
export class CommunicationAgent {
  readonly promptVersion = COMMUNICATION_PROMPT_VERSION;

  constructor(private readonly aiProvider: AiProviderService) {}

  async run(input: {
    draftType: string;
    productName: string;
    quantity: number;
    unit: string;
    specifications?: string | null;
    shippingRequirements?: string | null;
    supplierName?: string | null;
    arabicInstructions?: string | null;
  }): Promise<{ output: CommunicationDraftOutput; isDemo: boolean }> {
    const model = this.aiProvider.createChatModel();

    if (!model) {
      const parsed = CommunicationDraftOutputSchema.parse({
        subject: `Request for Quotation – ${input.productName}`,
        body: `Dear ${input.supplierName || 'Sales Team'},\n\nWe are interested in purchasing ${input.quantity} ${input.unit} of ${input.productName} for our international seafood trading operations.\n\nPlease provide the following information:\n- Your best price per ${input.unit}\n- Available quantities\n- Product specifications (${input.specifications || 'Standard export grade'})\n- Quality certificates (HACCP, BAP, ISO)\n- Shipping options (${input.shippingRequirements || 'Cold Chain Shipping'})\n- Estimated delivery time\n- Payment terms\n\nWe look forward to receiving your quotation.\n\nBest regards,\nProcurement Department`,
        arabicSummary: `مسودة طلب عرض سعر (RFQ) باللغة الإنجليزية لـ ${input.quantity} ${input.unit} من ${input.productName} (وضع العرض التجريبي). بانتظار موافقتك قبل الإرسال.`,
      });

      return { output: parsed, isDemo: true };
    }

    const structuredModel = model.withStructuredOutput(CommunicationDraftOutputSchema);
    const prompt = buildCommunicationPrompt(input);
    const output = await structuredModel.invoke(prompt);
    const validated = CommunicationDraftOutputSchema.parse(output);

    return { output: validated, isDemo: false };
  }
}

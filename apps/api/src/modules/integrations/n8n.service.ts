import { Injectable, Logger } from '@nestjs/common';

export interface N8nTriggerResult {
  triggered: boolean;
  fallback: boolean;
  message?: string;
  data?: unknown;
}

@Injectable()
export class N8nService {
  private readonly logger = new Logger(N8nService.name);

  isConfigured(): boolean {
    return Boolean(process.env.N8N_BASE_URL?.trim() && process.env.N8N_WEBHOOK_SECRET?.trim());
  }

  async triggerWebhook(
    workflowPath: string,
    payload: Record<string, unknown>,
    idempotencyKey: string,
  ): Promise<N8nTriggerResult> {
    if (!this.isConfigured()) {
      this.logger.warn('n8n not configured; using controlled backend workflow fallback.');
      return {
        triggered: false,
        fallback: true,
        message: 'تم تنفيذ مسار العمل عبر النظام الخلفي البديل (n8n غير مهيأ)',
      };
    }

    const baseUrl = process.env.N8N_BASE_URL!.replace(/\/$/, '');
    const url = `${baseUrl}/webhook/${workflowPath}`;
    const maxAttempts = 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-N8N-Webhook-Secret': process.env.N8N_WEBHOOK_SECRET!,
            'X-Idempotency-Key': idempotencyKey,
          },
          signal: controller.signal,
          body: JSON.stringify(payload),
        });

        if (response.ok) {
          return {
            triggered: true,
            fallback: false,
            data: await response.json().catch(() => ({})),
          };
        }

        if (response.status >= 500 && attempt < maxAttempts) {
          this.logger.warn(`n8n returned ${response.status}, retrying (${attempt}/${maxAttempts})...`);
          continue;
        }

        throw new Error(`n8n webhook failed: ${response.status}`);
      } catch (error) {
        if (attempt === maxAttempts) {
          this.logger.error(
            `n8n webhook unreachable after ${maxAttempts} attempts; falling back to backend.`,
            error instanceof Error ? error.message : String(error),
          );
          return {
            triggered: false,
            fallback: true,
            message: 'تعذر الوصول إلى n8n؛ تم تنفيذ المسار عبر النظام الخلفي البديل.',
          };
        }
      } finally {
        clearTimeout(timeout);
      }
    }

    return {
      triggered: false,
      fallback: true,
      message: 'تم تنفيذ مسار العمل عبر النظام الخلفي البديل.',
    };
  }
}

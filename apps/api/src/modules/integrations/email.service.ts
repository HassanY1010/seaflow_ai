import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  isConfigured(): boolean {
    return Boolean(process.env.EMAIL_PROVIDER_API_KEY?.trim());
  }

  async sendEmail(to: string, subject: string, body: string): Promise<{ sent: boolean; provider: string; message: string }> {
    if (!this.isConfigured()) {
      this.logger.warn('EMAIL_PROVIDER_API_KEY not configured; draft remains unsent for manual copy.');
      return {
        sent: false,
        provider: 'none',
        message: 'مزود البريد الإلكتروني غير مهيأ. يمكنك نسخ المسودة وإرسالها يدوياً.',
      };
    }

    // Production Resend API integration
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.EMAIL_PROVIDER_API_KEY}`,
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'procurement@seaflow.ai',
        to,
        subject,
        text: body,
      }),
    });

    if (!response.ok) {
      throw new Error(`Email provider error: ${response.status}`);
    }

    return {
      sent: true,
      provider: 'resend',
      message: 'تم إرسال البريد الإلكتروني بنجاح',
    };
  }
}

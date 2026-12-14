import { Global, Module } from '@nestjs/common';
import { ExaService } from './exa.service';
import { AiProviderService } from './ai-provider.service';
import { N8nService } from './n8n.service';
import { EmailService } from './email.service';

@Global()
@Module({
  providers: [ExaService, AiProviderService, N8nService, EmailService],
  exports: [ExaService, AiProviderService, N8nService, EmailService],
})
export class IntegrationsModule {}

import { Global, Module } from '@nestjs/common';
import { TavilyService } from './tavily.service';
import { AiProviderService } from './ai-provider.service';
import { N8nService } from './n8n.service';
import { EmailService } from './email.service';

@Global()
@Module({
  providers: [TavilyService, AiProviderService, N8nService, EmailService],
  exports: [TavilyService, AiProviderService, N8nService, EmailService],
})
export class IntegrationsModule {}

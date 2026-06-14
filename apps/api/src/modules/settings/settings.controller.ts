import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { AiProviderService } from '../integrations/ai-provider.service';
import { TavilyService } from '../integrations/tavily.service';
import { N8nService } from '../integrations/n8n.service';
import { EmailService } from '../integrations/email.service';

@ApiTags('Settings')
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard)
@Controller()
export class SettingsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiProvider: AiProviderService,
    private readonly tavily: TavilyService,
    private readonly n8n: N8nService,
    private readonly email: EmailService,
  ) {}

  @Get('settings')
  async getSettings(@CurrentUser() user: RequestUser) {
    const config = await this.prisma.integrationConfiguration.findUnique({
      where: { organizationId: user.organizationId },
    });
    return {
      config,
      activeAi: this.aiProvider.getActiveConfig(),
    };
  }

  @Roles('SUPER_ADMIN', 'ADMIN')
  @Patch('settings')
  async updateSettings(
    @CurrentUser() user: RequestUser,
    @Body() body: { aiProvider?: string; aiModel?: string; demoMode?: boolean },
  ) {
    return this.prisma.integrationConfiguration.upsert({
      where: { organizationId: user.organizationId },
      update: body,
      create: {
        organizationId: user.organizationId,
        aiProvider: body.aiProvider || 'openai',
        aiModel: body.aiModel || 'gpt-4o-mini',
        demoMode: body.demoMode ?? true,
      },
    });
  }

  @Get('integrations/status')
  getIntegrationsStatus() {
    const ai = this.aiProvider.getActiveConfig();
    return {
      ai: { provider: ai.provider, model: ai.model, configured: ai.isConfigured },
      tavily: { configured: this.tavily.isConfigured() },
      n8n: { configured: this.n8n.isConfigured() },
      email: { configured: this.email.isConfigured() },
    };
  }

  @Get('activity-logs')
  getActivityLogs(@CurrentUser() user: RequestUser) {
    return this.prisma.activityLog.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}

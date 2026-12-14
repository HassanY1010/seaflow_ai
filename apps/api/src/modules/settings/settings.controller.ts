import { BadRequestException, Body, Controller, Get, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { AuthGuard } from '../../common/guards/auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogService } from '../../common/services/audit-log.service';
import { AiProviderService } from '../integrations/ai-provider.service';
import { ExaService } from '../integrations/exa.service';
import { N8nService } from '../integrations/n8n.service';
import { EmailService } from '../integrations/email.service';

const ALLOWED_AI_PROVIDERS = ['openai', 'gemini'];

@ApiTags('Settings')
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard)
@Controller()
export class SettingsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly aiProvider: AiProviderService,
    private readonly exa: ExaService,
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
    if (body.aiProvider !== undefined && !ALLOWED_AI_PROVIDERS.includes(body.aiProvider)) {
      throw new BadRequestException('مزود الذكاء الاصطناعي غير مدعوم');
    }
    if (body.aiModel !== undefined && !body.aiModel.trim()) {
      throw new BadRequestException('اسم النموذج مطلوب');
    }

    const updated = await this.prisma.integrationConfiguration.upsert({
      where: { organizationId: user.organizationId },
      update: {
        ...(body.aiProvider !== undefined ? { aiProvider: body.aiProvider } : {}),
        ...(body.aiModel !== undefined ? { aiModel: body.aiModel.trim() } : {}),
        ...(body.demoMode !== undefined ? { demoMode: body.demoMode } : {}),
      },
      create: {
        organizationId: user.organizationId,
        aiProvider: body.aiProvider || 'openai',
        aiModel: body.aiModel?.trim() || 'gpt-4o-mini',
        demoMode: body.demoMode ?? false,
      },
    });

    await this.auditLog.record({
      organizationId: user.organizationId,
      userId: user.id,
      action: 'SETTINGS_UPDATED',
      entityType: 'IntegrationConfiguration',
      entityId: updated.id,
      message: 'تم تحديث إعدادات النظام والذكاء الاصطناعي',
      metadata: {
        aiProvider: updated.aiProvider,
        aiModel: updated.aiModel,
        demoMode: updated.demoMode,
      },
    });

    return updated;
  }

  @Get('integrations/status')
  getIntegrationsStatus() {
    const ai = this.aiProvider.getActiveConfig();
    return {
      ai: { provider: ai.provider, model: ai.model, configured: ai.isConfigured },
      exa: { configured: this.exa.isConfigured() },
      n8n: { configured: this.n8n.isConfigured() },
      email: { configured: this.email.isConfigured() },
    };
  }

  @Get('activity-logs')
  async getActivityLogs(
    @CurrentUser() user: RequestUser,
    @Query('page') rawPage?: string,
    @Query('limit') rawLimit?: string,
    @Query('level') level?: string,
    @Query('search') search?: string,
  ) {
    const page = Math.max(1, parseInt(rawPage || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(rawLimit || '20', 10) || 20));

    const where: Prisma.ActivityLogWhereInput = { organizationId: user.organizationId };
    if (level && ['INFO', 'WARN', 'ERROR'].includes(level)) {
      where.level = level;
    }
    if (search?.trim()) {
      const term = search.trim();
      where.OR = [
        { action: { contains: term, mode: 'insensitive' } },
        { message: { contains: term, mode: 'insensitive' } },
        { entityType: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.activityLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          action: true,
          entityType: true,
          entityId: true,
          level: true,
          message: true,
          createdAt: true,
        },
      }),
      this.prisma.activityLog.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }
}

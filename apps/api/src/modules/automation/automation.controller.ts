import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ExecutionStatus } from '@prisma/client';
import { AuthGuard } from '../../common/guards/auth.guard';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { N8nService } from '../integrations/n8n.service';

@ApiTags('Automation')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('automation')
export class AutomationController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly n8n: N8nService,
  ) {}

  @Get('workflows')
  listWorkflows() {
    return [
      {
        id: 'procurement-full-flow',
        name: 'سير عمل المشتريات الذكي (بحث ← تحليل ← مسودة تواصل)',
        status: this.n8n.isConfigured() ? 'CONNECTED' : 'FALLBACK_READY',
        n8nConfigured: this.n8n.isConfigured(),
      },
    ];
  }

  @Post('workflows/:id/trigger')
  async triggerWorkflow(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() body: { purchaseRequestId?: string },
  ) {
    const idempotencyKey = `${id}-${user.organizationId}-${Date.now()}`;
    const result = await this.n8n.triggerWebhook(
      id,
      { organizationId: user.organizationId, purchaseRequestId: body.purchaseRequestId },
      idempotencyKey,
    );

    const execution = await this.prisma.workflowExecution.create({
      data: {
        organizationId: user.organizationId,
        purchaseRequestId: body.purchaseRequestId,
        workflowName: id,
        idempotencyKey,
        status: ExecutionStatus.COMPLETED,
        triggerSource: result.fallback ? 'BACKEND_FALLBACK' : 'N8N_WEBHOOK',
        completedAt: new Date(),
      },
    });

    return { execution, ...result };
  }

  @Get('executions')
  listExecutions(@CurrentUser() user: RequestUser) {
    return this.prisma.workflowExecution.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }
}

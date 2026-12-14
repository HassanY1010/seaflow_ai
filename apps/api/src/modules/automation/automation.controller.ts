import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ExecutionStatus } from '@prisma/client';
import { AuthGuard } from '../../common/guards/auth.guard';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogService } from '../../common/services/audit-log.service';
import { AiOrchestratorService } from '../ai/ai-orchestrator.service';
import { N8nService } from '../integrations/n8n.service';

interface WorkflowStepResult {
  step: 'research' | 'analysis' | 'communication_draft';
  status: 'COMPLETED' | 'FAILED';
  executionId?: string;
  error?: string;
}

@ApiTags('Automation')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('automation')
export class AutomationController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly n8n: N8nService,
    private readonly aiOrchestrator: AiOrchestratorService,
    private readonly auditLog?: AuditLogService,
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
    if (id !== 'procurement-full-flow') {
      throw new NotFoundException('مسار العمل غير موجود');
    }
    if (!body?.purchaseRequestId?.trim()) {
      throw new BadRequestException('purchaseRequestId مطلوب لتشغيل سير العمل');
    }

    const purchaseRequestId = body.purchaseRequestId.trim();
    const idempotencyKey = `${id}-${user.organizationId}-${Date.now()}`;

    const execution = await this.prisma.workflowExecution.create({
      data: {
        organizationId: user.organizationId,
        purchaseRequestId,
        workflowName: id,
        idempotencyKey,
        status: ExecutionStatus.RUNNING,
        triggerSource: 'BACKEND_ORCHESTRATION',
        steps: [],
      },
    });

    const steps: WorkflowStepResult[] = [];
    const pipeline: Array<{
      step: WorkflowStepResult['step'];
      run: () => Promise<{ execution?: { id?: string } } | unknown>;
    }> = [
      {
        step: 'research',
        run: () => this.aiOrchestrator.runResearchAgent(user.organizationId, user.id, purchaseRequestId),
      },
      {
        step: 'analysis',
        run: () => this.aiOrchestrator.runAnalysisAgent(user.organizationId, user.id, purchaseRequestId),
      },
      {
        step: 'communication_draft',
        run: () =>
          this.aiOrchestrator.runCommunicationAgent(user.organizationId, user.id, {
            purchaseRequestId,
          }),
      },
    ];

    try {
      for (const item of pipeline) {
        try {
          const res = (await item.run()) as { execution?: { id?: string } } | undefined;
          steps.push({
            step: item.step,
            status: 'COMPLETED',
            executionId: res?.execution?.id,
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Step execution failed';
          steps.push({
            step: item.step,
            status: 'FAILED',
            error: message,
          });
          throw err;
        }
      }

      const completed = await this.prisma.workflowExecution.update({
        where: { id: execution.id },
        data: {
          status: ExecutionStatus.COMPLETED,
          steps: steps as unknown as object,
          completedAt: new Date(),
        },
      });

      await this.auditLog?.record({
        organizationId: user.organizationId,
        userId: user.id,
        action: 'WORKFLOW_COMPLETED',
        entityType: 'WorkflowExecution',
        entityId: execution.id,
        executionId: execution.id,
        message: `اكتمل مسار العمل: ${id}`,
        metadata: { purchaseRequestId },
      });

      return {
        execution: completed,
        triggered: true,
        fallback: true,
        message: 'تم تنفيذ مسار العمل الكامل عبر النظام الخلفي بنجاح',
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Workflow orchestration failed';
      await this.prisma.workflowExecution.update({
        where: { id: execution.id },
        data: {
          status: ExecutionStatus.FAILED,
          steps: steps as unknown as object,
          errorMessage,
          completedAt: new Date(),
        },
      });
      await this.auditLog?.record({
        organizationId: user.organizationId,
        userId: user.id,
        action: 'WORKFLOW_FAILED',
        entityType: 'WorkflowExecution',
        entityId: execution.id,
        executionId: execution.id,
        level: 'ERROR',
        message: `فشل مسار العمل: ${id}`,
        metadata: { purchaseRequestId, errorMessage },
      });
      throw err;
    }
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

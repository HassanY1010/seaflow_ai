import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { AiOrchestratorService } from './ai-orchestrator.service';

@ApiTags('AI Agents')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('ai')
export class AiController {
  constructor(
    private readonly orchestrator: AiOrchestratorService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('agents/research/run')
  runResearch(@CurrentUser() user: RequestUser, @Body() body: { purchaseRequestId: string }) {
    return this.orchestrator.runResearchAgent(user.organizationId, user.id, body.purchaseRequestId);
  }

  @Post('agents/analysis/run')
  runAnalysis(@CurrentUser() user: RequestUser, @Body() body: { purchaseRequestId: string }) {
    return this.orchestrator.runAnalysisAgent(user.organizationId, user.id, body.purchaseRequestId);
  }

  @Post('agents/communication/run')
  runCommunication(
    @CurrentUser() user: RequestUser,
    @Body() body: { purchaseRequestId: string; supplierId?: string; draftType?: string; arabicInstructions?: string },
  ) {
    return this.orchestrator.runCommunicationAgent(user.organizationId, user.id, body);
  }

  @Get('research/history')
  async getResearchHistory(
    @CurrentUser() user: RequestUser,
    @Query('page') rawPage?: string,
    @Query('limit') rawLimit?: string,
  ) {
    const page = Math.max(1, parseInt(rawPage || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(rawLimit || '10', 10) || 10));
    const where = { organizationId: user.organizationId };

    const [data, total] = await Promise.all([
      this.prisma.supplierResearch.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          purchaseRequest: { select: { id: true, title: true } },
          results: true,
        },
      }),
      this.prisma.supplierResearch.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
  }

  @Get('analysis/history')
  async getAnalysisHistory(
    @CurrentUser() user: RequestUser,
    @Query('page') rawPage?: string,
    @Query('limit') rawLimit?: string,
  ) {
    const page = Math.max(1, parseInt(rawPage || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(rawLimit || '10', 10) || 10));
    const where = { organizationId: user.organizationId };

    const [data, total] = await Promise.all([
      this.prisma.supplierAnalysis.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          purchaseRequest: { select: { id: true, title: true } },
        },
      }),
      this.prisma.supplierAnalysis.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
  }

  @Get('executions')
  listExecutions(@CurrentUser() user: RequestUser) {
    return this.orchestrator.listExecutions(user.organizationId);
  }

  @Get('executions/:id')
  getExecution(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.orchestrator.getExecution(user.organizationId, id);
  }
}

import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator';
import { AiOrchestratorService } from './ai-orchestrator.service';

@ApiTags('AI Agents')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly orchestrator: AiOrchestratorService) {}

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

  @Get('executions')
  listExecutions(@CurrentUser() user: RequestUser) {
    return this.orchestrator.listExecutions(user.organizationId);
  }

  @Get('executions/:id')
  getExecution(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.orchestrator.getExecution(user.organizationId, id);
  }
}

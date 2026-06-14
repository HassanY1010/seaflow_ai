import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AiController } from './ai.controller';
import { AiOrchestratorService } from './ai-orchestrator.service';
import { SupplierResearchAgent } from './agents/supplier-research.agent';
import { SupplierAnalysisAgent } from './agents/supplier-analysis.agent';
import { CommunicationAgent } from './agents/communication.agent';

@Module({
  imports: [AuthModule],
  controllers: [AiController],
  providers: [
    AiOrchestratorService,
    SupplierResearchAgent,
    SupplierAnalysisAgent,
    CommunicationAgent,
  ],
  exports: [AiOrchestratorService],
})
export class AiModule {}

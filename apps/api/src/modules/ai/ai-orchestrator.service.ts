import { Injectable, NotFoundException } from '@nestjs/common';
import { AgentType, ExecutionStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogService } from '../../common/services/audit-log.service';
import { AiProviderService } from '../integrations/ai-provider.service';
import { SupplierResearchAgent } from './agents/supplier-research.agent';
import { SupplierAnalysisAgent } from './agents/supplier-analysis.agent';
import { CommunicationAgent } from './agents/communication.agent';

@Injectable()
export class AiOrchestratorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiProvider: AiProviderService,
    private readonly researchAgent: SupplierResearchAgent,
    private readonly analysisAgent: SupplierAnalysisAgent,
    private readonly communicationAgent: CommunicationAgent,
    private readonly auditLog?: AuditLogService,
  ) {}

  async runResearchAgent(organizationId: string, userId: string, purchaseRequestId: string) {
    const pr = await this.prisma.purchaseRequest.findFirst({
      where: { id: purchaseRequestId, organizationId },
    });
    if (!pr) throw new NotFoundException('طلب الشراء غير موجود');

    const config = this.aiProvider.getActiveConfig();
    const startTime = Date.now();

    const execution = await this.prisma.aIExecution.create({
      data: {
        organizationId,
        userId,
        purchaseRequestId,
        agentType: AgentType.SUPPLIER_RESEARCH,
        promptVersion: this.researchAgent.promptVersion,
        provider: config.provider,
        model: config.model,
        status: ExecutionStatus.RUNNING,
        inputPayload: { productName: pr.productName, quantity: pr.quantity, targetCountries: pr.targetCountries },
      },
    });

    try {
      await this.auditLog?.record({
        organizationId,
        userId,
        action: 'SUPPLIER_RESEARCH_STARTED',
        entityType: 'AIExecution',
        entityId: execution.id,
        executionId: execution.id,
        message: 'بدء تنفيذ وكيل البحث عن الموردين',
        metadata: { purchaseRequestId },
      });
      const { output, isDemo, queries } = await this.researchAgent.run({
        productName: pr.productName,
        quantity: pr.quantity,
        unit: pr.unit,
        targetCountries: pr.targetCountries,
      });

      const research = await this.prisma.supplierResearch.create({
        data: {
          organizationId,
          purchaseRequestId,
          targetCountries: pr.targetCountries,
          searchQueries: queries,
          status: ExecutionStatus.COMPLETED,
          summaryAr: output.summaryAr,
          isDemo,
          startedAt: new Date(startTime),
          completedAt: new Date(),
          results: {
            create: output.suppliers.map((s) => ({
              companyName: s.companyName,
              country: s.country,
              website: s.website,
              email: s.email,
              productCategory: s.productCategory,
              productDescription: s.productDescription,
              sourceUrl: s.sourceUrl,
              sourceTitle: s.sourceTitle,
              verificationStatus: s.verificationStatus,
              confidenceNotes: s.confidenceNotes,
            })),
          },
        },
        include: { results: true },
      });

      const durationMs = Date.now() - startTime;
      await this.prisma.aIExecution.update({
        where: { id: execution.id },
        data: {
          status: ExecutionStatus.COMPLETED,
          outputPayload: output as unknown as object,
          durationMs,
          isDemo,
          completedAt: new Date(),
        },
      });

      await this.auditLog?.record({
        organizationId,
        userId,
        action: 'SUPPLIER_RESEARCH_COMPLETED',
        entityType: 'AIExecution',
        entityId: execution.id,
        executionId: execution.id,
        message: 'اكتمل تنفيذ وكيل البحث عن الموردين',
        metadata: { purchaseRequestId, isDemo, durationMs },
      });

      return { executionId: execution.id, research, isDemo };
    } catch (error) {
      await this.prisma.aIExecution.update({
        where: { id: execution.id },
        data: {
          status: ExecutionStatus.FAILED,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          durationMs: Date.now() - startTime,
          completedAt: new Date(),
        },
      });
      await this.auditLog?.record({
        organizationId,
        userId,
        action: 'SUPPLIER_RESEARCH_FAILED',
        entityType: 'AIExecution',
        entityId: execution.id,
        executionId: execution.id,
        level: 'ERROR',
        message: 'فشل تنفيذ وكيل البحث عن الموردين',
        metadata: { purchaseRequestId },
      });
      throw error;
    }
  }

  async runAnalysisAgent(organizationId: string, userId: string, purchaseRequestId: string) {
    const pr = await this.prisma.purchaseRequest.findFirst({
      where: { id: purchaseRequestId, organizationId },
      include: { quotations: { include: { supplier: true } } },
    });
    if (!pr) throw new NotFoundException('طلب الشراء غير موجود');

    const config = this.aiProvider.getActiveConfig();
    const startTime = Date.now();

    const execution = await this.prisma.aIExecution.create({
      data: {
        organizationId,
        userId,
        purchaseRequestId,
        agentType: AgentType.SUPPLIER_ANALYSIS,
        promptVersion: this.analysisAgent.promptVersion,
        provider: config.provider,
        model: config.model,
        status: ExecutionStatus.RUNNING,
      },
    });

    try {
      await this.auditLog?.record({
        organizationId,
        userId,
        action: 'SUPPLIER_ANALYSIS_STARTED',
        entityType: 'AIExecution',
        entityId: execution.id,
        executionId: execution.id,
        message: 'بدء تنفيذ وكيل تحليل الموردين',
        metadata: { purchaseRequestId },
      });
      const quotationsInput = pr.quotations.map((q) => ({
        supplierName: q.supplier.companyName,
        pricePerUnit: q.pricePerUnit,
        totalPrice: q.totalPrice,
        availableQuantity: q.availableQuantity,
        shippingTerms: q.shippingTerms,
        deliveryDays: q.deliveryDays,
        certificates: q.certificates,
      }));

      const { output, isDemo } = await this.analysisAgent.run({
        productName: pr.productName,
        quantity: pr.quantity,
        unit: pr.unit,
        budget: pr.budget,
        currency: pr.currency,
        quotations: quotationsInput,
      });

      const analysis = await this.prisma.supplierAnalysis.create({
        data: {
          organizationId,
          purchaseRequestId,
          status: ExecutionStatus.COMPLETED,
          comparisonTable: quotationsInput as unknown as object,
          lowestPriceSupplier: output.lowestPriceSupplier,
          bestMatchSupplier: output.bestMatchSupplier,
          recommendationAr: output.recommendationAr,
          explanationAr: output.explanationAr,
          missingInfo: output.missingInfo,
          riskIndicators: output.riskIndicators,
          isDemo,
        },
      });

      await this.prisma.aIExecution.update({
        where: { id: execution.id },
        data: {
          status: ExecutionStatus.COMPLETED,
          outputPayload: output as unknown as object,
          durationMs: Date.now() - startTime,
          isDemo,
          completedAt: new Date(),
        },
      });

      await this.auditLog?.record({
        organizationId,
        userId,
        action: 'SUPPLIER_ANALYSIS_COMPLETED',
        entityType: 'AIExecution',
        entityId: execution.id,
        executionId: execution.id,
        message: 'اكتمل تنفيذ وكيل تحليل الموردين',
        metadata: { purchaseRequestId, isDemo },
      });

      return { executionId: execution.id, analysis, isDemo };
    } catch (error) {
      await this.prisma.aIExecution.update({
        where: { id: execution.id },
        data: {
          status: ExecutionStatus.FAILED,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          durationMs: Date.now() - startTime,
          completedAt: new Date(),
        },
      });
      await this.auditLog?.record({
        organizationId,
        userId,
        action: 'SUPPLIER_ANALYSIS_FAILED',
        entityType: 'AIExecution',
        entityId: execution.id,
        executionId: execution.id,
        level: 'ERROR',
        message: 'فشل تنفيذ وكيل تحليل الموردين',
        metadata: { purchaseRequestId },
      });
      throw error;
    }
  }

  async runCommunicationAgent(
    organizationId: string,
    userId: string,
    input: { purchaseRequestId: string; supplierId?: string; draftType?: string; arabicInstructions?: string },
  ) {
    const pr = await this.prisma.purchaseRequest.findFirst({
      where: { id: input.purchaseRequestId, organizationId },
    });
    if (!pr) throw new NotFoundException('طلب الشراء غير موجود');

    const supplier = input.supplierId
      ? await this.prisma.supplier.findFirst({ where: { id: input.supplierId, organizationId } })
      : null;

    const config = this.aiProvider.getActiveConfig();
    const startTime = Date.now();

    const execution = await this.prisma.aIExecution.create({
      data: {
        organizationId,
        userId,
        purchaseRequestId: pr.id,
        agentType: AgentType.COMMUNICATION,
        promptVersion: this.communicationAgent.promptVersion,
        provider: config.provider,
        model: config.model,
        status: ExecutionStatus.RUNNING,
      },
    });

    try {
      const { output, isDemo } = await this.communicationAgent.run({
        draftType: input.draftType || 'RFQ',
        productName: pr.productName,
        quantity: pr.quantity,
        unit: pr.unit,
        specifications: pr.specifications,
        shippingRequirements: pr.shippingRequirements,
        supplierName: supplier?.companyName,
        arabicInstructions: input.arabicInstructions,
      });

      const draft = await this.prisma.aIDraft.create({
        data: {
          organizationId,
          purchaseRequestId: pr.id,
          supplierId: supplier?.id,
          createdById: userId,
          draftType: input.draftType || 'RFQ',
          subject: output.subject,
          body: output.body,
          arabicSummary: output.arabicSummary,
          isDemo,
        },
      });

      await this.prisma.aIExecution.update({
        where: { id: execution.id },
        data: {
          status: ExecutionStatus.COMPLETED,
          outputPayload: output as unknown as object,
          durationMs: Date.now() - startTime,
          isDemo,
          completedAt: new Date(),
        },
      });

      await this.auditLog?.record({
        organizationId,
        userId,
        action: 'COMMUNICATION_DRAFT_CREATED',
        entityType: 'AIExecution',
        entityId: execution.id,
        executionId: execution.id,
        message: 'تم إنشاء مسودة تواصل بالذكاء الاصطناعي',
        metadata: { purchaseRequestId: input.purchaseRequestId, isDemo },
      });

      return { executionId: execution.id, draft, isDemo };
    } catch (error) {
      await this.prisma.aIExecution.update({
        where: { id: execution.id },
        data: {
          status: ExecutionStatus.FAILED,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          durationMs: Date.now() - startTime,
          completedAt: new Date(),
        },
      });
      await this.auditLog?.record({
        organizationId,
        userId,
        action: 'COMMUNICATION_DRAFT_FAILED',
        entityType: 'AIExecution',
        entityId: execution.id,
        executionId: execution.id,
        level: 'ERROR',
        message: 'فشل إنشاء مسودة التواصل بالذكاء الاصطناعي',
        metadata: { purchaseRequestId: input.purchaseRequestId },
      });
      throw error;
    }
  }

  async listExecutions(organizationId: string) {
    return this.prisma.aIExecution.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async getExecution(organizationId: string, id: string) {
    const exec = await this.prisma.aIExecution.findFirst({
      where: { id, organizationId },
    });
    if (!exec) throw new NotFoundException('سجل التنفيذ غير موجود');
    return exec;
  }
}

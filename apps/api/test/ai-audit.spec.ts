import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AiOrchestratorService } from '../src/modules/ai/ai-orchestrator.service';
import { AuditLogService } from '../src/common/services/audit-log.service';

describe('AiOrchestratorService Audit Logging', () => {
  let prisma: any;
  let auditLog: AuditLogService;
  let researchAgent: any;
  let analysisAgent: any;
  let communicationAgent: any;
  let orchestrator: AiOrchestratorService;

  beforeEach(() => {
    prisma = {
      purchaseRequest: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'pr-1',
          organizationId: 'org-1',
          productName: 'Shrimp',
          quantity: 1000,
          unit: 'KG',
          targetCountries: ['Norway'],
          budget: 20000,
          currency: 'USD',
          quotations: [],
        }),
      },
      aIExecution: {
        create: vi.fn().mockResolvedValue({ id: 'exec-1' }),
        update: vi.fn().mockResolvedValue({ id: 'exec-1' }),
      },
      supplierResearch: {
        create: vi.fn().mockResolvedValue({ id: 'res-1', results: [] }),
      },
      supplierAnalysis: {
        create: vi.fn().mockResolvedValue({ id: 'ana-1' }),
      },
      aIDraft: {
        create: vi.fn().mockResolvedValue({ id: 'draft-1' }),
      },
      activityLog: {
        create: vi.fn().mockResolvedValue({ id: 'log-1' }),
      },
    };
    auditLog = new AuditLogService(prisma);
    researchAgent = {
      promptVersion: 'v1',
      run: vi.fn().mockResolvedValue({ output: { summaryAr: 'ok', suppliers: [] }, isDemo: true, queries: [] }),
    };
    analysisAgent = {
      promptVersion: 'v1',
      run: vi.fn().mockResolvedValue({
        output: {
          lowestPriceSupplier: null,
          bestMatchSupplier: null,
          recommendationAr: 'ok',
          explanationAr: 'ok',
          riskIndicators: [],
          missingInfo: [],
        },
        isDemo: true,
      }),
    };
    communicationAgent = {
      promptVersion: 'v1',
      run: vi.fn().mockResolvedValue({
        output: { subject: 'RFQ', body: 'Hello', arabicSummary: 'ملخص' },
        isDemo: true,
      }),
    };

    orchestrator = new AiOrchestratorService(
      prisma,
      { getActiveConfig: () => ({ provider: 'openai', model: 'gpt-4o-mini' }) } as any,
      researchAgent,
      analysisAgent,
      communicationAgent,
      auditLog,
    );
  });

  it('records SUPPLIER_RESEARCH_STARTED and SUPPLIER_RESEARCH_COMPLETED', async () => {
    await orchestrator.runResearchAgent('org-1', 'u-1', 'pr-1');
    const actions = prisma.activityLog.create.mock.calls.map((c: any) => c[0].data.action);
    expect(actions).toEqual(['SUPPLIER_RESEARCH_STARTED', 'SUPPLIER_RESEARCH_COMPLETED']);
  });

  it('records SUPPLIER_RESEARCH_FAILED when research agent throws', async () => {
    researchAgent.run.mockRejectedValueOnce(new Error('Exa timeout'));
    await expect(orchestrator.runResearchAgent('org-1', 'u-1', 'pr-1')).rejects.toThrow('Exa timeout');
    const actions = prisma.activityLog.create.mock.calls.map((c: any) => c[0].data.action);
    expect(actions).toEqual(['SUPPLIER_RESEARCH_STARTED', 'SUPPLIER_RESEARCH_FAILED']);
  });

  it('records SUPPLIER_ANALYSIS_STARTED, COMPLETED, and FAILED', async () => {
    await orchestrator.runAnalysisAgent('org-1', 'u-1', 'pr-1');
    let actions = prisma.activityLog.create.mock.calls.map((c: any) => c[0].data.action);
    expect(actions).toEqual(['SUPPLIER_ANALYSIS_STARTED', 'SUPPLIER_ANALYSIS_COMPLETED']);

    prisma.activityLog.create.mockClear();
    analysisAgent.run.mockRejectedValueOnce(new Error('Model error'));
    await expect(orchestrator.runAnalysisAgent('org-1', 'u-1', 'pr-1')).rejects.toThrow('Model error');
    actions = prisma.activityLog.create.mock.calls.map((c: any) => c[0].data.action);
    expect(actions).toEqual(['SUPPLIER_ANALYSIS_STARTED', 'SUPPLIER_ANALYSIS_FAILED']);
  });

  it('records COMMUNICATION_DRAFT_CREATED and COMMUNICATION_DRAFT_FAILED', async () => {
    await orchestrator.runCommunicationAgent('org-1', 'u-1', { purchaseRequestId: 'pr-1' });
    let actions = prisma.activityLog.create.mock.calls.map((c: any) => c[0].data.action);
    expect(actions).toEqual(['COMMUNICATION_DRAFT_CREATED']);

    prisma.activityLog.create.mockClear();
    communicationAgent.run.mockRejectedValueOnce(new Error('Draft error'));
    await expect(
      orchestrator.runCommunicationAgent('org-1', 'u-1', { purchaseRequestId: 'pr-1' }),
    ).rejects.toThrow('Draft error');
    actions = prisma.activityLog.create.mock.calls.map((c: any) => c[0].data.action);
    expect(actions).toEqual(['COMMUNICATION_DRAFT_FAILED']);
  });

  it('does not fail AI operation if audit logging throws', async () => {
    prisma.activityLog.create.mockRejectedValue(new Error('DB log error'));
    const res = await orchestrator.runResearchAgent('org-1', 'u-1', 'pr-1');
    expect(res.executionId).toBe('exec-1');
  });
});

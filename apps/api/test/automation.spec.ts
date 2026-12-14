import { describe, expect, it, vi } from 'vitest';
import { ExecutionStatus } from '@prisma/client';
import { AutomationController } from '../src/modules/automation/automation.controller';

describe('AutomationController (procurement-full-flow)', () => {
  const user = { id: 'user-1', organizationId: 'org-1', role: 'ADMIN' } as any;

  function createMocks() {
    const prisma = {
      workflowExecution: {
        create: vi.fn().mockResolvedValue({ id: 'wf-exec-1', status: ExecutionStatus.RUNNING }),
        update: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'wf-exec-1', ...data })),
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as any;

    const n8n = {
      isConfigured: vi.fn().mockReturnValue(false),
    } as any;

    const aiOrchestrator = {
      runResearchAgent: vi.fn(),
      runAnalysisAgent: vi.fn(),
      runCommunicationAgent: vi.fn(),
    } as any;

    const controller = new AutomationController(prisma, n8n, aiOrchestrator);
    return { controller, prisma, aiOrchestrator };
  }

  it('executes research -> analysis -> communication_draft in order and marks COMPLETED', async () => {
    const { controller, prisma, aiOrchestrator } = createMocks();
    aiOrchestrator.runResearchAgent.mockResolvedValue({ execution: { id: 'ai-1' } });
    aiOrchestrator.runAnalysisAgent.mockResolvedValue({ execution: { id: 'ai-2' } });
    aiOrchestrator.runCommunicationAgent.mockResolvedValue({ execution: { id: 'ai-3' } });

    const res = await controller.triggerWorkflow(user, 'procurement-full-flow', {
      purchaseRequestId: 'pr-1',
    });

    expect(aiOrchestrator.runResearchAgent).toHaveBeenCalledWith('org-1', 'user-1', 'pr-1');
    expect(aiOrchestrator.runAnalysisAgent).toHaveBeenCalledWith('org-1', 'user-1', 'pr-1');
    expect(aiOrchestrator.runCommunicationAgent).toHaveBeenCalledWith('org-1', 'user-1', {
      purchaseRequestId: 'pr-1',
    });
    expect(prisma.workflowExecution.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ExecutionStatus.COMPLETED,
          steps: [
            { step: 'research', status: 'COMPLETED', executionId: 'ai-1' },
            { step: 'analysis', status: 'COMPLETED', executionId: 'ai-2' },
            { step: 'communication_draft', status: 'COMPLETED', executionId: 'ai-3' },
          ],
        }),
      }),
    );
    expect(res.triggered).toBe(true);
    expect(res.execution.status).toBe(ExecutionStatus.COMPLETED);
  });

  it('marks FAILED on partial failure when analysis fails after research succeeds', async () => {
    const { controller, prisma, aiOrchestrator } = createMocks();
    aiOrchestrator.runResearchAgent.mockResolvedValue({ execution: { id: 'ai-1' } });
    aiOrchestrator.runAnalysisAgent.mockRejectedValue(new Error('Analysis provider timeout'));

    await expect(
      controller.triggerWorkflow(user, 'procurement-full-flow', { purchaseRequestId: 'pr-1' }),
    ).rejects.toThrow('Analysis provider timeout');

    expect(aiOrchestrator.runCommunicationAgent).not.toHaveBeenCalled();
    expect(prisma.workflowExecution.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ExecutionStatus.FAILED,
          errorMessage: 'Analysis provider timeout',
          steps: [
            { step: 'research', status: 'COMPLETED', executionId: 'ai-1' },
            { step: 'analysis', status: 'FAILED', error: 'Analysis provider timeout' },
          ],
        }),
      }),
    );
  });

  it('marks FAILED on complete failure when research fails', async () => {
    const { controller, prisma, aiOrchestrator } = createMocks();
    aiOrchestrator.runResearchAgent.mockRejectedValue(new Error('Purchase request not found'));

    await expect(
      controller.triggerWorkflow(user, 'procurement-full-flow', { purchaseRequestId: 'pr-missing' }),
    ).rejects.toThrow('Purchase request not found');

    expect(aiOrchestrator.runAnalysisAgent).not.toHaveBeenCalled();
    expect(aiOrchestrator.runCommunicationAgent).not.toHaveBeenCalled();
    expect(prisma.workflowExecution.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ExecutionStatus.FAILED,
          errorMessage: 'Purchase request not found',
          steps: [{ step: 'research', status: 'FAILED', error: 'Purchase request not found' }],
        }),
      }),
    );
  });
});

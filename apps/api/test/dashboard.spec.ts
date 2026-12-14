import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DashboardController } from '../src/modules/dashboard/dashboard.controller';
import type { RequestUser } from '../src/common/decorators/current-user.decorator';

function createMockPrisma() {
  return {
    supplier: {
      count: vi.fn().mockResolvedValue(10),
      groupBy: vi.fn().mockResolvedValue([{ country: 'Norway', _count: { country: 6 } }]),
    },
    purchaseRequest: {
      count: vi.fn().mockResolvedValue(5),
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'pr-1',
          title: 'Atlantic Salmon',
          status: 'OPEN',
          budget: 50000,
          currency: 'USD',
          createdAt: new Date('2026-12-01T00:00:00Z'),
        },
      ]),
      groupBy: vi.fn().mockResolvedValue([{ status: 'OPEN', _count: { status: 5 } }]),
    },
    quotation: {
      count: vi.fn().mockResolvedValue(8),
    },
    aIExecution: {
      count: vi.fn().mockResolvedValue(4),
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'ai-1',
          agentType: 'SUPPLIER_RESEARCH',
          status: 'COMPLETED',
          durationMs: 1200,
          startedAt: new Date('2026-12-01T00:00:00Z'),
          completedAt: new Date('2026-12-01T00:00:01Z'),
          createdAt: new Date('2026-12-01T00:00:00Z'),
        },
      ]),
    },
    workflowExecution: {
      count: vi.fn().mockResolvedValue(2),
    },
    activityLog: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    notification: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

const mockUser: RequestUser = {
  id: 'user-1',
  email: 'manager@oceanpearls.com',
  fullName: 'Procurement Manager',
  organizationId: 'org-ocean-pearls',
  role: 'PROCUREMENT_MANAGER',
};

describe('DashboardController', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let controller: DashboardController;

  beforeEach(() => {
    prisma = createMockPrisma();
    controller = new DashboardController(prisma as any);
  });

  it('scopes all overview queries to user.organizationId', async () => {
    const result = await controller.getOverview(mockUser, '30d');

    expect(result.range).toBe('30d');
    expect(result.metrics).toEqual({
      suppliersCount: 10,
      purchaseRequestsCount: 5,
      quotationsCount: 8,
      aiExecutionsCount: 4,
      workflowsCount: 2,
    });
    expect(prisma.supplier.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: 'org-ocean-pearls' }),
      }),
    );
    expect(prisma.purchaseRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: 'org-ocean-pearls' }),
        select: {
          id: true,
          title: true,
          status: true,
          budget: true,
          currency: true,
          createdAt: true,
        },
      }),
    );
  });

  it('returns null trends when range is "all" and skips previous-period queries', async () => {
    const result = await controller.getOverview(mockUser, 'all');

    expect(result.range).toBe('all');
    expect(result.trends).toEqual({
      suppliersCount: null,
      purchaseRequestsCount: null,
      quotationsCount: null,
      aiExecutionsCount: null,
      workflowsCount: null,
    });
    expect(prisma.supplier.count).toHaveBeenCalledTimes(1);
  });

  it('falls back to "30d" when an invalid range is provided', async () => {
    const result = await controller.getOverview(mockUser, 'invalid-range');
    expect(result.range).toBe('30d');
  });

  it('paginates activity logs with organizationId isolation', async () => {
    await controller.getActivity(mockUser, '2', '15');
    expect(prisma.activityLog.findMany).toHaveBeenCalledWith({
      where: { organizationId: 'org-ocean-pearls' },
      orderBy: { createdAt: 'desc' },
      skip: 15,
      take: 15,
    });
  });

  it('fetches and marks notifications scoped to organizationId', async () => {
    await controller.getNotifications(mockUser);
    expect(prisma.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'org-ocean-pearls' },
      }),
    );

    await controller.markNotificationRead(mockUser, 'notif-1');
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { id: 'notif-1', organizationId: 'org-ocean-pearls' },
      data: { isRead: true },
    });
  });
});

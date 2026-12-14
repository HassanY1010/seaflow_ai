import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PurchaseRequestsService } from '../src/modules/purchase-requests/purchase-requests.service';
import { PurchaseRequestsController } from '../src/modules/purchase-requests/purchase-requests.controller';
import { RolesGuard } from '../src/common/guards/roles.guard';

function createMockPrisma() {
  return {
    purchaseRequest: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'pr-1',
          title: 'Atlantic Salmon',
          productName: 'Salmon',
          productCategory: 'Fresh Fish',
          quantity: 1000,
          unit: 'KG',
          targetCountries: ['Norway'],
          budget: 15000,
          currency: 'USD',
          status: 'OPEN',
          isDemo: false,
        },
      ]),
      count: vi.fn().mockResolvedValue(12),
      findFirst: vi.fn().mockResolvedValue({
        id: 'pr-1',
        organizationId: 'org-1',
        status: 'OPEN',
        quotations: [],
        researches: [],
        analyses: [],
        aiDrafts: [],
      }),
      create: vi.fn().mockResolvedValue({ id: 'pr-new', status: 'OPEN' }),
      update: vi.fn().mockResolvedValue({ id: 'pr-1', status: 'RESEARCHING' }),
    },
    aIExecution: {
      count: vi.fn().mockResolvedValue(0),
    },
  };
}

describe('PurchaseRequestsService & Controller', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let service: PurchaseRequestsService;

  beforeEach(() => {
    prisma = createMockPrisma();
    service = new PurchaseRequestsService(prisma as any);
  });

  it('returns paginated response when page/limit are provided', async () => {
    const res = await service.findAll('org-1', { page: 2, limit: 5, sortBy: 'budget', sortOrder: 'asc' });
    expect(res).toEqual(
      expect.objectContaining({
        total: 12,
        page: 2,
        limit: 5,
        totalPages: 3,
      }),
    );
    expect(prisma.purchaseRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: 'org-1' },
        orderBy: { budget: 'asc' },
        skip: 5,
        take: 5,
      }),
    );
  });

  it('returns array when page/limit are omitted for backward compatibility', async () => {
    const res = await service.findAll('org-1', {});
    expect(Array.isArray(res)).toBe(true);
  });

  it('throws NotFoundException when request belongs to another organization', async () => {
    prisma.purchaseRequest.findFirst.mockResolvedValueOnce(null);
    await expect(service.findOne('org-other', 'pr-1')).rejects.toThrow(NotFoundException);
  });

  it('enforces allowed status transitions and blocks invalid jumps', async () => {
    await service.update('org-1', 'pr-1', { status: 'RESEARCHING' });
    expect(prisma.purchaseRequest.update).toHaveBeenCalledWith({
      where: { id: 'pr-1' },
      data: { status: 'RESEARCHING' },
    });

    await expect(service.update('org-1', 'pr-1', { status: 'COMPLETED' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('blocks archiving when active AI executions exist', async () => {
    prisma.aIExecution.count.mockResolvedValueOnce(1);
    await expect(service.remove('org-1', 'pr-1')).rejects.toThrow(BadRequestException);
  });

  it('enforces RolesGuard on update and remove', () => {
    const guard = new RolesGuard(new Reflector());
    const makeCtx = (handler: Function, role: string) =>
      ({
        getHandler: () => handler,
        getClass: () => PurchaseRequestsController,
        switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
      }) as any;

    expect(() =>
      guard.canActivate(makeCtx(PurchaseRequestsController.prototype.update, 'EMPLOYEE')),
    ).toThrow(ForbiddenException);
    expect(() =>
      guard.canActivate(makeCtx(PurchaseRequestsController.prototype.remove, 'EMPLOYEE')),
    ).toThrow(ForbiddenException);
    expect(
      guard.canActivate(makeCtx(PurchaseRequestsController.prototype.update, 'PROCUREMENT_MANAGER')),
    ).toBe(true);
  });
});

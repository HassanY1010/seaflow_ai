import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SuppliersService } from '../src/modules/suppliers/suppliers.service';
import { SuppliersController } from '../src/modules/suppliers/suppliers.controller';
import { RolesGuard } from '../src/common/guards/roles.guard';

function createMockPrisma() {
  return {
    supplier: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'sup-1',
          companyName: 'Nordic Seafood AS',
          country: 'Norway',
          productCategory: 'Atlantic Salmon',
          status: 'QUALIFIED',
          isDemo: false,
        },
      ]),
      count: vi.fn().mockResolvedValue(25),
      findFirst: vi.fn().mockResolvedValue({
        id: 'sup-1',
        organizationId: 'org-1',
        companyName: 'Nordic Seafood AS',
        contacts: [],
        quotations: [],
      }),
      create: vi.fn().mockResolvedValue({ id: 'sup-new', companyName: 'Test Co' }),
      update: vi.fn().mockResolvedValue({ id: 'sup-1', companyName: 'Updated Co' }),
      delete: vi.fn().mockResolvedValue({ id: 'sup-1' }),
    },
  };
}

describe('SuppliersService & SuppliersController', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let service: SuppliersService;

  beforeEach(() => {
    prisma = createMockPrisma();
    service = new SuppliersService(prisma as any);
  });

  it('returns paginated suppliers scoped to organizationId', async () => {
    const res = await service.findAll('org-1', {
      page: 2,
      limit: 10,
      sortBy: 'companyName',
      sortOrder: 'asc',
      search: 'nordic',
      country: 'Norway',
      status: 'QUALIFIED',
    });

    expect(res.total).toBe(25);
    expect(res.page).toBe(2);
    expect(res.limit).toBe(10);
    expect(res.totalPages).toBe(3);
    expect(prisma.supplier.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: 'org-1',
          country: 'Norway',
          status: 'QUALIFIED',
        }),
        orderBy: { companyName: 'asc' },
        skip: 10,
        take: 10,
      }),
    );
  });

  it('falls back to safe default sorting when invalid sortBy is provided', async () => {
    await service.findAll('org-1', { sortBy: 'maliciousField; DROP TABLE', sortOrder: 'asc' });
    expect(prisma.supplier.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: 'asc' },
      }),
    );
  });

  it('throws NotFoundException when supplier belongs to another organization', async () => {
    prisma.supplier.findFirst.mockResolvedValueOnce(null);
    await expect(service.findOne('org-other', 'sup-1')).rejects.toThrow(NotFoundException);
  });

  it('creates, updates, and removes supplier with organizationId isolation', async () => {
    await service.create('org-1', {
      companyName: '  Ocean Co ',
      country: 'Oman',
      productCategory: 'Shrimp',
    });
    expect(prisma.supplier.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: 'org-1',
        normalizedName: 'ocean co',
      }),
    });

    await service.update('org-1', 'sup-1', { companyName: 'New Name' });
    expect(prisma.supplier.update).toHaveBeenCalledWith({
      where: { id: 'sup-1' },
      data: expect.objectContaining({ normalizedName: 'new name' }),
    });

    const del = await service.remove('org-1', 'sup-1');
    expect(del).toEqual({ success: true });
  });

  it('enforces RolesGuard on create, update, and remove', () => {
    const guard = new RolesGuard(new Reflector());
    const makeCtx = (handler: Function, role: string) =>
      ({
        getHandler: () => handler,
        getClass: () => SuppliersController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { role } }),
        }),
      }) as any;

    expect(() =>
      guard.canActivate(makeCtx(SuppliersController.prototype.create, 'EMPLOYEE')),
    ).toThrow(ForbiddenException);

    expect(() =>
      guard.canActivate(makeCtx(SuppliersController.prototype.remove, 'EMPLOYEE')),
    ).toThrow(ForbiddenException);

    expect(
      guard.canActivate(makeCtx(SuppliersController.prototype.create, 'PROCUREMENT_MANAGER')),
    ).toBe(true);
    expect(
      guard.canActivate(makeCtx(SuppliersController.prototype.remove, 'ADMIN')),
    ).toBe(true);
  });
});

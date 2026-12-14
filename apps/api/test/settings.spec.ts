import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SettingsController } from '../src/modules/settings/settings.controller';
import { RolesGuard } from '../src/common/guards/roles.guard';
import type { RequestUser } from '../src/common/decorators/current-user.decorator';

const adminUser: RequestUser = {
  id: 'u-1',
  email: 'admin@oceanpearls.com',
  fullName: 'Admin',
  organizationId: 'org-1',
  role: 'ADMIN',
};

describe('SettingsController', () => {
  let prisma: any;
  let auditLog: any;
  let controller: SettingsController;

  beforeEach(() => {
    prisma = {
      integrationConfiguration: {
        findUnique: vi.fn().mockResolvedValue({ aiProvider: 'openai', aiModel: 'gpt-4o-mini', demoMode: false }),
        upsert: vi.fn().mockResolvedValue({ id: 'cfg-1', aiProvider: 'gemini', aiModel: 'gemini-2.0-flash', demoMode: false }),
      },
      activityLog: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
    };
    auditLog = { record: vi.fn().mockResolvedValue(null) };
    controller = new SettingsController(
      prisma,
      auditLog,
      { getActiveConfig: () => ({ provider: 'openai', model: 'gpt-4o-mini', isConfigured: true }) } as any,
      { isConfigured: () => true } as any,
      { isConfigured: () => false } as any,
      { isConfigured: () => false } as any,
    );
  });

  it('rejects invalid aiProvider and empty aiModel', async () => {
    await expect(controller.updateSettings(adminUser, { aiProvider: 'unknown' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(controller.updateSettings(adminUser, { aiModel: '   ' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('updates settings scoped to organizationId and records audit log', async () => {
    await controller.updateSettings(adminUser, {
      aiProvider: 'gemini',
      aiModel: 'gemini-2.0-flash',
      demoMode: false,
    });
    expect(prisma.integrationConfiguration.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { organizationId: 'org-1' } }),
    );
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-1',
        userId: 'u-1',
        action: 'SETTINGS_UPDATED',
      }),
    );
  });

  it('paginates activity logs scoped to organizationId', async () => {
    const res = await controller.getActivityLogs(adminUser, '2', '10', 'INFO', 'SETTINGS');
    expect(res).toEqual({ data: [], total: 0, page: 2, limit: 10, totalPages: 1 });
    expect(prisma.activityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: 'org-1', level: 'INFO' }),
        skip: 10,
        take: 10,
      }),
    );
  });

  it('enforces RolesGuard on PATCH /settings', () => {
    const guard = new RolesGuard(new Reflector());
    const ctx = {
      getHandler: () => SettingsController.prototype.updateSettings,
      getClass: () => SettingsController,
      switchToHttp: () => ({ getRequest: () => ({ user: { role: 'EMPLOYEE' } }) }),
    } as any;
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});

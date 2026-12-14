import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { DraftStatus } from '@prisma/client';
import { CommunicationsController } from '../src/modules/communications/communications.controller';
import { AuditLogService } from '../src/common/services/audit-log.service';
import type { RequestUser } from '../src/common/decorators/current-user.decorator';

const user: RequestUser = {
  id: 'u-1',
  email: 'pm@oceanpearls.com',
  fullName: 'PM',
  organizationId: 'org-1',
  role: 'PROCUREMENT_MANAGER',
};

describe('CommunicationsController & AuditLogService', () => {
  let prisma: any;
  let emailService: any;
  let auditLog: any;
  let controller: CommunicationsController;

  beforeEach(() => {
    prisma = {
      aIDraft: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'draft-1',
          organizationId: 'org-1',
          subject: 'RFQ Shrimp',
          body: 'Please quote',
          status: DraftStatus.DRAFT,
          supplier: { email: 'sales@nordic.no' },
        }),
        update: vi.fn().mockResolvedValue({
          id: 'draft-1',
          subject: 'RFQ Shrimp',
          status: DraftStatus.APPROVED,
        }),
      },
      activityLog: {
        create: vi.fn().mockResolvedValue({ id: 'log-1' }),
      },
    };
    emailService = { sendEmail: vi.fn().mockResolvedValue({ sent: true }) };
    auditLog = new AuditLogService(prisma);
    controller = new CommunicationsController(prisma, emailService, auditLog);
  });

  it('approves draft and records DRAFT_APPROVED audit log', async () => {
    const res = await controller.approveDraft(user, 'draft-1');
    expect(res.status).toBe(DraftStatus.APPROVED);
    expect(prisma.activityLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: 'org-1',
        userId: 'u-1',
        action: 'DRAFT_APPROVED',
        entityType: 'AIDraft',
        entityId: 'draft-1',
      }),
    });
  });

  it('rejects sending an unapproved draft', async () => {
    const res = await controller.sendDraft(user, 'draft-1', {});
    expect(res).toEqual(expect.objectContaining({ sent: false }));
    expect(emailService.sendEmail).not.toHaveBeenCalled();
  });

  it('sends an approved draft and records DRAFT_SENT audit log', async () => {
    prisma.aIDraft.findFirst.mockResolvedValueOnce({
      id: 'draft-1',
      organizationId: 'org-1',
      subject: 'RFQ Shrimp',
      body: 'Please quote',
      status: DraftStatus.APPROVED,
      supplier: { email: 'sales@nordic.no' },
    });

    const res = await controller.sendDraft(user, 'draft-1', {});
    expect(res).toEqual({ sent: true });
    expect(prisma.activityLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'DRAFT_SENT',
        entityId: 'draft-1',
      }),
    });
  });

  it('throws NotFoundException when draft belongs to another organization', async () => {
    prisma.aIDraft.findFirst.mockResolvedValueOnce(null);
    await expect(controller.approveDraft(user, 'draft-other')).rejects.toThrow(NotFoundException);
  });

  it('sanitizes sensitive keys in AuditLogService metadata', async () => {
    await auditLog.record({
      organizationId: 'org-1',
      action: 'TEST',
      entityType: 'System',
      message: 'Test',
      metadata: {
        safeKey: 'ok',
        apiKey: 'secret-123',
        password: 'pw',
        authToken: 'tok',
      },
    });
    expect(prisma.activityLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metadata: { safeKey: 'ok' },
      }),
    });
  });
});

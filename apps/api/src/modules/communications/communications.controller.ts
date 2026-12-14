import { Body, Controller, Get, NotFoundException, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DraftStatus } from '@prisma/client';
import { AuthGuard } from '../../common/guards/auth.guard';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogService } from '../../common/services/audit-log.service';
import { EmailService } from '../integrations/email.service';

@ApiTags('Communications')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('communications')
export class CommunicationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly auditLog?: AuditLogService,
  ) {}

  @Get('drafts')
  listDrafts(@CurrentUser() user: RequestUser) {
    return this.prisma.aIDraft.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: 'desc' },
      include: { supplier: true, purchaseRequest: true },
    });
  }

  @Patch('drafts/:id')
  async updateDraft(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() body: { subject?: string; body?: string },
  ) {
    const draft = await this.prisma.aIDraft.findFirst({ where: { id, organizationId: user.organizationId } });
    if (!draft) throw new NotFoundException('المسودة غير موجودة');
    return this.prisma.aIDraft.update({ where: { id }, data: body });
  }

  @Post('drafts/:id/approve')
  async approveDraft(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    const draft = await this.prisma.aIDraft.findFirst({ where: { id, organizationId: user.organizationId } });
    if (!draft) throw new NotFoundException('المسودة غير موجودة');
    const updated = await this.prisma.aIDraft.update({
      where: { id },
      data: { status: DraftStatus.APPROVED, approvedBy: user.id, approvedAt: new Date() },
    });
    await this.auditLog?.record({
      organizationId: user.organizationId,
      userId: user.id,
      action: 'DRAFT_APPROVED',
      entityType: 'AIDraft',
      entityId: id,
      message: `تم اعتماد مسودة التواصل: ${updated.subject}`,
    });
    return updated;
  }

  @Post('drafts/:id/send')
  async sendDraft(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() body: { toEmail?: string },
  ) {
    const draft = await this.prisma.aIDraft.findFirst({
      where: { id, organizationId: user.organizationId },
      include: { supplier: true },
    });
    if (!draft) throw new NotFoundException('المسودة غير موجودة');
    if (draft.status !== DraftStatus.APPROVED) {
      return { sent: false, message: 'يجب اعتماد المسودة من قبل المستخدم أولاً قبل الإرسال' };
    }

    const recipient = body.toEmail || draft.supplier?.email;
    if (!recipient) {
      return { sent: false, message: 'لا يوجد بريد إلكتروني مسجل للمورد. يمكنك نسخ المسودة يدوياً.' };
    }

    const result = await this.emailService.sendEmail(recipient, draft.subject, draft.body);
    if (result.sent) {
      await this.prisma.aIDraft.update({
        where: { id },
        data: { status: DraftStatus.SENT, sentAt: new Date() },
      });
      await this.auditLog?.record({
        organizationId: user.organizationId,
        userId: user.id,
        action: 'DRAFT_SENT',
        entityType: 'AIDraft',
        entityId: id,
        message: `تم إرسال مسودة التواصل: ${draft.subject}`,
      });
    }
    return result;
  }
}

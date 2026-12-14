import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PurchaseRequestStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogService } from '../../common/services/audit-log.service';
import { CreatePurchaseRequestDto, UpdatePurchaseRequestDto } from './dto/purchase-request.dto';

const ALLOWED_SORT_FIELDS = ['createdAt', 'title', 'budget', 'quantity', 'status'] as const;
type SortField = (typeof ALLOWED_SORT_FIELDS)[number];

export const ALLOWED_STATUS_TRANSITIONS: Record<PurchaseRequestStatus, PurchaseRequestStatus[]> = {
  DRAFT: ['OPEN', 'ARCHIVED'],
  OPEN: ['RESEARCHING', 'QUOTED', 'ARCHIVED'],
  RESEARCHING: ['QUOTED', 'ANALYZING', 'ARCHIVED'],
  QUOTED: ['ANALYZING', 'COMPLETED', 'ARCHIVED'],
  ANALYZING: ['COMPLETED', 'ARCHIVED'],
  COMPLETED: ['ARCHIVED'],
  ARCHIVED: [],
};

@Injectable()
export class PurchaseRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog?: AuditLogService,
  ) {}

  async findAll(
    organizationId: string,
    query: {
      search?: string;
      status?: PurchaseRequestStatus;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: string;
    },
  ) {
    const where: Prisma.PurchaseRequestWhereInput = { organizationId };
    if (query.status && Object.values(PurchaseRequestStatus).includes(query.status)) {
      where.status = query.status;
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { productName: { contains: term, mode: 'insensitive' } },
        { productCategory: { contains: term, mode: 'insensitive' } },
      ];
    }

    const sortBy: SortField = ALLOWED_SORT_FIELDS.includes(query.sortBy as SortField)
      ? (query.sortBy as SortField)
      : 'createdAt';
    const sortOrder: 'asc' | 'desc' = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const select = {
      id: true,
      title: true,
      productName: true,
      productCategory: true,
      quantity: true,
      unit: true,
      targetCountries: true,
      budget: true,
      currency: true,
      status: true,
      isDemo: true,
      createdAt: true,
    };

    const paginated = query.page !== undefined || query.limit !== undefined;
    if (!paginated) {
      return this.prisma.purchaseRequest.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        select,
        take: 100,
      });
    }

    const page = Number.isFinite(query.page) && (query.page as number) >= 1 ? (query.page as number) : 1;
    const limit =
      Number.isFinite(query.limit) && (query.limit as number) >= 1
        ? Math.min(100, query.limit as number)
        : 20;

    const [data, total] = await Promise.all([
      this.prisma.purchaseRequest.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
        select,
      }),
      this.prisma.purchaseRequest.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async findOne(organizationId: string, id: string) {
    const request = await this.prisma.purchaseRequest.findFirst({
      where: { id, organizationId },
      include: {
        quotations: { include: { supplier: true } },
        researches: { include: { results: true } },
        analyses: { orderBy: { createdAt: 'desc' }, take: 1 },
        aiDrafts: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!request) {
      throw new NotFoundException('طلب الشراء غير موجود');
    }
    return request;
  }

  async create(organizationId: string, userId: string, dto: CreatePurchaseRequestDto) {
    const created = await this.prisma.purchaseRequest.create({
      data: {
        ...dto,
        organizationId,
        createdById: userId,
      },
    });
    await this.auditLog?.record({
      organizationId,
      userId,
      action: 'PURCHASE_REQUEST_CREATED',
      entityType: 'PurchaseRequest',
      entityId: created.id,
      message: `تم إنشاء طلب شراء: ${created.title}`,
    });
    return created;
  }

  async update(organizationId: string, id: string, dto: UpdatePurchaseRequestDto) {
    const existing = await this.findOne(organizationId, id);

    if (dto.status && dto.status !== existing.status) {
      const allowed = ALLOWED_STATUS_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(dto.status)) {
        throw new BadRequestException(
          `لا يمكن تغيير حالة الطلب من ${existing.status} إلى ${dto.status}`,
        );
      }
    }

    const updated = await this.prisma.purchaseRequest.update({
      where: { id },
      data: dto,
    });
    await this.auditLog?.record({
      organizationId,
      action: 'PURCHASE_REQUEST_UPDATED',
      entityType: 'PurchaseRequest',
      entityId: id,
      message: `تم تحديث طلب الشراء: ${updated.title}`,
    });
    return updated;
  }

  async remove(organizationId: string, id: string) {
    const existing = await this.findOne(organizationId, id);
    if (existing.status === PurchaseRequestStatus.ARCHIVED) {
      return { success: true };
    }

    const activeExecutions = await this.prisma.aIExecution.count({
      where: {
        purchaseRequestId: id,
        organizationId,
        status: { in: ['PENDING', 'RUNNING'] },
      },
    });

    if (activeExecutions > 0) {
      throw new BadRequestException('لا يمكن أرشفة طلب شراء أثناء وجود عمليات ذكاء اصطناعي نشطة');
    }

    await this.prisma.purchaseRequest.update({
      where: { id },
      data: { status: PurchaseRequestStatus.ARCHIVED },
    });
    await this.auditLog?.record({
      organizationId,
      action: 'PURCHASE_REQUEST_ARCHIVED',
      entityType: 'PurchaseRequest',
      entityId: id,
      message: `تمت أرشفة طلب الشراء: ${existing.title}`,
    });
    return { success: true };
  }
}

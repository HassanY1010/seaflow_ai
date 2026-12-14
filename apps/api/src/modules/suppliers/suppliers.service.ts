import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, SupplierStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogService } from '../../common/services/audit-log.service';
import { CreateSupplierDto, UpdateSupplierDto } from './dto/supplier.dto';

const ALLOWED_SORT_FIELDS = ['createdAt', 'companyName', 'country', 'productCategory', 'status'] as const;
type SortField = (typeof ALLOWED_SORT_FIELDS)[number];

@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog?: AuditLogService,
  ) {}

  async findAll(
    organizationId: string,
    query: {
      search?: string;
      country?: string;
      status?: SupplierStatus;
      category?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: string;
    },
  ) {
    const page = Number.isFinite(query.page) && (query.page as number) >= 1 ? (query.page as number) : 1;
    const limit =
      Number.isFinite(query.limit) && (query.limit as number) >= 1
        ? Math.min(100, query.limit as number)
        : 20;

    const sortBy: SortField = ALLOWED_SORT_FIELDS.includes(query.sortBy as SortField)
      ? (query.sortBy as SortField)
      : 'createdAt';
    const sortOrder: 'asc' | 'desc' = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const where: Prisma.SupplierWhereInput = { organizationId };

    if (query.country) where.country = query.country;
    if (query.status && Object.values(SupplierStatus).includes(query.status)) {
      where.status = query.status;
    }
    if (query.category) where.productCategory = query.category;
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { companyName: { contains: term, mode: 'insensitive' } },
        { country: { contains: term, mode: 'insensitive' } },
        { productCategory: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { website: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.supplier.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          companyName: true,
          country: true,
          website: true,
          email: true,
          phone: true,
          productCategory: true,
          status: true,
          sourceUrl: true,
          isDemo: true,
          createdAt: true,
        },
      }),
      this.prisma.supplier.count({ where }),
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
    const supplier = await this.prisma.supplier.findFirst({
      where: { id, organizationId },
      include: { contacts: true, quotations: true },
    });
    if (!supplier) {
      throw new NotFoundException('المورد غير موجود');
    }
    return supplier;
  }

  async create(organizationId: string, dto: CreateSupplierDto) {
    try {
      const created = await this.prisma.supplier.create({
        data: {
          ...dto,
          normalizedName: dto.companyName.trim().toLowerCase(),
          organizationId,
        },
      });
      await this.auditLog?.record({
        organizationId,
        action: 'SUPPLIER_CREATED',
        entityType: 'Supplier',
        entityId: created.id,
        message: `تم إضافة المورد: ${created.companyName}`,
      });
      return created;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('المورد مسجل مسبقاً في هذه المؤسسة');
      }
      throw error;
    }
  }

  async update(organizationId: string, id: string, dto: UpdateSupplierDto) {
    await this.findOne(organizationId, id);
    try {
      const updated = await this.prisma.supplier.update({
        where: { id },
        data: {
          ...dto,
          ...(dto.companyName ? { normalizedName: dto.companyName.trim().toLowerCase() } : {}),
        },
      });
      await this.auditLog?.record({
        organizationId,
        action: 'SUPPLIER_UPDATED',
        entityType: 'Supplier',
        entityId: id,
        message: `تم تحديث بيانات المورد: ${updated.companyName}`,
      });
      return updated;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('تعارض في بيانات المورد');
      }
      throw error;
    }
  }

  async remove(organizationId: string, id: string) {
    const existing = await this.findOne(organizationId, id);
    await this.prisma.supplier.delete({ where: { id } });
    await this.auditLog?.record({
      organizationId,
      action: 'SUPPLIER_DELETED',
      entityType: 'Supplier',
      entityId: id,
      message: `تم حذف المورد: ${existing.companyName}`,
    });
    return { success: true };
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { SupplierStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSupplierDto, UpdateSupplierDto } from './dto/supplier.dto';

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    organizationId: string,
    query: { search?: string; country?: string; status?: SupplierStatus; category?: string },
  ) {
    const where: Record<string, unknown> = { organizationId };

    if (query.country) where.country = query.country;
    if (query.status) where.status = query.status;
    if (query.category) where.productCategory = query.category;
    if (query.search) {
      where.OR = [
        { companyName: { contains: query.search, mode: 'insensitive' } },
        { country: { contains: query.search, mode: 'insensitive' } },
        { productCategory: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.supplier.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { contacts: true },
      take: 100,
    });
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
    return this.prisma.supplier.create({
      data: {
        ...dto,
        normalizedName: dto.companyName.trim().toLowerCase(),
        organizationId,
      },
    });
  }

  async update(organizationId: string, id: string, dto: UpdateSupplierDto) {
    await this.findOne(organizationId, id);
    return this.prisma.supplier.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.companyName ? { normalizedName: dto.companyName.trim().toLowerCase() } : {}),
      },
    });
  }

  async remove(organizationId: string, id: string) {
    await this.findOne(organizationId, id);
    await this.prisma.supplier.delete({ where: { id } });
    return { success: true };
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { PurchaseRequestStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePurchaseRequestDto, UpdatePurchaseRequestDto } from './dto/purchase-request.dto';

@Injectable()
export class PurchaseRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(organizationId: string, query: { search?: string; status?: PurchaseRequestStatus }) {
    const where: Record<string, unknown> = { organizationId };
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { productName: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.purchaseRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { quotations: true, researches: true, aiDrafts: true },
        },
      },
      take: 100,
    });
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
    return this.prisma.purchaseRequest.create({
      data: {
        ...dto,
        organizationId,
        createdById: userId,
      },
    });
  }

  async update(organizationId: string, id: string, dto: UpdatePurchaseRequestDto) {
    await this.findOne(organizationId, id);
    return this.prisma.purchaseRequest.update({
      where: { id },
      data: dto,
    });
  }

  async remove(organizationId: string, id: string) {
    await this.findOne(organizationId, id);
    await this.prisma.purchaseRequest.update({
      where: { id },
      data: { status: PurchaseRequestStatus.ARCHIVED },
    });
    return { success: true };
  }
}

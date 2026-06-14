import { PrismaClient, UserRole, SupplierStatus, PurchaseRequestStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding SeaFlow AI database...');

  const passwordHash = await bcrypt.hash('SeaFlow2026!', 10);

  const user = await prisma.user.upsert({
    where: { email: 'admin@seaflow.ai' },
    update: {},
    create: {
      email: 'admin@seaflow.ai',
      passwordHash,
      fullName: 'أحمد المنصور',
      locale: 'ar',
    },
  });

  const org = await prisma.organization.upsert({
    where: { slug: 'seaflow-demo-trading' },
    update: {},
    create: {
      name: 'شركة سي فلو للتجارة البحرية (عرض تجريبي)',
      slug: 'seaflow-demo-trading',
      country: 'Saudi Arabia',
    },
  });

  await prisma.organizationMember.upsert({
    where: {
      organizationId_userId: {
        organizationId: org.id,
        userId: user.id,
      },
    },
    update: {},
    create: {
      organizationId: org.id,
      userId: user.id,
      role: UserRole.ADMIN,
    },
  });

  await prisma.integrationConfiguration.upsert({
    where: { organizationId: org.id },
    update: {},
    create: {
      organizationId: org.id,
      aiProvider: 'openai',
      aiModel: 'gpt-4o-mini',
      demoMode: true,
      n8nEnabled: false,
      emailEnabled: false,
    },
  });

  const existingRequest = await prisma.purchaseRequest.findFirst({
    where: { organizationId: org.id, isDemo: true },
  });

  if (!existingRequest) {
    const pr = await prisma.purchaseRequest.create({
      data: {
        organizationId: org.id,
        createdById: user.id,
        title: 'استيراد 5,000 كجم روبيان مجمد (عرض تجريبي)',
        productName: 'Frozen Shrimp (Vannamei)',
        productCategory: 'Frozen Seafood',
        quantity: 5000,
        unit: 'KG',
        targetCountries: ['India', 'Vietnam', 'Ecuador'],
        budget: 25000,
        currency: 'USD',
        specifications: 'IQF, Headless Shell-On (HLSO), 21/25 count per lb, HACCP & BAP certified',
        shippingRequirements: 'Cold Chain Shipping (-18°C Reefer Container, CIF Jeddah)',
        additionalNotes: 'طلب تجريبي لاختبار دورة المشتريات والوكلاء الذكيين',
        status: PurchaseRequestStatus.OPEN,
        isDemo: true,
      },
    });

    const suppliersData = [
      {
        companyName: 'Apex Marine Exports Pvt Ltd (Demo)',
        normalizedName: 'apex marine exports',
        country: 'India',
        website: 'https://example.com/apex-marine-demo',
        email: 'sales@apexmarine-demo.example',
        productCategory: 'Frozen Shrimp',
        productDescription: 'IQF Vannamei Shrimp exporter from Andhra Pradesh, India.',
        status: SupplierStatus.QUALIFIED,
        sourceUrl: 'https://example.com/apex-marine-demo',
        sourceTitle: 'Demo Supplier Directory - India',
        confidenceNotes: 'بيانات تجريبية مصنفة بوضوح للعرض',
        isDemo: true,
      },
      {
        companyName: 'Mekong Delta Seafoods JSC (Demo)',
        normalizedName: 'mekong delta seafoods',
        country: 'Vietnam',
        website: 'https://example.com/mekong-seafoods-demo',
        email: 'export@mekongseafoods-demo.example',
        productCategory: 'Frozen Shrimp',
        productDescription: 'Processed and frozen Vannamei & Black Tiger shrimp.',
        status: SupplierStatus.RESPONDED,
        sourceUrl: 'https://example.com/mekong-seafoods-demo',
        sourceTitle: 'Demo Supplier Directory - Vietnam',
        confidenceNotes: 'بيانات تجريبية مصنفة بوضوح للعرض',
        isDemo: true,
      },
      {
        companyName: 'Pacifico Aqua Ecuador S.A. (Demo)',
        normalizedName: 'pacifico aqua ecuador',
        country: 'Ecuador',
        website: 'https://example.com/pacifico-aqua-demo',
        email: null,
        productCategory: 'Frozen Shrimp',
        productDescription: 'Ecuadorian farm-raised frozen shrimp.',
        status: SupplierStatus.DISCOVERED,
        sourceUrl: 'https://example.com/pacifico-aqua-demo',
        sourceTitle: 'Demo Supplier Directory - Ecuador',
        confidenceNotes: 'بيانات تجريبية مصنفة بوضوح للعرض',
        isDemo: true,
      },
    ];

    const createdSuppliers: Array<{ id: string }> = [];
    for (const s of suppliersData) {
      createdSuppliers.push(
        await prisma.supplier.create({
          data: {
            ...s,
            organizationId: org.id,
            discoveryDate: new Date(),
          },
        }),
      );
    }

    await prisma.quotation.create({
      data: {
        organizationId: org.id,
        purchaseRequestId: pr.id,
        supplierId: createdSuppliers[0].id,
        pricePerUnit: 4.85,
        totalPrice: 24250,
        currency: 'USD',
        availableQuantity: 5000,
        unit: 'KG',
        shippingTerms: 'CIF Jeddah',
        deliveryDays: 24,
        paymentTerms: '30% Advance, 70% against B/L',
        certificates: ['HACCP', 'BAP', 'ISO 22000'],
        specifications: 'HLSO 21/25 IQF',
        notes: 'عرض سعر تجريبي',
        isDemo: true,
      },
    });

    await prisma.quotation.create({
      data: {
        organizationId: org.id,
        purchaseRequestId: pr.id,
        supplierId: createdSuppliers[1].id,
        pricePerUnit: 4.65,
        totalPrice: 23250,
        currency: 'USD',
        availableQuantity: 4500,
        unit: 'KG',
        shippingTerms: 'FOB Ho Chi Minh',
        deliveryDays: 30,
        paymentTerms: 'L/C at sight',
        certificates: ['HACCP'],
        specifications: 'HLSO 21/25 IQF (500 KG short of target)',
        notes: 'عرض سعر تجريبي - الكمية أقل من المطلوب بـ 500 كجم',
        isDemo: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        organizationId: org.id,
        userId: user.id,
        action: 'SEED_DEMO_DATA',
        entityType: 'PurchaseRequest',
        entityId: pr.id,
        level: 'INFO',
        message: 'تمت تهيئة بيانات العرض التجريبي لطلب شراء 5,000 كجم روبيان مجمد',
      },
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

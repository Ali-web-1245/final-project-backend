import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding demo data...");

  const passwordHash = await bcrypt.hash("demo1234", 10);

  const user = await prisma.user.upsert({
    where: { email: "owner@demo.com" },
    update: {},
    create: {
      name: "Demo Owner",
      email: "owner@demo.com",
      phone: "03001234567",
      passwordHash,
    },
  });

  const shop = await prisma.shop.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      shopName: "Barkat General Store",
      ownerName: "Demo Owner",
      phone: "03001234567",
      businessType: "Grocery",
      address: "Main Bazar, Lahore",
    },
  });

  // Clean existing demo shop data (idempotent-ish for re-seed)
  await prisma.saleItem.deleteMany({ where: { sale: { shopId: shop.id } } });
  await prisma.sale.deleteMany({ where: { shopId: shop.id } });
  await prisma.transaction.deleteMany({ where: { shopId: shop.id } });
  await prisma.expense.deleteMany({ where: { shopId: shop.id } });
  await prisma.product.deleteMany({ where: { shopId: shop.id } });
  await prisma.category.deleteMany({ where: { shopId: shop.id } });
  await prisma.customer.deleteMany({ where: { shopId: shop.id } });

  const [c1, c2, c3] = await Promise.all([
    prisma.customer.create({ data: { shopId: shop.id, name: "Ali Khan", phone: "03011111111", address: "Lahore", notes: "Regular customer" } }),
    prisma.customer.create({ data: { shopId: shop.id, name: "Fatima Bibi", phone: "03022222222", address: "Lahore" } }),
    prisma.customer.create({ data: { shopId: shop.id, name: "Usman Traders", phone: "03033333333", address: "Model Town" } }),
  ]);

  const cat = await prisma.category.create({ data: { shopId: shop.id, name: "Grocery", type: "PRODUCT" } });
  const [p1, p2, p3] = await Promise.all([
    prisma.product.create({ data: { shopId: shop.id, categoryId: cat.id, name: "Sugar 1kg", price: 180, costPrice: 160, quantity: 50, lowStockThreshold: 10, unit: "kg" } }),
    prisma.product.create({ data: { shopId: shop.id, categoryId: cat.id, name: "Cooking Oil 1L", price: 520, costPrice: 480, quantity: 30, lowStockThreshold: 5, unit: "ltr" } }),
    prisma.product.create({ data: { shopId: shop.id, categoryId: cat.id, name: "Tea 250g", price: 350, costPrice: 300, quantity: 4, lowStockThreshold: 5, unit: "pack" } }),
  ]);

  // Ledger transactions
  await prisma.transaction.createMany({
    data: [
      { shopId: shop.id, customerId: c1.id, type: "CREDIT", amount: 2500, note: "Udhaar - groceries" },
      { shopId: shop.id, customerId: c1.id, type: "PAYMENT", amount: 1000, note: "Partial payment" },
      { shopId: shop.id, customerId: c2.id, type: "CREDIT", amount: 1800, note: "Udhaar" },
      { shopId: shop.id, customerId: c2.id, type: "PAYMENT", amount: 1800, note: "Full payment" },
      { shopId: shop.id, customerId: c3.id, type: "CREDIT", amount: 5200, note: "Monthly udhaar" },
    ],
  });

  // Sales (ledger entries mirror sale service behavior for consistency)
  const sale1 = await prisma.sale.create({
    data: {
      shopId: shop.id,
      customerId: c1.id,
      invoiceNumber: "INV-SEED-001",
      totalAmount: 700,
      discount: 0,
      netAmount: 700,
      paidAmount: 700,
      dueAmount: 0,
      note: "Cash sale",
      items: { create: [{ productId: p1.id, name: "Sugar 1kg", quantity: 1, unitPrice: 180, total: 180 }, { productId: p2.id, name: "Cooking Oil 1L", quantity: 1, unitPrice: 520, total: 520 }] },
    },
  });
  await prisma.transaction.createMany({
    data: [
      { shopId: shop.id, customerId: c1.id, type: "CREDIT", amount: 700, note: "Sale INV-SEED-001", reference: sale1.id },
      { shopId: shop.id, customerId: c1.id, type: "PAYMENT", amount: 700, note: "Payment for sale INV-SEED-001", reference: sale1.id },
    ],
  });

  const sale2 = await prisma.sale.create({
    data: {
      shopId: shop.id,
      customerId: c3.id,
      invoiceNumber: "INV-SEED-002",
      totalAmount: 3500,
      discount: 100,
      netAmount: 3400,
      paidAmount: 2000,
      dueAmount: 1400,
      note: "Partial payment sale",
      items: { create: [{ productId: p2.id, name: "Cooking Oil 1L", quantity: 5, unitPrice: 520, total: 2600 }, { productId: p3.id, name: "Tea 250g", quantity: 2, unitPrice: 350, total: 700 }, { name: "Misc items", quantity: 1, unitPrice: 200, total: 200 }] },
    },
  });
  await prisma.transaction.createMany({
    data: [
      { shopId: shop.id, customerId: c3.id, type: "CREDIT", amount: 3400, note: "Sale INV-SEED-002", reference: sale2.id },
      { shopId: shop.id, customerId: c3.id, type: "PAYMENT", amount: 2000, note: "Payment for sale INV-SEED-002", reference: sale2.id },
    ],
  });

  // Expenses
  await prisma.expense.createMany({
    data: [
      { shopId: shop.id, category: "Rent", amount: 15000, note: "Monthly shop rent" },
      { shopId: shop.id, category: "Electricity", amount: 3200, note: "Electricity bill" },
      { shopId: shop.id, category: "Supplies", amount: 1200, note: "Bags and packaging" },
    ],
  });

  console.log("Seed complete.");
  console.log("Demo login: owner@demo.com / demo1234");
  console.log(`Shop: ${shop.shopName} (${shop.id})`);
  console.log(`Customers: ${c1.name}, ${c2.name}, ${c3.name}`);
  console.log(`Sales: ${sale1.invoiceNumber}, ${sale2.invoiceNumber}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });

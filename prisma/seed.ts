import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL wajib diisi sebelum menjalankan prisma db seed.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

function addDays(base: Date, days: number): Date {
  const result = new Date(base);
  result.setDate(result.getDate() + days);
  return result;
}

async function main() {
  const now = new Date();
  const nextMonth = addDays(now, 30);
  const nextYear = addDays(now, 365);

  const adminEmail = (
    process.env.SEED_ADMIN_EMAIL || "admin@kelolahub.local"
  ).toLowerCase();
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || "AdminKelolaHub123!";
  const clientEmail = (
    process.env.SEED_CLIENT_EMAIL || "client@konveksijaya.co.id"
  ).toLowerCase();
  const clientPassword =
    process.env.SEED_CLIENT_PASSWORD || "KlienKonveksi123!";

  // 1. AppSettings default (singleton row id = "default")
  await prisma.appSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      businessName: "KelolaHub Studio",
      businessAddress: "Jakarta, Indonesia",
      businessEmail: "billing@kelolahub.local",
      businessWhatsapp: "6281200000000",
      bankName: "BCA",
      bankAccountNumber: "1234567890",
      bankAccountHolder: "KelolaHub Studio",
      isPkp: false,
      defaultTaxEnabled: false,
      defaultTaxRatePercent: 0,
      defaultGracePeriodDays: 5,
      autoInvoiceDaysBefore: 14,
      invoicePrefix: "INV",
    },
    update: {},
  });

  // 2. Akun ADMIN
  const adminPasswordHash = await bcrypt.hash(adminPassword, 12);
  await prisma.user.upsert({
    where: { email: adminEmail },
    create: {
      email: adminEmail,
      name: "Administrator KelolaHub",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      isActive: true,
      mustChangePassword: false,
    },
    update: {},
  });

  // 3. Klien 1 — Konveksi Jaya (Selesai)
  const konveksiClient = await prisma.client.upsert({
    where: { id: "seed-client-konveksi-jaya" },
    create: {
      id: "seed-client-konveksi-jaya",
      name: "Konveksi Jaya",
      picName: "Hendra Wijaya",
      whatsapp: "6281234567801",
      email: "finance@konveksijaya.co.id",
      address: "Bandung, Jawa Barat",
      notes: "Klien produksi konveksi — fase operasional aktif.",
      isActive: true,
    },
    update: {},
  });

  const konveksiProject = await prisma.project.upsert({
    where: { id: "seed-project-erp-konveksi" },
    create: {
      id: "seed-project-erp-konveksi",
      clientId: konveksiClient.id,
      name: "Sistem ERP Konveksi",
      appUrl: "https://erp.konveksijaya.com",
      description: "Sistem ERP produksi, stok kain, dan pencatatan order.",
      serviceStatus: "ACTIVE",
      gracePeriodDays: 5,
      initialBuildPrice: 5000000,
      handoverDate: addDays(now, -60),
    },
    update: {},
  });

  const konveksiVps = await prisma.infraAsset.upsert({
    where: { id: "seed-infra-vps-konveksi" },
    create: {
      id: "seed-infra-vps-konveksi",
      type: "VPS",
      provider: "IDCloudHost",
      label: "VPS Produksi Konveksi Jaya",
      hostnameOrDomain: "vps-konveksi-01.konveksijaya.com",
      costAmount: 87000,
      billingCycle: "MONTHLY",
      renewalDate: nextMonth,
      credentialRef: "Bitwarden / KelolaHub / Konveksi Jaya VPS",
    },
    update: {},
  });

  const konveksiDomain = await prisma.infraAsset.upsert({
    where: { id: "seed-infra-domain-konveksi" },
    create: {
      id: "seed-infra-domain-konveksi",
      type: "DOMAIN",
      provider: "IDCloudHost",
      label: "Domain konveksijaya.com",
      hostnameOrDomain: "konveksijaya.com",
      costAmount: 250000,
      billingCycle: "ANNUAL",
      renewalDate: nextYear,
      credentialRef: "Bitwarden / KelolaHub / Domain Registrar",
    },
    update: {},
  });

  await prisma.projectInfraLink.upsert({
    where: {
      projectId_infraAssetId: {
        projectId: konveksiProject.id,
        infraAssetId: konveksiVps.id,
      },
    },
    create: {
      projectId: konveksiProject.id,
      infraAssetId: konveksiVps.id,
      costAllocationPct: 100,
    },
    update: {},
  });

  await prisma.projectInfraLink.upsert({
    where: {
      projectId_infraAssetId: {
        projectId: konveksiProject.id,
        infraAssetId: konveksiDomain.id,
      },
    },
    create: {
      projectId: konveksiProject.id,
      infraAssetId: konveksiDomain.id,
      costAllocationPct: 100,
    },
    update: {},
  });

  await prisma.subscriptionItem.upsert({
    where: { id: "seed-sub-vps-konveksi" },
    create: {
      id: "seed-sub-vps-konveksi",
      projectId: konveksiProject.id,
      infraAssetId: konveksiVps.id,
      category: "VPS_RECURRING",
      label: "Server VPS Bulanan (IDCloudHost)",
      priceAmount: 100000,
      costAmount: 87000,
      billingCycle: "MONTHLY",
      nextBillingDate: nextMonth,
      isActive: true,
    },
    update: {},
  });

  await prisma.subscriptionItem.upsert({
    where: { id: "seed-sub-domain-konveksi" },
    create: {
      id: "seed-sub-domain-konveksi",
      projectId: konveksiProject.id,
      infraAssetId: konveksiDomain.id,
      category: "DOMAIN_RECURRING",
      label: "Perpanjangan Domain konveksijaya.com",
      priceAmount: 300000,
      costAmount: 250000,
      billingCycle: "ANNUAL",
      nextBillingDate: nextYear,
      isActive: true,
    },
    update: {},
  });

  // Akun portal klien untuk Konveksi Jaya
  const clientPasswordHash = await bcrypt.hash(clientPassword, 12);
  await prisma.user.upsert({
    where: { email: clientEmail },
    create: {
      email: clientEmail,
      name: "Hendra Wijaya (Konveksi Jaya)",
      passwordHash: clientPasswordHash,
      role: "CLIENT",
      clientId: konveksiClient.id,
      isActive: true,
      mustChangePassword: false,
    },
    update: {},
  });

  // 4. Klien 2 — Berkah Garment (Pengembangan)
  const berkahClient = await prisma.client.upsert({
    where: { id: "seed-client-berkah-garment" },
    create: {
      id: "seed-client-berkah-garment",
      name: "Berkah Garment",
      picName: "Siti Rahmawati",
      whatsapp: "6281234567802",
      email: "operasional@berkahgarment.id",
      address: "Solo, Jawa Tengah",
      notes: "Proyek dalam tahap pengembangan & persiapan serah terima.",
      isActive: true,
    },
    update: {},
  });

  const berkahProject = await prisma.project.upsert({
    where: { id: "seed-project-erp-berkah" },
    create: {
      id: "seed-project-erp-berkah",
      clientId: berkahClient.id,
      name: "ERP Produksi Berkah",
      appUrl: "https://erp.berkahgarment.id",
      description: "Sistem ERP lini produksi garment dan gudang bahan baku.",
      serviceStatus: "ACTIVE",
      gracePeriodDays: 5,
      initialBuildPrice: 5000000,
    },
    update: {},
  });

  const berkahVps = await prisma.infraAsset.upsert({
    where: { id: "seed-infra-vps-berkah" },
    create: {
      id: "seed-infra-vps-berkah",
      type: "VPS",
      provider: "IDCloudHost",
      label: "VPS Produksi Berkah Garment",
      hostnameOrDomain: "vps-berkah-01.berkahgarment.id",
      costAmount: 87000,
      billingCycle: "MONTHLY",
      renewalDate: nextMonth,
      credentialRef: "Bitwarden / KelolaHub / Berkah Garment VPS",
    },
    update: {},
  });

  const berkahDomain = await prisma.infraAsset.upsert({
    where: { id: "seed-infra-domain-berkah" },
    create: {
      id: "seed-infra-domain-berkah",
      type: "DOMAIN",
      provider: "IDCloudHost",
      label: "Domain berkahgarment.id",
      hostnameOrDomain: "berkahgarment.id",
      costAmount: 250000,
      billingCycle: "ANNUAL",
      renewalDate: nextYear,
      credentialRef: "Bitwarden / KelolaHub / Domain Registrar",
    },
    update: {},
  });

  await prisma.projectInfraLink.upsert({
    where: {
      projectId_infraAssetId: {
        projectId: berkahProject.id,
        infraAssetId: berkahVps.id,
      },
    },
    create: {
      projectId: berkahProject.id,
      infraAssetId: berkahVps.id,
      costAllocationPct: 100,
    },
    update: {},
  });

  await prisma.projectInfraLink.upsert({
    where: {
      projectId_infraAssetId: {
        projectId: berkahProject.id,
        infraAssetId: berkahDomain.id,
      },
    },
    create: {
      projectId: berkahProject.id,
      infraAssetId: berkahDomain.id,
      costAllocationPct: 100,
    },
    update: {},
  });

  await prisma.subscriptionItem.upsert({
    where: { id: "seed-sub-vps-berkah" },
    create: {
      id: "seed-sub-vps-berkah",
      projectId: berkahProject.id,
      infraAssetId: berkahVps.id,
      category: "VPS_RECURRING",
      label: "Server VPS Bulanan (IDCloudHost)",
      priceAmount: 150000,
      costAmount: 87000,
      billingCycle: "MONTHLY",
      nextBillingDate: nextMonth,
      isActive: true,
    },
    update: {},
  });

  await prisma.subscriptionItem.upsert({
    where: { id: "seed-sub-domain-berkah" },
    create: {
      id: "seed-sub-domain-berkah",
      projectId: berkahProject.id,
      infraAssetId: berkahDomain.id,
      category: "DOMAIN_RECURRING",
      label: "Perpanjangan Domain berkahgarment.id",
      priceAmount: 300000,
      costAmount: 250000,
      billingCycle: "ANNUAL",
      nextBillingDate: nextYear,
      isActive: true,
    },
    update: {},
  });

  console.log("Seed KelolaHub selesai:");
  console.log(`- Admin  : ${adminEmail} / ${adminPassword}`);
  console.log(`- Klien 1: ${clientEmail} / ${clientPassword} (Konveksi Jaya)`);
  console.log("- Klien 2: Berkah Garment (belum memiliki akun portal — dibuat via Admin)");
}

main()
  .catch((error) => {
    console.error("Gagal menjalankan seed KelolaHub:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

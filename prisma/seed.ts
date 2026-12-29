import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL wajib diisi sebelum menjalankan prisma db seed.",
  );
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

function addDays(base: Date, days: number): Date {
  const result = new Date(base);
  result.setDate(result.getDate() + days);
  return result;
}

function monthsAgoDate(base: Date, monthsAgo: number, dayOfMonth = 12): Date {
  return new Date(base.getFullYear(), base.getMonth() - monthsAgo, dayOfMonth, 10, 0, 0);
}

/**
 * PNG 1x1 valid (header + IHDR + IDAT + IEND) untuk dummy bukti transfer lokal
 * agar pratinjau file di /api/payments/proof/[proofId] dapat terbuka di dev.
 */
const DUMMY_PROOF_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

async function ensureDummyProofFile(fileKey: string): Promise<number> {
  const buffer = Buffer.from(DUMMY_PROOF_PNG_BASE64, "base64");
  const fullPath = path.join(process.cwd(), ".uploads", fileKey);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, buffer);
  return buffer.length;
}

async function main() {
  const now = new Date();
  const currentYear = now.getFullYear();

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

  // 1. AppSettings default
  await prisma.appSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      businessName: "KelolaHub Studio",
      businessAddress: "Jl. Kemang Raya No. 48, Jakarta Selatan",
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
  const adminUser = await prisma.user.upsert({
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

  // =========================================================================
  // 3. KLIEN (6 Klien Realistis)
  // =========================================================================
  const konveksiClient = await prisma.client.upsert({
    where: { id: "seed-client-konveksi-jaya" },
    create: {
      id: "seed-client-konveksi-jaya",
      name: "Konveksi Jaya",
      picName: "Hendra Wijaya",
      whatsapp: "6281234567801",
      email: "finance@konveksijaya.co.id",
      address: "Jl. Cicendo No. 12, Bandung",
      notes: "Klien produksi konveksi — operasional stabil.",
      isActive: true,
    },
    update: {},
  });

  const berkahClient = await prisma.client.upsert({
    where: { id: "seed-client-berkah-garment" },
    create: {
      id: "seed-client-berkah-garment",
      name: "Berkah Garment",
      picName: "Siti Rahmawati",
      whatsapp: "6281234567802",
      email: "operasional@berkahgarment.id",
      address: "Jl. Slamet Riyadi No. 89, Solo",
      notes: "Proyek dalam tahap pengembangan & serah terima awal.",
      isActive: true,
    },
    update: {},
  });

  const logistikClient = await prisma.client.upsert({
    where: { id: "seed-client-maju-logistik" },
    create: {
      id: "seed-client-maju-logistik",
      name: "CV Maju Logistik",
      picName: "Dedi Kurniawan",
      whatsapp: "6281234567803",
      email: "finance@majulogistik.co.id",
      address: "Kawasan Industri Jababeka, Bekasi",
      notes: "Menggunakan VPS khusus + backup storage tambahan.",
      isActive: true,
    },
    update: {},
  });

  const tekstilClient = await prisma.client.upsert({
    where: { id: "seed-client-nusantara-tekstil" },
    create: {
      id: "seed-client-nusantara-tekstil",
      name: "PT Nusantara Tekstil",
      picName: "Ratna Dewi",
      whatsapp: "6281234567804",
      email: "it@nusantaratekstil.id",
      address: "Jl. Raya Rancaekek Km 21, Bandung",
      notes: "Berlangganan paket All-In tahunan + server staging.",
      isActive: true,
    },
    update: {},
  });

  const klinikClient = await prisma.client.upsert({
    where: { id: "seed-client-klinik-sentosa" },
    create: {
      id: "seed-client-klinik-sentosa",
      name: "Klinik Sehat Sentosa",
      picName: "dr. Arif Pratama",
      whatsapp: "6281234567805",
      email: "admin@kliniksentosa.id",
      address: "Jl. Magelang No. 55, Yogyakarta",
      notes: "Menunggu pelunasan tunggakan bulan berjalan.",
      isActive: true,
    },
    update: {},
  });

  const makmurClient = await prisma.client.upsert({
    where: { id: "seed-client-tb-makmur" },
    create: {
      id: "seed-client-tb-makmur",
      name: "Toko Bangunan Makmur",
      picName: "Bambang Sutrisno",
      whatsapp: "6281234567806",
      email: "owner@tbmakmur.com",
      address: "Jl. Ahmad Yani No. 104, Surabaya",
      notes: "Pembayaran selalu tepat waktu via transfer BCA.",
      isActive: true,
    },
    update: {},
  });

  // =========================================================================
  // 4. AKUN PORTAL KLIEN
  // =========================================================================
  const clientPasswordHash = await bcrypt.hash(clientPassword, 12);
  const konveksiUser = await prisma.user.upsert({
    where: { email: clientEmail },
    create: {
      email: clientEmail,
      name: "Hendra Wijaya (Konveksi Jaya)",
      passwordHash: clientPasswordHash,
      role: "CLIENT",
      clientId: konveksiClient.id,
      isActive: true,
      mustChangePassword: false,
      lastLoginAt: addDays(now, -1),
    },
    update: {},
  });

  const logistikUser = await prisma.user.upsert({
    where: { email: "finance@majulogistik.co.id" },
    create: {
      email: "finance@majulogistik.co.id",
      name: "Dedi Kurniawan (CV Maju Logistik)",
      passwordHash: await bcrypt.hash("KlienLogistik123!", 12),
      role: "CLIENT",
      clientId: logistikClient.id,
      isActive: true,
      mustChangePassword: false,
      lastLoginAt: addDays(now, -3),
    },
    update: {},
  });

  await prisma.user.upsert({
    where: { email: "it@nusantaratekstil.id" },
    create: {
      email: "it@nusantaratekstil.id",
      name: "Ratna Dewi (PT Nusantara Tekstil)",
      passwordHash: await bcrypt.hash("KlienTekstil123!", 12),
      role: "CLIENT",
      clientId: tekstilClient.id,
      isActive: true,
      mustChangePassword: false,
      lastLoginAt: addDays(now, -2),
    },
    update: {},
  });

  await prisma.user.upsert({
    where: { email: "admin@kliniksentosa.id" },
    create: {
      email: "admin@kliniksentosa.id",
      name: "dr. Arif Pratama (Klinik Sentosa)",
      passwordHash: await bcrypt.hash("KlienKlinik123!", 12),
      role: "CLIENT",
      clientId: klinikClient.id,
      isActive: true,
      mustChangePassword: false,
      lastLoginAt: addDays(now, -10),
    },
    update: {},
  });

  const makmurUser = await prisma.user.upsert({
    where: { email: "owner@tbmakmur.com" },
    create: {
      email: "owner@tbmakmur.com",
      name: "Bambang Sutrisno (TB Makmur)",
      passwordHash: await bcrypt.hash("KlienMakmur123!", 12),
      role: "CLIENT",
      clientId: makmurClient.id,
      isActive: true,
      mustChangePassword: false,
      lastLoginAt: now,
    },
    update: {},
  });

  // =========================================================================
  // 5. PROYEK (6 Proyek dengan variasi ACTIVE / GRACE_PERIOD / SUSPENDED)
  // =========================================================================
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
      handoverDate: addDays(now, -180),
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
      handoverDate: addDays(now, -45),
    },
    update: {},
  });

  const logistikProject = await prisma.project.upsert({
    where: { id: "seed-project-armada-logistik" },
    create: {
      id: "seed-project-armada-logistik",
      clientId: logistikClient.id,
      name: "Sistem Armada & Gudang",
      appUrl: "https://fleet.majulogistik.co.id",
      description: "Tracking pengiriman armada, manifest, dan stok gudang.",
      serviceStatus: "GRACE_PERIOD",
      gracePeriodDays: 5,
      statusReason:
        "Tagihan INV-2026-0010 melewati jatuh tempo 3 hari, sedang dalam masa tenggang.",
      statusUpdatedAt: addDays(now, -2),
      initialBuildPrice: 12000000,
      handoverDate: addDays(now, -210),
    },
    update: {
      serviceStatus: "GRACE_PERIOD",
      statusReason:
        "Tagihan INV-2026-0010 melewati jatuh tempo 3 hari, sedang dalam masa tenggang.",
      statusUpdatedAt: addDays(now, -2),
    },
  });

  const tekstilProject = await prisma.project.upsert({
    where: { id: "seed-project-erp-tekstil" },
    create: {
      id: "seed-project-erp-tekstil",
      clientId: tekstilClient.id,
      name: "ERP Inventory & Payroll",
      appUrl: "https://erp.nusantaratekstil.id",
      description: "Manajemen persediaan benang/kain serta payroll shift pabrik.",
      serviceStatus: "ACTIVE",
      gracePeriodDays: 7,
      initialBuildPrice: 18500000,
      handoverDate: addDays(now, -240),
    },
    update: {},
  });

  const klinikProject = await prisma.project.upsert({
    where: { id: "seed-project-simrs-klinik" },
    create: {
      id: "seed-project-simrs-klinik",
      clientId: klinikClient.id,
      name: "SIMRS Klinik Sentosa",
      appUrl: "https://simrs.kliniksentosa.id",
      description: "Antrean poli, rekam medis elektronik, dan kasir apotek.",
      serviceStatus: "SUSPENDED",
      gracePeriodDays: 5,
      statusReason:
        "Invoice INV-2026-0009 melewati batas masa tenggang 5 hari.",
      statusUpdatedAt: addDays(now, -3),
      initialBuildPrice: 9500000,
      handoverDate: addDays(now, -150),
    },
    update: {
      serviceStatus: "SUSPENDED",
      statusReason:
        "Invoice INV-2026-0009 melewati batas masa tenggang 5 hari.",
      statusUpdatedAt: addDays(now, -3),
    },
  });

  const makmurProject = await prisma.project.upsert({
    where: { id: "seed-project-pos-makmur" },
    create: {
      id: "seed-project-pos-makmur",
      clientId: makmurClient.id,
      name: "POS & Stok Gudang Makmur",
      appUrl: "https://pos.tbmakmur.com",
      description: "Kasir toko bangunan, piutang proyek, dan mutasi gudang.",
      serviceStatus: "ACTIVE",
      gracePeriodDays: 5,
      initialBuildPrice: 6500000,
      handoverDate: addDays(now, -120),
    },
    update: {},
  });

  // =========================================================================
  // 6. ASET INFRASTRUKTUR (VPS, Domain, Storage — termasuk segera perpanjang & lewat)
  // =========================================================================
  const infraSeedList = [
    {
      id: "seed-infra-vps-konveksi",
      type: "VPS" as const,
      provider: "IDCloudHost",
      label: "VPS Produksi Konveksi Jaya",
      hostnameOrDomain: "vps-konveksi-01.konveksijaya.com",
      costAmount: 87000,
      billingCycle: "MONTHLY" as const,
      renewalDate: addDays(now, 12), // Segera Perpanjang (<= 14h)
      credentialRef: "Bitwarden / KelolaHub / Konveksi Jaya VPS",
      links: [{ projectId: konveksiProject.id, pct: 100 }],
    },
    {
      id: "seed-infra-domain-konveksi",
      type: "DOMAIN" as const,
      provider: "IDCloudHost",
      label: "Domain konveksijaya.com",
      hostnameOrDomain: "konveksijaya.com",
      costAmount: 250000,
      billingCycle: "ANNUAL" as const,
      renewalDate: addDays(now, 210),
      credentialRef: "Bitwarden / KelolaHub / Registrar IDCloudHost",
      links: [{ projectId: konveksiProject.id, pct: 100 }],
    },
    {
      id: "seed-infra-vps-berkah",
      type: "VPS" as const,
      provider: "IDCloudHost",
      label: "VPS Produksi Berkah Garment",
      hostnameOrDomain: "vps-berkah-01.berkahgarment.id",
      costAmount: 87000,
      billingCycle: "MONTHLY" as const,
      renewalDate: addDays(now, 22), // Muncul di panel <= 30h
      credentialRef: "Bitwarden / KelolaHub / Berkah Garment VPS",
      links: [{ projectId: berkahProject.id, pct: 100 }],
    },
    {
      id: "seed-infra-domain-berkah",
      type: "DOMAIN" as const,
      provider: "IDCloudHost",
      label: "Domain berkahgarment.id",
      hostnameOrDomain: "berkahgarment.id",
      costAmount: 250000,
      billingCycle: "ANNUAL" as const,
      renewalDate: addDays(now, 320),
      credentialRef: "Bitwarden / KelolaHub / Registrar IDCloudHost",
      links: [{ projectId: berkahProject.id, pct: 100 }],
    },
    {
      id: "seed-infra-vps-logistik",
      type: "VPS" as const,
      provider: "Biznet Gio",
      label: "VPS Dedicated Maju Logistik",
      hostnameOrDomain: "neo-fleet-01.majulogistik.co.id",
      costAmount: 220000,
      billingCycle: "MONTHLY" as const,
      renewalDate: addDays(now, 5), // Segera Perpanjang (5 hari)
      credentialRef: "Bitwarden / KelolaHub / Biznet Gio Maju Logistik",
      links: [{ projectId: logistikProject.id, pct: 100 }],
    },
    {
      id: "seed-infra-storage-logistik",
      type: "STORAGE" as const,
      provider: "Cloudflare R2",
      label: "Object Storage Backup Armada",
      hostnameOrDomain: "r2-backup.majulogistik.co.id",
      costAmount: 45000,
      billingCycle: "MONTHLY" as const,
      renewalDate: addDays(now, 19),
      credentialRef: "Bitwarden / KelolaHub / Cloudflare R2",
      links: [{ projectId: logistikProject.id, pct: 100 }],
    },
    {
      id: "seed-infra-vps-shared-tekstil-makmur",
      type: "VPS" as const,
      provider: "IDCloudHost",
      label: "VPS Shared Staging & POS",
      hostnameOrDomain: "vps-shared-02.kelolahub.net",
      costAmount: 180000,
      billingCycle: "MONTHLY" as const,
      renewalDate: addDays(now, 9), // Segera Perpanjang
      credentialRef: "Bitwarden / KelolaHub / Shared VPS 02",
      links: [
        { projectId: tekstilProject.id, pct: 50 },
        { projectId: makmurProject.id, pct: 50 },
      ],
    },
    {
      id: "seed-infra-vps-klinik",
      type: "VPS" as const,
      provider: "IDCloudHost",
      label: "VPS SIMRS Klinik Sentosa",
      hostnameOrDomain: "vps-simrs.kliniksentosa.id",
      costAmount: 150000,
      billingCycle: "MONTHLY" as const,
      renewalDate: addDays(now, -2), // Lewat Jadwal!
      credentialRef: "Bitwarden / KelolaHub / Klinik Sentosa VPS",
      links: [{ projectId: klinikProject.id, pct: 100 }],
    },
    {
      id: "seed-infra-domain-tekstil",
      type: "DOMAIN" as const,
      provider: "Cloudflare Registrar",
      label: "Domain nusantaratekstil.id",
      hostnameOrDomain: "nusantaratekstil.id",
      costAmount: 260000,
      billingCycle: "ANNUAL" as const,
      renewalDate: addDays(now, 27), // Muncul di panel <= 30h
      credentialRef: "Bitwarden / KelolaHub / Cloudflare Domain",
      links: [{ projectId: tekstilProject.id, pct: 100 }],
    },
  ];

  for (const asset of infraSeedList) {
    await prisma.infraAsset.upsert({
      where: { id: asset.id },
      create: {
        id: asset.id,
        type: asset.type,
        provider: asset.provider,
        label: asset.label,
        hostnameOrDomain: asset.hostnameOrDomain,
        costAmount: asset.costAmount,
        billingCycle: asset.billingCycle,
        renewalDate: asset.renewalDate,
        credentialRef: asset.credentialRef,
      },
      update: {
        renewalDate: asset.renewalDate,
      },
    });

    for (const link of asset.links) {
      await prisma.projectInfraLink.upsert({
        where: {
          projectId_infraAssetId: {
            projectId: link.projectId,
            infraAssetId: asset.id,
          },
        },
        create: {
          projectId: link.projectId,
          infraAssetId: asset.id,
          costAllocationPct: link.pct,
        },
        update: { costAllocationPct: link.pct },
      });
    }
  }

  // =========================================================================
  // 7. ITEM LANGGANAN AKTIF (VPS Bulanan, Domain Tahunan, All-In Tahunan, Storage)
  // =========================================================================
  const subItems = [
    {
      id: "seed-sub-vps-konveksi",
      projectId: konveksiProject.id,
      infraAssetId: "seed-infra-vps-konveksi",
      category: "VPS_RECURRING" as const,
      label: "Server VPS Bulanan (IDCloudHost)",
      priceAmount: 100000,
      costAmount: 87000,
      billingCycle: "MONTHLY" as const,
      nextBillingDate: addDays(now, 20),
    },
    {
      id: "seed-sub-domain-konveksi",
      projectId: konveksiProject.id,
      infraAssetId: "seed-infra-domain-konveksi",
      category: "DOMAIN_RECURRING" as const,
      label: "Perpanjangan Domain konveksijaya.com",
      priceAmount: 300000,
      costAmount: 250000,
      billingCycle: "ANNUAL" as const,
      nextBillingDate: addDays(now, 210),
    },
    {
      id: "seed-sub-vps-berkah",
      projectId: berkahProject.id,
      infraAssetId: "seed-infra-vps-berkah",
      category: "VPS_RECURRING" as const,
      label: "Server VPS Bulanan (IDCloudHost)",
      priceAmount: 150000,
      costAmount: 87000,
      billingCycle: "MONTHLY" as const,
      nextBillingDate: addDays(now, 25),
    },
    {
      id: "seed-sub-domain-berkah",
      projectId: berkahProject.id,
      infraAssetId: "seed-infra-domain-berkah",
      category: "DOMAIN_RECURRING" as const,
      label: "Perpanjangan Domain berkahgarment.id",
      priceAmount: 300000,
      costAmount: 250000,
      billingCycle: "ANNUAL" as const,
      nextBillingDate: addDays(now, 320),
    },
    {
      id: "seed-sub-vps-logistik",
      projectId: logistikProject.id,
      infraAssetId: "seed-infra-vps-logistik",
      category: "VPS_RECURRING" as const,
      label: "Managed VPS Dedicated 4GB",
      priceAmount: 350000,
      costAmount: 220000,
      billingCycle: "MONTHLY" as const,
      nextBillingDate: addDays(now, 27),
    },
    {
      id: "seed-sub-storage-logistik",
      projectId: logistikProject.id,
      infraAssetId: "seed-infra-storage-logistik",
      category: "OTHER_RECURRING" as const,
      label: "Automated Cloud Backup 250GB",
      priceAmount: 100000,
      costAmount: 45000,
      billingCycle: "MONTHLY" as const,
      nextBillingDate: addDays(now, 27),
    },
    {
      id: "seed-sub-bundle-tekstil",
      projectId: tekstilProject.id,
      infraAssetId: "seed-infra-domain-tekstil",
      category: "BUNDLE_ALL_IN" as const,
      label: "Paket Maintenance All-In Tahunan + Domain",
      priceAmount: 3600000,
      costAmount: 1450000,
      billingCycle: "ANNUAL" as const,
      nextBillingDate: addDays(now, 140),
    },
    {
      id: "seed-sub-staging-tekstil",
      projectId: tekstilProject.id,
      infraAssetId: "seed-infra-vps-shared-tekstil-makmur",
      category: "VPS_RECURRING" as const,
      label: "Server Staging & QA Bulanan",
      priceAmount: 200000,
      costAmount: 90000,
      billingCycle: "MONTHLY" as const,
      nextBillingDate: addDays(now, 18),
    },
    {
      id: "seed-sub-vps-klinik",
      projectId: klinikProject.id,
      infraAssetId: "seed-infra-vps-klinik",
      category: "VPS_RECURRING" as const,
      label: "Server SIMRS & Backup Harian",
      priceAmount: 250000,
      costAmount: 150000,
      billingCycle: "MONTHLY" as const,
      nextBillingDate: addDays(now, 22),
    },
    {
      id: "seed-sub-vps-makmur",
      projectId: makmurProject.id,
      infraAssetId: "seed-infra-vps-shared-tekstil-makmur",
      category: "VPS_RECURRING" as const,
      label: "Managed Server POS & Gudang",
      priceAmount: 175000,
      costAmount: 90000,
      billingCycle: "MONTHLY" as const,
      nextBillingDate: addDays(now, 24),
    },
  ];

  for (const sub of subItems) {
    await prisma.subscriptionItem.upsert({
      where: { id: sub.id },
      create: {
        id: sub.id,
        projectId: sub.projectId,
        infraAssetId: sub.infraAssetId,
        category: sub.category,
        label: sub.label,
        priceAmount: sub.priceAmount,
        costAmount: sub.costAmount,
        billingCycle: sub.billingCycle,
        nextBillingDate: sub.nextBillingDate,
        isActive: true,
      },
      update: {},
    });
  }

  // =========================================================================
  // 8. INVOICE 6 BULAN TERAKHIR (PAID, WAITING_VERIFICATION, UNPAID, OVERDUE, DRAFT, VOID)
  // =========================================================================
  const invoiceSeedDefs = [
    // 5 bulan lalu — PAID (Tekstil All-In + Add-on)
    {
      id: "seed-inv-0001",
      invoiceNo: `INV-${currentYear}-0001`,
      clientId: tekstilClient.id,
      projectId: tekstilProject.id,
      status: "PAID" as const,
      issueDate: monthsAgoDate(now, 5, 3),
      dueDate: monthsAgoDate(now, 5, 17),
      paidAt: monthsAgoDate(now, 5, 10),
      subtotalAmount: 1850000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 1850000,
      totalCostAmount: 650000,
      paymentFeeAmount: 2500,
      lines: [
        {
          itemType: "BUNDLE_ALL_IN" as const,
          description: "Maintenance Sistem ERP Semesteran (ERP Inventory & Payroll)",
          unitPrice: 1200000,
          costSnapshotAmount: 500000,
        },
        {
          itemType: "ADDON_FEATURE" as const,
          description: "Custom Export Laporan Pajak Karyawan Excel",
          unitPrice: 650000,
          costSnapshotAmount: 150000,
        },
      ],
    },
    // 4 bulan lalu — PAID
    {
      id: "seed-inv-0002",
      invoiceNo: `INV-${currentYear}-0002`,
      clientId: logistikClient.id,
      projectId: logistikProject.id,
      status: "PAID" as const,
      issueDate: monthsAgoDate(now, 4, 2),
      dueDate: monthsAgoDate(now, 4, 16),
      paidAt: monthsAgoDate(now, 4, 12),
      subtotalAmount: 1200000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 1200000,
      totalCostAmount: 420000,
      paymentFeeAmount: 2500,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Managed VPS Dedicated 4GB + Cloud Backup",
          unitPrice: 450000,
          costSnapshotAmount: 265000,
        },
        {
          itemType: "ADDON_FEATURE" as const,
          description: "Integrasi Cetak Surat Jalan Thermal 80mm",
          unitPrice: 750000,
          costSnapshotAmount: 155000,
        },
      ],
    },
    // 3 bulan lalu — PAID
    {
      id: "seed-inv-0003",
      invoiceNo: `INV-${currentYear}-0003`,
      clientId: konveksiClient.id,
      projectId: konveksiProject.id,
      status: "PAID" as const,
      issueDate: monthsAgoDate(now, 3, 5),
      dueDate: monthsAgoDate(now, 3, 19),
      paidAt: monthsAgoDate(now, 3, 14),
      subtotalAmount: 950000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 950000,
      totalCostAmount: 387000,
      paymentFeeAmount: 0,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Server VPS Bulanan (Sistem ERP Konveksi)",
          unitPrice: 100000,
          costSnapshotAmount: 87000,
        },
        {
          itemType: "DOMAIN_RECURRING" as const,
          description: "Perpanjangan Domain konveksijaya.com (Tahunan)",
          unitPrice: 300000,
          costSnapshotAmount: 250000,
        },
        {
          itemType: "ADDON_FEATURE" as const,
          description: "Modul Rekap Upah Jahit Mingguan",
          unitPrice: 550000,
          costSnapshotAmount: 50000,
        },
      ],
    },
    // 2 bulan lalu — PAID (dengan PPN 11% untuk demo pemisahan PPN)
    {
      id: "seed-inv-0004",
      invoiceNo: `INV-${currentYear}-0004`,
      clientId: tekstilClient.id,
      projectId: tekstilProject.id,
      status: "PAID" as const,
      issueDate: monthsAgoDate(now, 2, 4),
      dueDate: monthsAgoDate(now, 2, 18),
      paidAt: monthsAgoDate(now, 2, 11),
      subtotalAmount: 2100000,
      taxEnabled: true,
      taxRatePercent: 11,
      taxAmount: 231000,
      totalAmount: 2331000,
      totalCostAmount: 690000,
      paymentFeeAmount: 6500,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Server Staging & QA Bulanan",
          unitPrice: 200000,
          costSnapshotAmount: 90000,
        },
        {
          itemType: "ADDON_FEATURE" as const,
          description: "Optimasi Query Stok Gudang & Dashboard Shift",
          unitPrice: 1900000,
          costSnapshotAmount: 600000,
        },
      ],
    },
    // 1 bulan lalu — PAID (gabungan beberapa klien)
    {
      id: "seed-inv-0005",
      invoiceNo: `INV-${currentYear}-0005`,
      clientId: makmurClient.id,
      projectId: makmurProject.id,
      status: "PAID" as const,
      issueDate: monthsAgoDate(now, 1, 3),
      dueDate: monthsAgoDate(now, 1, 17),
      paidAt: monthsAgoDate(now, 1, 9),
      subtotalAmount: 1475000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 1475000,
      totalCostAmount: 440000,
      paymentFeeAmount: 2500,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Managed Server POS & Gudang",
          unitPrice: 175000,
          costSnapshotAmount: 90000,
        },
        {
          itemType: "ADDON_FEATURE" as const,
          description: "Penambahan Fitur Retur Supplier & Nota Piutang",
          unitPrice: 1300000,
          costSnapshotAmount: 350000,
        },
      ],
    },
    // Bulan ini — PAID #1 (Konveksi Jaya + Add-on)
    {
      id: "seed-inv-0006",
      invoiceNo: `INV-${currentYear}-0006`,
      clientId: konveksiClient.id,
      projectId: konveksiProject.id,
      status: "PAID" as const,
      issueDate: addDays(now, -16),
      dueDate: addDays(now, -4),
      paidAt: addDays(now, -6),
      subtotalAmount: 950000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 950000,
      totalCostAmount: 237000,
      paymentFeeAmount: 2500,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Server VPS Bulanan (Sistem ERP Konveksi)",
          unitPrice: 100000,
          costSnapshotAmount: 87000,
        },
        {
          itemType: "ADDON_FEATURE" as const,
          description: "Revisi Laporan Margin Order per Batch",
          unitPrice: 850000,
          costSnapshotAmount: 150000,
        },
      ],
    },
    // Bulan ini — PAID #2 (PT Nusantara Tekstil dengan PPN 11%)
    {
      id: "seed-inv-0007",
      invoiceNo: `INV-${currentYear}-0007`,
      clientId: tekstilClient.id,
      projectId: tekstilProject.id,
      status: "PAID" as const,
      issueDate: addDays(now, -12),
      dueDate: addDays(now, -2),
      paidAt: addDays(now, -3),
      subtotalAmount: 1650000,
      taxEnabled: true,
      taxRatePercent: 11,
      taxAmount: 181500,
      totalAmount: 1831500,
      totalCostAmount: 490000,
      paymentFeeAmount: 4000,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Server Staging & QA Bulanan (ERP Inventory & Payroll)",
          unitPrice: 200000,
          costSnapshotAmount: 90000,
        },
        {
          itemType: "ADDON_FEATURE" as const,
          description: "Integrasi Fingerprint Absensi ke Modul Payroll",
          unitPrice: 1450000,
          costSnapshotAmount: 400000,
        },
      ],
    },
    // Bulan ini — PAID #3 (Berkah Garment)
    {
      id: "seed-inv-0008",
      invoiceNo: `INV-${currentYear}-0008`,
      clientId: berkahClient.id,
      projectId: berkahProject.id,
      status: "PAID" as const,
      issueDate: addDays(now, -10),
      dueDate: addDays(now, -1),
      paidAt: addDays(now, -2),
      subtotalAmount: 450000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 450000,
      totalCostAmount: 337000,
      paymentFeeAmount: 0,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Server VPS Bulanan (ERP Produksi Berkah)",
          unitPrice: 150000,
          costSnapshotAmount: 87000,
        },
        {
          itemType: "DOMAIN_RECURRING" as const,
          description: "Registrasi Domain berkahgarment.id (Tahunan)",
          unitPrice: 300000,
          costSnapshotAmount: 250000,
        },
      ],
    },
    // OVERDUE #1 — Klinik Sentosa (SUSPENDED)
    {
      id: "seed-inv-0009",
      invoiceNo: `INV-${currentYear}-0009`,
      clientId: klinikClient.id,
      projectId: klinikProject.id,
      status: "UNPAID" as const,
      issueDate: addDays(now, -22),
      dueDate: addDays(now, -8),
      paidAt: null,
      subtotalAmount: 600000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 600000,
      totalCostAmount: 400000,
      paymentFeeAmount: 0,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Server SIMRS & Backup Harian (SIMRS Klinik Sentosa)",
          unitPrice: 250000,
          costSnapshotAmount: 150000,
        },
        {
          itemType: "DOMAIN_RECURRING" as const,
          description: "Perpanjangan Domain kliniksentosa.id",
          unitPrice: 350000,
          costSnapshotAmount: 250000,
        },
      ],
    },
    // OVERDUE #2 — CV Maju Logistik (GRACE_PERIOD)
    {
      id: "seed-inv-0010",
      invoiceNo: `INV-${currentYear}-0010`,
      clientId: logistikClient.id,
      projectId: logistikProject.id,
      status: "UNPAID" as const,
      issueDate: addDays(now, -17),
      dueDate: addDays(now, -3),
      paidAt: null,
      subtotalAmount: 450000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 450000,
      totalCostAmount: 265000,
      paymentFeeAmount: 0,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Managed VPS Dedicated 4GB (Sistem Armada & Gudang)",
          unitPrice: 350000,
          costSnapshotAmount: 220000,
        },
        {
          itemType: "CUSTOM" as const,
          description: "Automated Cloud Backup 250GB",
          unitPrice: 100000,
          costSnapshotAmount: 45000,
        },
      ],
    },
    // WAITING_VERIFICATION #1 — Toko Bangunan Makmur
    {
      id: "seed-inv-0011",
      invoiceNo: `INV-${currentYear}-0011`,
      clientId: makmurClient.id,
      projectId: makmurProject.id,
      status: "WAITING_VERIFICATION" as const,
      issueDate: addDays(now, -6),
      dueDate: addDays(now, 4),
      paidAt: null,
      subtotalAmount: 475000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 475000,
      totalCostAmount: 340000,
      paymentFeeAmount: 0,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Managed Server POS & Gudang (POS & Stok Gudang Makmur)",
          unitPrice: 175000,
          costSnapshotAmount: 90000,
        },
        {
          itemType: "DOMAIN_RECURRING" as const,
          description: "Perpanjangan Domain tbmakmur.com (Tahunan)",
          unitPrice: 300000,
          costSnapshotAmount: 250000,
        },
      ],
    },
    // WAITING_VERIFICATION #2 — Konveksi Jaya (Add-on)
    {
      id: "seed-inv-0012",
      invoiceNo: `INV-${currentYear}-0012`,
      clientId: konveksiClient.id,
      projectId: konveksiProject.id,
      status: "WAITING_VERIFICATION" as const,
      issueDate: addDays(now, -4),
      dueDate: addDays(now, 6),
      paidAt: null,
      subtotalAmount: 750000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 750000,
      totalCostAmount: 150000,
      paymentFeeAmount: 0,
      lines: [
        {
          itemType: "ADDON_FEATURE" as const,
          description: "Penambahan Cetak Barcode Roll Kain & Scan Stok Opname",
          unitPrice: 750000,
          costSnapshotAmount: 150000,
        },
      ],
    },
    // UNPAID (Jatuh tempo 3 hari lagi) — Konveksi Jaya (tampil di Portal Klien Konveksi untuk demo upload bukti!)
    {
      id: "seed-inv-0013",
      invoiceNo: `INV-${currentYear}-0013`,
      clientId: konveksiClient.id,
      projectId: konveksiProject.id,
      status: "UNPAID" as const,
      issueDate: addDays(now, -11),
      dueDate: addDays(now, 3),
      paidAt: null,
      subtotalAmount: 100000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 100000,
      totalCostAmount: 87000,
      paymentFeeAmount: 0,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Server VPS Bulanan (Sistem ERP Konveksi)",
          unitPrice: 100000,
          costSnapshotAmount: 87000,
        },
      ],
    },
    // DRAFT — Berkah Garment
    {
      id: "seed-inv-0014",
      invoiceNo: `INV-${currentYear}-0014`,
      clientId: berkahClient.id,
      projectId: berkahProject.id,
      status: "DRAFT" as const,
      issueDate: now,
      dueDate: addDays(now, 14),
      paidAt: null,
      subtotalAmount: 1200000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 1200000,
      totalCostAmount: 250000,
      paymentFeeAmount: 0,
      lines: [
        {
          itemType: "ADDON_FEATURE" as const,
          description: "Integrasi Nota Pengiriman Ekspedisi (Estimasi Draf)",
          unitPrice: 1200000,
          costSnapshotAmount: 250000,
        },
      ],
    },
    // VOID — CV Maju Logistik
    {
      id: "seed-inv-0015",
      invoiceNo: `INV-${currentYear}-0015`,
      clientId: logistikClient.id,
      projectId: logistikProject.id,
      status: "VOID" as const,
      issueDate: addDays(now, -20),
      dueDate: addDays(now, -6),
      paidAt: null,
      voidReason: "Duplikat input manual, digantikan oleh invoice INV-2026-0010.",
      subtotalAmount: 350000,
      taxEnabled: false,
      taxRatePercent: 0,
      taxAmount: 0,
      totalAmount: 350000,
      totalCostAmount: 220000,
      paymentFeeAmount: 0,
      lines: [
        {
          itemType: "VPS_RECURRING" as const,
          description: "Managed VPS Dedicated 4GB (Dibatalkan)",
          unitPrice: 350000,
          costSnapshotAmount: 220000,
        },
      ],
    },
  ];

  for (const inv of invoiceSeedDefs) {
    const existing = await prisma.invoice.findUnique({
      where: { id: inv.id },
      select: { id: true },
    });

    if (!existing) {
      await prisma.invoice.create({
        data: {
          id: inv.id,
          invoiceNo: inv.invoiceNo,
          clientId: inv.clientId,
          projectId: inv.projectId,
          status: inv.status,
          issueDate: inv.issueDate,
          dueDate: inv.dueDate,
          paidAt: inv.paidAt,
          verifiedById: inv.status === "PAID" ? adminUser.id : null,
          voidReason: "voidReason" in inv ? inv.voidReason : null,
          subtotalAmount: inv.subtotalAmount,
          taxEnabled: inv.taxEnabled,
          taxRatePercent: inv.taxRatePercent,
          taxAmount: inv.taxAmount,
          totalAmount: inv.totalAmount,
          totalCostAmount: inv.totalCostAmount,
          paymentFeeAmount: inv.paymentFeeAmount,
          lineItems: {
            create: inv.lines.map((line) => ({
              itemType: line.itemType,
              description: line.description,
              quantity: 1,
              unitPrice: line.unitPrice,
              lineTotal: line.unitPrice,
              costSnapshotAmount: line.costSnapshotAmount,
            })),
          },
        },
      });
    }
  }

  // Sinkronkan InvoiceSequence tahun berjalan ke minimal 15
  await prisma.invoiceSequence.upsert({
    where: { year: currentYear },
    create: { year: currentYear, lastNumber: 15 },
    update: { lastNumber: 15 },
  });

  // =========================================================================
  // 9. BUKTI TRANSFER PENDING (untuk 2 invoice WAITING_VERIFICATION)
  // =========================================================================
  const proof1Key = "proofs/seed-proof-tb-makmur.png";
  const proof2Key = "proofs/seed-proof-konveksi-addon.png";
  const proof1Size = await ensureDummyProofFile(proof1Key);
  const proof2Size = await ensureDummyProofFile(proof2Key);

  await prisma.paymentProof.upsert({
    where: { id: "seed-proof-0011" },
    create: {
      id: "seed-proof-0011",
      invoiceId: "seed-inv-0011",
      uploadedById: makmurUser.id,
      transferAmount: 475000,
      senderBank: "BCA",
      senderName: "Bambang Sutrisno",
      transferDate: addDays(now, -1),
      fileKey: proof1Key,
      fileName: "struk-transfer-bca-makmur.png",
      mimeType: "image/png",
      fileSizeBytes: proof1Size,
      notes: "Transfer via m-BCA untuk perpanjangan VPS + Domain.",
      status: "PENDING",
    },
    update: {},
  });

  await prisma.paymentProof.upsert({
    where: { id: "seed-proof-0012" },
    create: {
      id: "seed-proof-0012",
      invoiceId: "seed-inv-0012",
      uploadedById: konveksiUser.id,
      transferAmount: 750000,
      senderBank: "Mandiri",
      senderName: "Hendra Wijaya",
      transferDate: now,
      fileKey: proof2Key,
      fileName: "bukti-transfer-mandiri-konveksi.png",
      mimeType: "image/png",
      fileSizeBytes: proof2Size,
      notes: "Pelunasan fitur barcode roll kain.",
      status: "PENDING",
    },
    update: {},
  });

  // =========================================================================
  // 10. NOTIFICATION LOGS (EMAIL SENT/FAILED & WHATSAPP_LINK GENERATED)
  // =========================================================================
  const notifSeeds = [
    {
      id: "seed-notif-1",
      invoiceId: "seed-inv-0006",
      clientId: konveksiClient.id,
      channel: "EMAIL" as const,
      templateType: "PAYMENT_APPROVED" as const,
      recipient: konveksiClient.email,
      subject: `Pembayaran Diterima — Kuitansi INV-${currentYear}-0006`,
      status: "SENT" as const,
      errorMessage: null,
      sentAt: addDays(now, -6),
    },
    {
      id: "seed-notif-2",
      invoiceId: "seed-inv-0007",
      clientId: tekstilClient.id,
      channel: "EMAIL" as const,
      templateType: "PAYMENT_APPROVED" as const,
      recipient: tekstilClient.email,
      subject: `Pembayaran Diterima — Kuitansi INV-${currentYear}-0007`,
      status: "SENT" as const,
      errorMessage: null,
      sentAt: addDays(now, -3),
    },
    {
      id: "seed-notif-3",
      invoiceId: "seed-inv-0010",
      clientId: logistikClient.id,
      channel: "WHATSAPP_LINK" as const,
      templateType: "GRACE_PERIOD" as const,
      recipient: logistikClient.whatsapp,
      subject: `WA GRACE_PERIOD — INV-${currentYear}-0010`,
      status: "GENERATED" as const,
      errorMessage: null,
      sentAt: addDays(now, -2),
    },
    {
      id: "seed-notif-4",
      invoiceId: "seed-inv-0009",
      clientId: klinikClient.id,
      channel: "EMAIL" as const,
      templateType: "SUSPENDED" as const,
      recipient: klinikClient.email,
      subject: `Pemberitahuan Penangguhan Sementara — INV-${currentYear}-0009`,
      status: "FAILED" as const,
      errorMessage: "SMTP connection timed out (demo retry kirim ulang email).",
      sentAt: addDays(now, -2),
    },
    {
      id: "seed-notif-5",
      invoiceId: "seed-inv-0013",
      clientId: konveksiClient.id,
      channel: "EMAIL" as const,
      templateType: "REMINDER_H3" as const,
      recipient: konveksiClient.email,
      subject: `Prioritas: Tagihan INV-${currentYear}-0013 Jatuh Tempo 3 Hari Lagi`,
      status: "SENT" as const,
      errorMessage: null,
      sentAt: addDays(now, -1),
    },
    {
      id: "seed-notif-6",
      invoiceId: null,
      clientId: konveksiClient.id,
      channel: "EMAIL" as const,
      templateType: "INTERNAL_RENEWAL" as const,
      recipient: "billing@kelolahub.local",
      subject: "[Internal] 4 Aset Infrastruktur Perlu Diperpanjang ≤ 14 Hari",
      status: "SENT" as const,
      errorMessage: null,
      sentAt: now,
    },
  ];

  for (const n of notifSeeds) {
    await prisma.notificationLog.upsert({
      where: { id: n.id },
      create: n,
      update: {},
    });
  }

  // =========================================================================
  // 11. AUDIT LOGS REALISTIS
  // =========================================================================
  const auditSeeds = [
    {
      id: "seed-audit-1",
      actorUserId: adminUser.id,
      actorLabel: adminUser.email,
      action: "INVOICE_PAYMENT_CONFIRMED",
      entityType: "Invoice",
      entityId: "seed-inv-0006",
      beforeJson: { invoiceNo: `INV-${currentYear}-0006`, status: "WAITING_VERIFICATION" },
      afterJson: { invoiceNo: `INV-${currentYear}-0006`, status: "PAID", totalAmount: 950000 },
      reason: null,
      createdAt: addDays(now, -6),
    },
    {
      id: "seed-audit-2",
      actorUserId: adminUser.id,
      actorLabel: adminUser.email,
      action: "PROJECT_SERVICE_STATUS_CHANGED",
      entityType: "Project",
      entityId: klinikProject.id,
      beforeJson: { projectName: klinikProject.name, serviceStatus: "GRACE_PERIOD" },
      afterJson: { projectName: klinikProject.name, serviceStatus: "SUSPENDED" },
      reason: "Invoice INV-2026-0009 melewati batas masa tenggang 5 hari.",
      createdAt: addDays(now, -3),
    },
    {
      id: "seed-audit-3",
      actorUserId: adminUser.id,
      actorLabel: adminUser.email,
      action: "PROJECT_SERVICE_STATUS_CHANGED",
      entityType: "Project",
      entityId: logistikProject.id,
      beforeJson: { projectName: logistikProject.name, serviceStatus: "ACTIVE" },
      afterJson: { projectName: logistikProject.name, serviceStatus: "GRACE_PERIOD" },
      reason: "Tagihan INV-2026-0010 melewati jatuh tempo 3 hari, sedang dalam masa tenggang.",
      createdAt: addDays(now, -2),
    },
    {
      id: "seed-audit-4",
      actorUserId: null,
      actorLabel: "SYSTEM_CRON",
      action: "INVOICE_AUTO_GENERATED",
      entityType: "Invoice",
      entityId: "seed-inv-0013",
      beforeJson: undefined,
      afterJson: { invoiceNo: `INV-${currentYear}-0013`, clientName: "Konveksi Jaya", totalAmount: 100000 },
      reason: null,
      createdAt: addDays(now, -11),
    },
    {
      id: "seed-audit-5",
      actorUserId: logistikUser.id,
      actorLabel: logistikUser.email,
      action: "PAYMENT_PROOF_UPLOADED",
      entityType: "PaymentProof",
      entityId: "seed-proof-0011",
      beforeJson: undefined,
      afterJson: { invoiceNo: `INV-${currentYear}-0011`, transferAmount: 475000, senderBank: "BCA" },
      reason: null,
      createdAt: addDays(now, -1),
    },
    {
      id: "seed-audit-6",
      actorUserId: konveksiUser.id,
      actorLabel: konveksiUser.email,
      action: "PAYMENT_PROOF_UPLOADED",
      entityType: "PaymentProof",
      entityId: "seed-proof-0012",
      beforeJson: undefined,
      afterJson: { invoiceNo: `INV-${currentYear}-0012`, transferAmount: 750000, senderBank: "Mandiri" },
      reason: null,
      createdAt: now,
    },
  ];

  for (const a of auditSeeds) {
    await prisma.auditLog.upsert({
      where: { id: a.id },
      create: a,
      update: {},
    });
  }

  console.log("Seed data dummy KelolaHub berhasil dijalankan:");
  console.log(`- Admin  : ${adminEmail} / ${adminPassword}`);
  console.log(`- Klien 1: ${clientEmail} / ${clientPassword} (Konveksi Jaya — ACTIVE)`);
  console.log("- Klien 2: Berkah Garment (belum punya akun portal — untuk demo buat akun)");
  console.log("- Klien 3: finance@majulogistik.co.id / KlienLogistik123! (CV Maju Logistik — GRACE_PERIOD)");
  console.log("- Klien 4: it@nusantaratekstil.id / KlienTekstil123! (PT Nusantara Tekstil — ACTIVE)");
  console.log("- Klien 5: admin@kliniksentosa.id / KlienKlinik123! (Klinik Sehat Sentosa — SUSPENDED)");
  console.log("- Klien 6: owner@tbmakmur.com / KlienMakmur123! (Toko Bangunan Makmur — ACTIVE)");
  console.log("- Total  : 6 Klien, 6 Proyek, 9 Aset Infra, 10 Item Langganan, 15 Invoice (6 bln), 2 Bukti Pending, 6 Log Notifikasi, 6 Log Audit.");
}

main()
  .catch((error) => {
    console.error("Gagal menjalankan seed KelolaHub:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireClientApi } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import {
  savePrivateProofFile,
  validateUploadedProofFile,
} from "@/lib/storage";

const proofMetaSchema = z.object({
  transferAmount: z.coerce
    .number()
    .positive("Nominal transfer harus lebih dari 0."),
  senderBank: z
    .string()
    .trim()
    .min(2, "Nama bank pengirim wajib diisi.")
    .max(80),
  senderName: z
    .string()
    .trim()
    .min(2, "Nama pengirim rekening wajib diisi.")
    .max(120),
  transferDate: z
    .string()
    .trim()
    .min(1, "Tanggal transfer wajib diisi.")
    .transform((v) => new Date(v))
    .refine((d) => !Number.isNaN(d.getTime()), "Tanggal transfer tidak valid."),
  notes: z.string().trim().max(500).optional().default(""),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireClientApi();
  if (guard.errorResponse) {
    return guard.errorResponse;
  }

  const clientUser = guard.user;
  const { id: invoiceId } = await context.params;

  // Anti-IDOR: pastikan invoice milik clientId yang sedang login
  const invoice = await prisma.invoice.findFirst({
    where: {
      id: invoiceId,
      clientId: clientUser.clientId,
    },
    select: {
      id: true,
      invoiceNo: true,
      status: true,
      clientId: true,
    },
  });

  if (!invoice) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan." },
      { status: 404 },
    );
  }

  if (invoice.status !== "UNPAID") {
    return NextResponse.json(
      {
        error:
          "Bukti transfer hanya dapat diunggah untuk tagihan berstatus Belum Bayar.",
      },
      { status: 400 },
    );
  }

  const formData = await request.formData();
  const parsedMeta = proofMetaSchema.safeParse({
    transferAmount: formData.get("transferAmount"),
    senderBank: formData.get("senderBank"),
    senderName: formData.get("senderName"),
    transferDate: formData.get("transferDate"),
    notes: formData.get("notes") ?? "",
  });

  if (!parsedMeta.success) {
    return NextResponse.json(
      {
        error:
          parsedMeta.error.issues[0]?.message ??
          "Data bukti transfer tidak valid.",
      },
      { status: 400 },
    );
  }

  const uploadedEntry = formData.get("file");
  if (!(uploadedEntry instanceof File)) {
    return NextResponse.json(
      { error: "File bukti transfer wajib diunggah." },
      { status: 400 },
    );
  }

  const validatedFile = await validateUploadedProofFile(uploadedEntry);
  if (!validatedFile.ok) {
    return NextResponse.json({ error: validatedFile.error }, { status: 400 });
  }

  const { fileKey } = await savePrivateProofFile(validatedFile.data);
  const meta = parsedMeta.data;

  const createdProof = await prisma.$transaction(async (tx) => {
    // Kunci transisi status secara atomik agar unggah ganda bersamaan tidak membuat duplikat PENDING
    const locked = await tx.invoice.updateMany({
      where: {
        id: invoice.id,
        clientId: clientUser.clientId,
        status: "UNPAID",
      },
      data: { status: "WAITING_VERIFICATION" },
    });

    if (locked.count !== 1) {
      return null;
    }

    const proof = await tx.paymentProof.create({
      data: {
        invoiceId: invoice.id,
        uploadedById: clientUser.id,
        transferAmount: Math.round(meta.transferAmount),
        senderBank: meta.senderBank,
        senderName: meta.senderName,
        transferDate: meta.transferDate,
        fileKey,
        fileName: validatedFile.data.originalName,
        mimeType: validatedFile.data.mimeType,
        fileSizeBytes: validatedFile.data.sizeBytes,
        notes: meta.notes || null,
        status: "PENDING",
      },
      select: { id: true },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: clientUser.id,
        actorLabel: clientUser.email,
        action: "PAYMENT_PROOF_UPLOADED",
        entityType: "PaymentProof",
        entityId: proof.id,
        afterJson: {
          invoiceNo: invoice.invoiceNo,
          transferAmount: Math.round(meta.transferAmount),
          senderBank: meta.senderBank,
          senderName: meta.senderName,
          mimeType: validatedFile.data.mimeType,
          fileSizeBytes: validatedFile.data.sizeBytes,
        },
      },
    });

    return proof;
  });

  if (!createdProof) {
    return NextResponse.json(
      {
        error:
          "Bukti transfer untuk tagihan ini sudah diunggah atau status tagihan telah berubah.",
      },
      { status: 409 },
    );
  }

  revalidatePath("/portal");
  revalidatePath("/portal/tagihan");
  revalidatePath(`/portal/tagihan/${invoice.id}`);
  revalidatePath("/admin/tagihan");
  revalidatePath(`/admin/tagihan/${invoice.id}`);
  revalidatePath("/admin/audit");

  return NextResponse.json({
    ok: true,
    proofId: createdProof.id,
  });
}

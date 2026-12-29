import { NextResponse, type NextRequest } from "next/server";
import { requireSessionApi } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { readPrivateProofFile } from "@/lib/storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ proofId: string }> },
) {
  const guard = await requireSessionApi();
  if (guard.errorResponse) {
    return guard.errorResponse;
  }

  const { proofId } = await context.params;
  const user = guard.user;

  const proof = await prisma.paymentProof.findUnique({
    where: { id: proofId },
    select: {
      id: true,
      fileKey: true,
      fileName: true,
      mimeType: true,
      invoice: {
        select: {
          clientId: true,
        },
      },
    },
  });

  if (!proof) {
    return NextResponse.json(
      { error: "Bukti transfer tidak ditemukan." },
      { status: 404 },
    );
  }

  // Anti-IDOR ketat: hanya ADMIN atau CLIENT pemilik invoice yang boleh mengakses
  if (user.role !== "ADMIN" && proof.invoice.clientId !== user.clientId) {
    return NextResponse.json(
      { error: "Anda tidak memiliki akses ke dokumen ini." },
      { status: 403 },
    );
  }

  try {
    const fileBuffer = await readPrivateProofFile(proof.fileKey);
    const safeFilename = proof.fileName.replace(/[^\w.\- ]/g, "_");

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": proof.mimeType,
        "Content-Disposition": `inline; filename="${safeFilename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "File bukti transfer tidak dapat dibaca dari penyimpanan." },
      { status: 404 },
    );
  }
}

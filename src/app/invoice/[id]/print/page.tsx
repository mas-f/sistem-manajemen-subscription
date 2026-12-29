import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PrintButton } from "@/components/shared/print-button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSession } from "@/lib/auth-guard";
import { formatDateId, formatRupiah } from "@/lib/format";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Cetak Invoice / Kuitansi",
};

async function PrintableInvoiceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireSession();

  // Select eksplisit HANYA kolom aman untuk klien — DILARANG mengambil costSnapshotAmount / totalCostAmount / paymentFeeAmount
  const [invoice, settings] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id },
      select: {
        id: true,
        invoiceNo: true,
        clientId: true,
        status: true,
        issueDate: true,
        dueDate: true,
        paidAt: true,
        subtotalAmount: true,
        taxEnabled: true,
        taxRatePercent: true,
        taxAmount: true,
        totalAmount: true,
        notes: true,
        client: {
          select: {
            name: true,
            picName: true,
            email: true,
            whatsapp: true,
            address: true,
          },
        },
        project: {
          select: { name: true },
        },
        lineItems: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            description: true,
            quantity: true,
            unitPrice: true,
            lineTotal: true,
            periodStart: true,
            periodEnd: true,
          },
        },
      },
    }),
    prisma.appSettings.findUnique({
      where: { id: "default" },
      select: {
        businessName: true,
        businessAddress: true,
        businessEmail: true,
        businessWhatsapp: true,
        bankName: true,
        bankAccountNumber: true,
        bankAccountHolder: true,
      },
    }),
  ]);

  if (!invoice) {
    notFound();
  }

  // Validasi kepemilikan ketat: CLIENT hanya boleh mencetak invoice miliknya sendiri
  if (user.role === "CLIENT" && invoice.clientId !== user.clientId) {
    notFound();
  }

  const isPaid = invoice.status === "PAID";
  const subtotal = decimalToNumber(invoice.subtotalAmount);
  const taxRate = decimalToNumber(invoice.taxRatePercent);
  const taxAmount = decimalToNumber(invoice.taxAmount);
  const totalAmount = decimalToNumber(invoice.totalAmount);

  const backHref =
    user.role === "ADMIN" ? `/admin/tagihan/${invoice.id}` : "/portal";

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4 print:bg-white print:p-0">
      {/* Toolbar non-cetak */}
      <div className="mx-auto mb-4 flex max-w-[794px] items-center justify-between print:hidden">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="size-3.5" />
          <span>Kembali</span>
        </Link>
        <PrintButton />
      </div>

      {/* Lembar A4 */}
      <article className="mx-auto max-w-[794px] rounded-lg border border-slate-200 bg-white p-8 text-slate-900 print:max-w-none print:rounded-none print:border-0 print:p-0">
        {/* Header Dokumen */}
        <header className="flex flex-col justify-between gap-6 border-b border-slate-200 pb-6 sm:flex-row">
          <div>
            <p className="text-lg font-semibold tracking-tight text-slate-900">
              {settings?.businessName || "KelolaHub Studio"}
            </p>
            {settings?.businessAddress && (
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-600">
                {settings.businessAddress}
              </p>
            )}
            <div className="mt-2 space-y-0.5 text-xs text-slate-500">
              {settings?.businessEmail && <p>{settings.businessEmail}</p>}
              {settings?.businessWhatsapp && (
                <p className="font-mono tabular-nums">
                  WA: {settings.businessWhatsapp}
                </p>
              )}
            </div>
          </div>

          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
              {isPaid ? "KUITANSI PEMBAYARAN" : "INVOICE TAGIHAN"}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
              {invoice.invoiceNo}
            </p>
            <div className="mt-2 space-y-0.5 text-xs text-slate-600">
              <p>
                Tanggal Terbit:{" "}
                <span className="font-mono tabular-nums text-slate-900">
                  {formatDateId(invoice.issueDate)}
                </span>
              </p>
              <p>
                Jatuh Tempo:{" "}
                <span className="font-mono tabular-nums text-slate-900">
                  {formatDateId(invoice.dueDate)}
                </span>
              </p>
            </div>

            {isPaid && (
              <div className="mt-3 inline-flex flex-col items-end rounded-md border-2 border-slate-900 px-3 py-1">
                <span className="font-mono text-xs font-semibold tracking-widest text-slate-900">
                  LUNAS
                </span>
                {invoice.paidAt && (
                  <span className="font-mono text-[10px] tabular-nums text-slate-600">
                    {formatDateId(invoice.paidAt)}
                  </span>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Ditagihkan Kepada */}
        <section className="grid grid-cols-1 gap-4 py-6 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Ditagihkan Kepada
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {invoice.client.name}
            </p>
            <p className="text-xs text-slate-600">
              u.p. {invoice.client.picName}
            </p>
            {invoice.client.address && (
              <p className="mt-1 text-xs text-slate-600">
                {invoice.client.address}
              </p>
            )}
            <p className="mt-1 text-xs text-slate-500">{invoice.client.email}</p>
          </div>

          {invoice.project && (
            <div className="sm:text-right">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Proyek / Layanan
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {invoice.project.name}
              </p>
            </div>
          )}
        </section>

        {/* Tabel Item */}
        <section className="border-t border-b border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-3 font-medium">Deskripsi</th>
                <th className="py-2.5 px-3 text-right font-medium">Qty</th>
                <th className="py-2.5 px-3 text-right font-medium">
                  Harga Satuan
                </th>
                <th className="py-2.5 px-3 text-right font-medium">Jumlah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.lineItems.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 px-3">
                    <p className="font-medium text-slate-900">
                      {item.description}
                    </p>
                    {item.periodStart && item.periodEnd && (
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                        Periode: {formatDateId(item.periodStart)} –{" "}
                        {formatDateId(item.periodEnd)}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                    {item.quantity}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                    {formatRupiah(decimalToNumber(item.unitPrice))}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-medium tabular-nums text-slate-900">
                    {formatRupiah(decimalToNumber(item.lineTotal))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Ringkasan Total */}
        <section className="mt-6 flex justify-end">
          <div className="w-full max-w-xs space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums text-slate-900">
                {formatRupiah(subtotal)}
              </span>
            </div>

            {invoice.taxEnabled && (
              <div className="flex items-center justify-between text-slate-600">
                <span>PPN ({taxRate}%)</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatRupiah(taxAmount)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-900 pt-2.5 text-sm font-semibold text-slate-900">
              <span>Total Tagihan</span>
              <span className="font-mono tabular-nums">
                {formatRupiah(totalAmount)}
              </span>
            </div>
          </div>
        </section>

        {/* Instruksi Pembayaran (hanya jika belum lunas) */}
        {!isPaid && settings?.bankName && (
          <section className="mt-8 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs">
            <p className="font-semibold text-slate-900">
              Instruksi Pembayaran Transfer Bank
            </p>
            <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-3">
              <div>
                <span className="text-slate-500">Bank: </span>
                <span className="font-medium text-slate-900">
                  {settings.bankName}
                </span>
              </div>
              <div>
                <span className="text-slate-500">No. Rekening: </span>
                <span className="font-mono font-medium tabular-nums text-slate-900">
                  {settings.bankAccountNumber}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Atas Nama: </span>
                <span className="font-medium text-slate-900">
                  {settings.bankAccountHolder}
                </span>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Cantumkan nomor invoice{" "}
              <span className="font-mono text-slate-700">
                {invoice.invoiceNo}
              </span>{" "}
              pada berita transfer lalu unggah bukti transfer melalui Portal
              Klien.
            </p>
          </section>
        )}

        {invoice.notes && (
          <section className="mt-6 text-xs text-slate-600">
            <p className="font-medium text-slate-700">Catatan:</p>
            <p className="mt-0.5 leading-relaxed">{invoice.notes}</p>
          </section>
        )}

        <footer className="mt-10 border-t border-slate-200 pt-4 text-center text-[11px] text-slate-400">
          Dokumen ini diterbitkan secara elektronik oleh{" "}
          {settings?.businessName || "KelolaHub Studio"} dan sah tanpa tanda
          tangan basah.
        </footer>
      </article>
    </div>
  );
}

export default function PrintableInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[794px] p-8">
          <Skeleton className="h-[600px] w-full rounded-lg bg-slate-200" />
        </div>
      }
    >
      <PrintableInvoiceContent params={params} />
    </Suspense>
  );
}

import { StatusBadge, type StatusTone } from "@/components/shared/status-badge";
import {
  INVOICE_STATUS_LABELS,
  type DisplayInvoiceStatus,
} from "@/lib/invoice-calc";

function getInvoiceTone(status: DisplayInvoiceStatus): StatusTone {
  switch (status) {
    case "PAID":
      return "positive";
    case "WAITING_VERIFICATION":
      return "warning";
    case "OVERDUE":
      return "critical";
    case "UNPAID":
    case "DRAFT":
    case "VOID":
      return "neutral";
  }
}

export function InvoiceStatusBadge({
  status,
  withDot = true,
}: {
  status: DisplayInvoiceStatus;
  withDot?: boolean;
}) {
  return (
    <StatusBadge
      tone={getInvoiceTone(status)}
      label={INVOICE_STATUS_LABELS[status]}
      withDot={withDot}
    />
  );
}

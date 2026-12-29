"use client";

import { useTransition } from "react";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { generateWhatsappInvoiceLinkAction } from "@/actions/notification";
import { Button } from "@/components/ui/button";
import type { WhatsappInvoiceTemplateType } from "@/lib/whatsapp";

interface WhatsappActionButtonProps {
  invoiceId: string;
  templateType: WhatsappInvoiceTemplateType;
  label?: string;
  size?: "xs" | "sm" | "default";
}

export function WhatsappActionButton({
  invoiceId,
  templateType,
  label = "Kirim via WA",
  size = "sm",
}: WhatsappActionButtonProps) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const res = await generateWhatsappInvoiceLinkAction({
        invoiceId,
        templateType,
      });

      if (!res.success) {
        toast.error(res.error);
        return;
      }

      window.open(res.url, "_blank", "noopener,noreferrer");
      toast.success("Tautan WhatsApp dibuka dan dicatat di Log Notifikasi.");
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      disabled={isPending}
      onClick={handleClick}
      className="border-slate-200 bg-white text-[#0F766E] hover:bg-slate-50 hover:text-[#0F766E]"
    >
      <MessageCircle className="size-3.5 text-[#0F766E]" />
      <span>{isPending ? "Menyiapkan..." : label}</span>
    </Button>
  );
}

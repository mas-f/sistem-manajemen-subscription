"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface CopyValueButtonProps {
  value: string;
  label?: string;
  toastMessage?: string;
}

export function CopyValueButton({
  value,
  label = "Salin",
  toastMessage = "Disalin ke clipboard.",
}: CopyValueButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    toast.success(toastMessage);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      onClick={handleCopy}
      className="text-primary hover:text-primary-hover"
    >
      {copied ? (
        <>
          <Check className="size-3 text-[#065F46]" />
          <span>Tersalin</span>
        </>
      ) : (
        <>
          <Copy className="size-3" />
          <span>{label}</span>
        </>
      )}
    </Button>
  );
}

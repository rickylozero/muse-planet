"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyAddressButton({
  address,
  label = "一鍵複製地址",
}: {
  address: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(address);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = address;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      className="school-action-btn school-action-btn--secondary"
      data-copied={copied}
      onClick={handleCopy}
      aria-live="polite"
    >
      {copied ? (
        <>
          <Check size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>已複製地址</span>
        </>
      ) : (
        <>
          <Copy size={16} strokeWidth={1.9} aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

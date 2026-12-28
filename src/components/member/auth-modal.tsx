"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { AuthForm } from "@/components/member/auth-form";

type AuthModalProps = {
  open: boolean;
  nextPath?: string;
  reasonHint?: string | null;
  onClose: () => void;
};

export function AuthModal({
  open,
  nextPath = "/member",
  reasonHint = null,
  onClose,
}: AuthModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="登入沐智星球會員"
      onClick={onClose}
    >
      <div
        className="auth-modal-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="auth-modal-close"
          onClick={onClose}
          aria-label="關閉登入視窗"
        >
          <X size={18} strokeWidth={2} aria-hidden="true" />
        </button>

        <AuthForm
          nextPath={nextPath}
          reasonHint={reasonHint}
          compact
          onSuccess={onClose}
        />
      </div>
    </div>
  );
}

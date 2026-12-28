"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Sparkles,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (password.length < 6) {
      setErrorMessage("新密碼長度最少需要 6 位字元。");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("兩次輸入的新密碼不一致，請重新確認。");
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage("系統暫時無法連線，請稍後再試。");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        const lower = error.message.toLowerCase();
        if (lower.includes("auth session missing") || lower.includes("session")) {
          setErrorMessage(
            "重設密碼連結已失效或未經過電郵連結進入，請返回登入頁重新發送重設密碼電郵。",
          );
        } else if (lower.includes("same password")) {
          setErrorMessage("新密碼不可與舊密碼相同，請輸入另一組密碼。");
        } else {
          setErrorMessage(error.message || "更新密碼失敗，請稍後再試。");
        }
        return;
      }

      setDone(true);
      window.setTimeout(() => {
        router.push("/member");
        router.refresh();
      }, 1500);
    } catch {
      setErrorMessage("更新密碼時發生錯誤，請稍後再試。");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-form">
      <div className="auth-form-head">
        <span className="auth-form-eyebrow">
          <Sparkles size={13} strokeWidth={2.1} aria-hidden="true" />
          <span>RESET PASSWORD</span>
        </span>
        <h1 className="auth-form-title">設定新密碼</h1>
        <p className="auth-form-subtitle">
          請為您的沐智星球 Muse Planet 會員帳號輸入一組最少 6 位字元的新密碼。
        </p>
      </div>

      {errorMessage ? (
        <div className="auth-alert auth-alert--error" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {done ? (
        <div className="auth-alert auth-alert--success" role="status">
          <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />
          <div>
            <strong>密碼已成功更新！</strong>
            <p>
              正在自動前往{" "}
              <Link href="/member" className="legal-inline-link">
                會員中心
              </Link>
              …
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="auth-password-form" noValidate>
          <div className="auth-field">
            <label htmlFor="reset-new-password" className="auth-field-label">
              新密碼（最少 6 位字元）
            </label>
            <div className="auth-input-wrap">
              <Lock
                size={15}
                strokeWidth={2}
                className="auth-input-icon"
                aria-hidden="true"
              />
              <input
                id="reset-new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="請輸入最少 6 位新密碼"
                className="auth-email-input auth-password-input"
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "隱藏密碼" : "顯示密碼"}
              >
                {showPassword ? (
                  <EyeOff size={15} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Eye size={15} strokeWidth={2} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="auth-field">
            <label
              htmlFor="reset-confirm-password"
              className="auth-field-label"
            >
              確認新密碼
            </label>
            <div className="auth-input-wrap">
              <KeyRound
                size={15}
                strokeWidth={2}
                className="auth-input-icon"
                aria-hidden="true"
              />
              <input
                id="reset-confirm-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="請再次輸入新密碼"
                className="auth-email-input"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="auth-submit-btn"
          >
            {submitting ? "更新密碼中…" : "確認更新密碼"}
          </button>

          <Link href="/login" className="auth-back-mode-btn">
            返回會員登入頁
          </Link>
        </form>
      )}
    </div>
  );
}

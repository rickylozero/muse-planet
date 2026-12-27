"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthFormProps = {
  nextPath?: string;
  initialError?: string | null;
  reasonHint?: string | null;
  compact?: boolean;
};

function GoogleMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="auth-google-icon"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3a7.21 7.21 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1C6.23 6.86 8.88 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function AuthForm({
  nextPath = "/member",
  initialError = null,
  reasonHint = null,
  compact = false,
}: AuthFormProps) {
  const [googleLoading, setGoogleLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);

  const safeNext =
    nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/member";

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setGoogleLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setErrorMessage("會員登入服務暫時未啟用，請稍後再試。");
        setGoogleLoading(false);
        return;
      }

      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
        },
      });

      if (error) {
        setErrorMessage(error.message || "Google 登入失敗，請稍後再試。");
        setGoogleLoading(false);
      }
    } catch {
      setErrorMessage("連線至登入服務時發生錯誤，請檢查網絡後重試。");
      setGoogleLoading(false);
    }
  };

  const handleMagicLinkSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMessage("請輸入有效的電郵地址。");
      return;
    }

    setEmailLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setErrorMessage("會員登入服務暫時未啟用，請稍後再試。");
        setEmailLoading(false);
        return;
      }

      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
      const { error } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          emailRedirectTo,
        },
      });

      if (error) {
        setErrorMessage(error.message || "未能發送登入連結，請稍後再試。");
      } else {
        setSentEmail(trimmedEmail);
      }
    } catch {
      setErrorMessage("發送電郵時發生錯誤，請稍後再試。");
    } finally {
      setEmailLoading(false);
    }
  };

  return (
    <div className={compact ? "auth-form auth-form--compact" : "auth-form"}>
      <div className="auth-form-head">
        <span className="auth-form-eyebrow">
          <Sparkles size={13} strokeWidth={2.1} aria-hidden="true" />
          <span>MUSE PLANET MEMBER</span>
        </span>
        <h2 className="auth-form-title">登入沐智星球會員</h2>
        <p className="auth-form-subtitle">
          {reasonHint ||
            "一鍵收藏心儀學校、記下升學備忘錄，並自動整理專屬開放日及面試日程。"}
        </p>
      </div>

      {errorMessage ? (
        <div className="auth-alert auth-alert--error" role="alert">
          {errorMessage}
        </div>
      ) : null}

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={googleLoading || emailLoading}
        className="auth-google-btn"
      >
        <GoogleMark />
        <span>
          {googleLoading ? "正在前往 Google 驗證…" : "使用 Google 帳號一鍵登入"}
        </span>
      </button>

      <div className="auth-divider" aria-hidden="true">
        <span>或使用電郵免密碼登入</span>
      </div>

      {sentEmail ? (
        <div className="auth-alert auth-alert--success" role="status">
          <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />
          <div>
            <strong>已發送免密碼登入連結！</strong>
            <p>
              請前往 <strong>{sentEmail}</strong> 查閱電郵並點擊登入按鈕，即可自動返回沐智星球。
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleMagicLinkSubmit} className="auth-magic-form">
          <label htmlFor="member-magic-email" className="auth-field-label">
            Email 免密碼登入連結（Magic Link）
          </label>
          <div className="auth-magic-row">
            <div className="auth-input-wrap">
              <Mail
                size={15}
                strokeWidth={2}
                className="auth-input-icon"
                aria-hidden="true"
              />
              <input
                id="member-magic-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="auth-email-input"
              />
            </div>
            <button
              type="submit"
              disabled={emailLoading || googleLoading}
              className="auth-magic-btn"
            >
              {emailLoading ? "發送中…" : "發送登入連結"}
            </button>
          </div>
        </form>
      )}

      <p className="auth-legal-note">
        <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
        <span>
          登入即表示閣下同意本平台之{" "}
          <Link href="/terms" className="legal-inline-link">
            使用條款
          </Link>{" "}
          及{" "}
          <Link href="/privacy" className="legal-inline-link">
            私隱政策
          </Link>
          。我們僅收集姓名、電郵及頭像作會員服務之用。
        </span>
      </p>
    </div>
  );
}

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
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthMode = "signin" | "signup" | "forgot";

type AuthFormProps = {
  nextPath?: string;
  initialError?: string | null;
  reasonHint?: string | null;
  compact?: boolean;
  onSuccess?: () => void;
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

function translateAuthError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (
    lower.includes("invalid login credentials") ||
    lower.includes("invalid_credentials")
  ) {
    return "電郵地址或密碼錯誤，請檢查後重試。";
  }
  if (lower.includes("email not confirmed")) {
    return "此電郵尚未完成驗證，請先查閱電郵信箱並點擊驗證連結。";
  }
  if (
    lower.includes("user already registered") ||
    lower.includes("already been registered")
  ) {
    return "此電郵地址已被註冊，請直接切換至「會員登入」或使用「忘記密碼」。";
  }
  if (lower.includes("password should be at least")) {
    return "密碼長度最少需要 6 位字元。";
  }
  if (
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("over_email_send_rate_limit")
  ) {
    return "操作過於頻繁，請稍候片刻再試。";
  }
  if (
    lower.includes("unable to validate email") ||
    lower.includes("invalid email")
  ) {
    return "請輸入有效的電郵地址。";
  }
  if (lower.includes("weak password")) {
    return "密碼強度不足，請使用至少 6 位英文字母與數字組合。";
  }
  return rawMessage || "登入或驗證過程發生錯誤，請稍後再試。";
}

export function AuthForm({
  nextPath = "/member",
  initialError = null,
  reasonHint = null,
  compact = false,
  onSuccess,
}: AuthFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const safeNext =
    nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/member";

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmPassword("");
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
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
        setErrorMessage(translateAuthError(error.message));
        setGoogleLoading(false);
      }
    } catch {
      setErrorMessage("連線至登入服務時發生錯誤，請檢查網絡後重試。");
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage("請輸入有效的電郵地址。");
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage("會員登入服務暫時未啟用，請稍後再試。");
      return;
    }

    if (mode === "forgot") {
      setSubmitting(true);
      try {
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`;
        const { error } = await supabase.auth.resetPasswordForEmail(
          trimmedEmail,
          { redirectTo },
        );
        if (error) {
          setErrorMessage(translateAuthError(error.message));
        } else {
          setSuccessMessage(
            `已發送重設密碼電郵至 ${trimmedEmail}，請查閱信箱並點擊連結設定新密碼。`,
          );
        }
      } catch {
        setErrorMessage("發送重設密碼電郵時發生錯誤，請稍後再試。");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMessage("密碼長度最少需要 6 位字元。");
      return;
    }

    if (mode === "signup" && password !== confirmPassword) {
      setErrorMessage("兩次輸入的密碼不一致，請重新確認。");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setErrorMessage(translateAuthError(error.message));
          return;
        }
        onSuccess?.();
        router.push(safeNext);
        router.refresh();
        return;
      }

      // Sign up new account
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo,
        },
      });

      if (error) {
        setErrorMessage(translateAuthError(error.message));
        return;
      }

      // Supabase returns empty identities array if email is already registered
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setErrorMessage(
          "此電郵地址已被註冊，請直接切換至「會員登入」或使用「忘記密碼」。",
        );
        return;
      }

      if (data.session) {
        onSuccess?.();
        router.push(safeNext);
        router.refresh();
      } else {
        setSuccessMessage(
          `註冊成功！我們已發送驗證電郵至 ${trimmedEmail}，請點擊信中連結以啟用帳號。`,
        );
      }
    } catch {
      setErrorMessage("處理請求時發生錯誤，請稍後再試。");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={compact ? "auth-form auth-form--compact" : "auth-form"}>
      <div className="auth-form-head">
        <span className="auth-form-eyebrow">
          <Sparkles size={13} strokeWidth={2.1} aria-hidden="true" />
          <span>MUSE PLANET MEMBER</span>
        </span>
        <h2 className="auth-form-title">
          {mode === "signup"
            ? "註冊沐智星球會員"
            : mode === "forgot"
              ? "重設會員密碼"
              : "登入沐智星球會員"}
        </h2>
        <p className="auth-form-subtitle">
          {reasonHint ||
            "一鍵收藏心儀學校、記下升學備忘錄，並使用專屬開放日日程與英文默書溫習室。"}
        </p>
      </div>

      {errorMessage ? (
        <div className="auth-alert auth-alert--error" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {successMessage ? (
        <div className="auth-alert auth-alert--success" role="status">
          <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />
          <div>
            <p style={{ margin: 0 }}>{successMessage}</p>
          </div>
        </div>
      ) : null}

      {mode !== "forgot" ? (
        <>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || submitting}
            className="auth-google-btn"
          >
            <GoogleMark />
            <span>
              {googleLoading
                ? "正在前往 Google 驗證…"
                : "使用 Google 帳號一鍵登入"}
            </span>
          </button>

          <div className="auth-divider" aria-hidden="true">
            <span>或使用電郵及密碼</span>
          </div>

          <div className="auth-mode-tabs" role="tablist" aria-label="登入或註冊">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              className={
                mode === "signin" ? "auth-mode-tab is-active" : "auth-mode-tab"
              }
              onClick={() => switchMode("signin")}
            >
              會員登入
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              className={
                mode === "signup" ? "auth-mode-tab is-active" : "auth-mode-tab"
              }
              onClick={() => switchMode("signup")}
            >
              註冊新帳號
            </button>
          </div>
        </>
      ) : null}

      <form onSubmit={handleSubmit} className="auth-password-form" noValidate>
        <div className="auth-field">
          <label htmlFor="member-auth-email" className="auth-field-label">
            電郵地址
          </label>
          <div className="auth-input-wrap">
            <Mail
              size={15}
              strokeWidth={2}
              className="auth-input-icon"
              aria-hidden="true"
            />
            <input
              id="member-auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="auth-email-input"
            />
          </div>
        </div>

        {mode !== "forgot" ? (
          <div className="auth-field">
            <div className="auth-field-label-row">
              <label htmlFor="member-auth-password" className="auth-field-label">
                密碼（最少 6 位字元）
              </label>
              {mode === "signin" ? (
                <button
                  type="button"
                  className="auth-text-link"
                  onClick={() => switchMode("forgot")}
                >
                  忘記密碼？
                </button>
              ) : null}
            </div>
            <div className="auth-input-wrap">
              <Lock
                size={15}
                strokeWidth={2}
                className="auth-input-icon"
                aria-hidden="true"
              />
              <input
                id="member-auth-password"
                type={showPassword ? "text" : "password"}
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="請輸入最少 6 位密碼"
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
        ) : null}

        {mode === "signup" ? (
          <div className="auth-field">
            <label
              htmlFor="member-auth-confirm-password"
              className="auth-field-label"
            >
              確認密碼
            </label>
            <div className="auth-input-wrap">
              <KeyRound
                size={15}
                strokeWidth={2}
                className="auth-input-icon"
                aria-hidden="true"
              />
              <input
                id="member-auth-confirm-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="請再次輸入密碼"
                className="auth-email-input"
              />
            </div>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting || googleLoading}
          className="auth-submit-btn"
        >
          {submitting
            ? "處理中…"
            : mode === "signup"
              ? "建立會員帳號"
              : mode === "forgot"
                ? "發送重設密碼電郵"
                : "電郵密碼登入"}
        </button>

        {mode === "forgot" ? (
          <button
            type="button"
            className="auth-back-mode-btn"
            onClick={() => switchMode("signin")}
          >
            返回會員登入
          </button>
        ) : null}
      </form>

      <p className="auth-legal-note">
        <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
        <span>
          登入或註冊即表示閣下同意本平台之{" "}
          <Link href="/terms" className="legal-inline-link">
            使用條款
          </Link>{" "}
          及{" "}
          <Link href="/privacy" className="legal-inline-link">
            私隱政策
          </Link>
          。如需協助請電郵至{" "}
          <a
            href="mailto:museplanet.info@gmail.com"
            className="legal-inline-link"
          >
            museplanet.info@gmail.com
          </a>
          。
        </span>
      </p>
    </div>
  );
}

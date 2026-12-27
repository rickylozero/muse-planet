import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  isAdminEmailAllowed,
  isApplicationOriginAllowed,
  signAdminSession,
} from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext) return "/member";
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/member";
  }
  return trimmed;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const flow = searchParams.get("flow");
  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const isAdminFlow = flow === "admin" || nextPath.startsWith("/admin");

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    const target = isAdminFlow
      ? "/admin/login?reason=oauth_unavailable"
      : "/login?error=auth_unavailable";
    return NextResponse.redirect(new URL(target, origin));
  }

  let authError: string | null = null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      authError = error.message;
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error) {
      authError = error.message;
    }
  } else {
    authError = "missing_auth_code";
  }

  if (authError) {
    const target = isAdminFlow
      ? `/admin/login?reason=${encodeURIComponent(authError)}`
      : `/login?error=${encodeURIComponent("登入連結已失效或已過期，請重新嘗試。")}&next=${encodeURIComponent(nextPath)}`;
    return NextResponse.redirect(new URL(target, origin));
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const target = isAdminFlow
      ? "/admin/login?reason=no_user"
      : `/login?error=${encodeURIComponent("未能驗證登入狀態，請重試。")}`;
    return NextResponse.redirect(new URL(target, origin));
  }

  // Keep compatibility with existing Admin GitHub OAuth flow
  if (isAdminFlow) {
    if (!user.email || !isAdminEmailAllowed(user.email)) {
      return NextResponse.redirect(
        new URL("/admin/login?reason=not_authorized", origin),
      );
    }

    const verifiedOrigin = isApplicationOriginAllowed(origin)
      ? origin
      : undefined;

    const adminToken = signAdminSession({
      openId: user.id,
      email: user.email,
      name:
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.user_name as string | undefined),
      ...(verifiedOrigin ? { origin: verifiedOrigin } : {}),
    });

    const response = NextResponse.redirect(new URL("/admin", origin));
    response.cookies.set(
      SESSION_COOKIE_NAME,
      adminToken,
      getSessionCookieOptions(verifiedOrigin ?? origin),
    );
    return response;
  }

  return NextResponse.redirect(new URL(nextPath, origin));
}

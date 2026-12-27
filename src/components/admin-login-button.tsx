"use client";

import { useState } from "react";
import { LogIn } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function AdminLoginButton() {
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    setIsLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        throw new Error("Supabase auth is not configured");
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/admin&flow=admin`,
        },
      });

      if (error) throw error;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("登入錯誤:", message);
      alert("登入失敗，請確認網路連線或稍後再試。");
      setIsLoading(false);
    }
  };

  return (
    <button
      onClick={handleLogin}
      disabled={isLoading}
      className="admin-login-btn w-full flex items-center justify-center gap-2 bg-[#9E6438] hover:bg-[#85512B] text-white py-3 px-4 rounded-xl font-medium transition-all duration-200"
    >
      <LogIn size={18} />
      {isLoading ? "正在連接認證..." : "使用 GitHub 帳戶登入 ↗"}
    </button>
  );
}

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { AuthModal } from "@/components/member/auth-modal";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type MemberProfileSummary = {
  displayName: string | null;
  avatarUrl: string | null;
};

type MemberContextValue = {
  user: User | null;
  profile: MemberProfileSummary | null;
  loading: boolean;
  savedSchoolIds: Set<string>;
  isSchoolSaved: (schoolId: string) => boolean;
  toggleSaveSchool: (schoolId: string) => Promise<void>;
  openAuthModal: (nextPath?: string, reasonHint?: string) => void;
  closeAuthModal: () => void;
  signOut: () => Promise<void>;
};

const MemberContext = createContext<MemberContextValue | null>(null);

function extractFallbackProfile(user: User): MemberProfileSummary {
  const meta = user.user_metadata ?? {};
  const displayName =
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    (user.email ? user.email.split("@")[0] : null);
  const avatarUrl =
    (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) ||
    (typeof meta.picture === "string" && meta.picture.trim()) ||
    null;

  return { displayName, avatarUrl };
}

export function MemberProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<MemberProfileSummary | null>(null);
  const [loading, setLoading] = useState(
    () => createSupabaseBrowserClient() !== null,
  );
  const [savedSchoolIds, setSavedSchoolIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [authModalState, setAuthModalState] = useState<{
    open: boolean;
    nextPath: string;
    reasonHint: string | null;
  }>({
    open: false,
    nextPath: "/member",
    reasonHint: null,
  });

  const hydrateMemberData = useCallback(async (activeUser: User) => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const fallback = extractFallbackProfile(activeUser);
    setProfile(fallback);

    const [profileRes, savedRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("display_name, avatar_url")
        .eq("id", activeUser.id)
        .maybeSingle(),
      supabase
        .from("user_saved_schools")
        .select("school_id")
        .eq("user_id", activeUser.id),
    ]);

    if (profileRes.data) {
      setProfile({
        displayName: profileRes.data.display_name || fallback.displayName,
        avatarUrl: profileRes.data.avatar_url || fallback.avatarUrl,
      });
    }

    if (savedRes.data) {
      setSavedSchoolIds(
        new Set(
          savedRes.data
            .map((row) => row.school_id)
            .filter((id): id is string => typeof id === "string" && id.length > 0),
        ),
      );
    }
  }, []);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      return;
    }

    let mounted = true;

    const init = async () => {
      try {
        const {
          data: { user: initialUser },
        } = await supabase.auth.getUser();
        if (!mounted) return;
        setUser(initialUser ?? null);
        if (initialUser) {
          await hydrateMemberData(initialUser);
        } else {
          setProfile(null);
          setSavedSchoolIds(new Set());
        }
      } catch {
        if (!mounted) return;
        setUser(null);
        setProfile(null);
        setSavedSchoolIds(new Set());
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        void hydrateMemberData(nextUser);
      } else {
        setProfile(null);
        setSavedSchoolIds(new Set());
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [hydrateMemberData]);

  const openAuthModal = useCallback(
    (nextPath?: string, reasonHint?: string) => {
      const currentPath =
        nextPath ||
        (typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : "/member");
      setAuthModalState({
        open: true,
        nextPath: currentPath,
        reasonHint: reasonHint ?? null,
      });
    },
    [],
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalState((prev) => ({ ...prev, open: false }));
  }, []);

  const isSchoolSaved = useCallback(
    (schoolId: string) => savedSchoolIds.has(schoolId),
    [savedSchoolIds],
  );

  const toggleSaveSchool = useCallback(
    async (schoolId: string) => {
      if (!schoolId) return;

      if (!user) {
        const currentPath =
          typeof window !== "undefined"
            ? `${window.location.pathname}${window.location.search}`
            : `/schools/${schoolId}`;
        openAuthModal(
          currentPath,
          "登入沐智星球會員後即可收藏心儀學校、寫下私人備忘錄及追蹤開放日日程。",
        );
        return;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;

      const wasSaved = savedSchoolIds.has(schoolId);

      // Optimistic UI update
      setSavedSchoolIds((prev) => {
        const next = new Set(prev);
        if (wasSaved) {
          next.delete(schoolId);
        } else {
          next.add(schoolId);
        }
        return next;
      });

      try {
        if (wasSaved) {
          const { error } = await supabase
            .from("user_saved_schools")
            .delete()
            .eq("user_id", user.id)
            .eq("school_id", schoolId);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("user_saved_schools").upsert(
            {
              user_id: user.id,
              school_id: schoolId,
            },
            { onConflict: "user_id,school_id" },
          );
          if (error) throw error;
        }
      } catch (err) {
        console.error("[member] toggleSaveSchool failed", err);
        // Rollback on failure
        setSavedSchoolIds((prev) => {
          const next = new Set(prev);
          if (wasSaved) {
            next.add(schoolId);
          } else {
            next.delete(schoolId);
          }
          return next;
        });
      }
    },
    [user, savedSchoolIds, openAuthModal],
  );

  const signOut = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setProfile(null);
    setSavedSchoolIds(new Set());
    router.refresh();
  }, [router]);

  const value = useMemo<MemberContextValue>(
    () => ({
      user,
      profile,
      loading,
      savedSchoolIds,
      isSchoolSaved,
      toggleSaveSchool,
      openAuthModal,
      closeAuthModal,
      signOut,
    }),
    [
      user,
      profile,
      loading,
      savedSchoolIds,
      isSchoolSaved,
      toggleSaveSchool,
      openAuthModal,
      closeAuthModal,
      signOut,
    ],
  );

  return (
    <MemberContext.Provider value={value}>
      {children}
      <AuthModal
        open={authModalState.open}
        nextPath={authModalState.nextPath}
        reasonHint={authModalState.reasonHint}
        onClose={closeAuthModal}
      />
    </MemberContext.Provider>
  );
}

export function useMember() {
  const ctx = useContext(MemberContext);
  if (!ctx) {
    throw new Error("useMember must be used within MemberProvider");
  }
  return ctx;
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  MemberDashboard,
  type ChildStageValue,
  type MemberProfileData,
  type SavedSchoolEntry,
} from "@/components/member/member-dashboard";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  getTodayHkIsoDate,
  type SchoolEventRecord,
  type SchoolEventType,
} from "@/lib/school-events";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "會員中心",
  description:
    "管理您的心儀學校收藏夾、私人升學筆記、專屬開放日及面試日程，以及子女階段與目標校網設定。",
  robots: { index: false, follow: false },
};

const VALID_EVENT_TYPES = new Set<SchoolEventType>([
  "open_day",
  "info_session",
  "admission_deadline",
  "interview",
  "other",
]);

function asRecord(val: unknown): Record<string, unknown> | null {
  return val !== null && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function cleanStr(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export default async function MemberPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect("/login?next=/member");
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login?next=/member");
  }

  const [profileRes, savedRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id,display_name,avatar_url,child_stage,target_district,target_school_net",
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("user_saved_schools")
      .select(
        "id,school_id,note,created_at,schools(school_id,name_zh,name_en,district,school_net,finance_type,category)",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const meta = user.user_metadata ?? {};
  const fallbackName =
    cleanStr(meta.full_name) ||
    cleanStr(meta.name) ||
    (user.email ? user.email.split("@")[0] : "沐智會員");
  const fallbackAvatar = cleanStr(meta.avatar_url) || cleanStr(meta.picture);

  const profileRow = asRecord(profileRes.data);
  const initialProfile: MemberProfileData = {
    id: user.id,
    email: user.email ?? null,
    displayName: cleanStr(profileRow?.display_name) ?? fallbackName,
    avatarUrl: cleanStr(profileRow?.avatar_url) ?? fallbackAvatar,
    childStage: (cleanStr(profileRow?.child_stage) as ChildStageValue | null) ?? null,
    targetDistrict: cleanStr(profileRow?.target_district),
    targetSchoolNet: cleanStr(profileRow?.target_school_net),
  };

  const savedSchools: SavedSchoolEntry[] = [];
  const schoolMetaById = new Map<
    string,
    { nameZh: string; nameEn: string | null; district: string | null; schoolNet: string | null; financeType: string | null }
  >();

  for (const raw of savedRes.data ?? []) {
    const row = asRecord(raw);
    if (!row) continue;
    const schoolId = cleanStr(row.school_id);
    if (!schoolId) continue;

    const schoolObj = asRecord(row.schools);
    const nameZh = cleanStr(schoolObj?.name_zh) ?? "未命名學校";
    const nameEn = cleanStr(schoolObj?.name_en);
    const district = cleanStr(schoolObj?.district);
    const schoolNet = cleanStr(schoolObj?.school_net);
    const financeType = cleanStr(schoolObj?.finance_type);

    savedSchools.push({
      id: cleanStr(row.id) ?? schoolId,
      schoolId,
      note: typeof row.note === "string" ? row.note : "",
      createdAt: cleanStr(row.created_at) ?? new Date().toISOString(),
      nameZh,
      nameEn,
      district,
      schoolNet,
      financeType,
      category: cleanStr(schoolObj?.category),
    });

    schoolMetaById.set(schoolId, {
      nameZh,
      nameEn,
      district,
      schoolNet,
      financeType,
    });
  }

  let upcomingEvents: SchoolEventRecord[] = [];
  const savedSchoolIds = savedSchools.map((s) => s.schoolId);

  if (savedSchoolIds.length > 0) {
    const today = getTodayHkIsoDate();
    const { data: eventsData } = await supabase
      .from("school_events")
      .select(
        "id,school_id,school_name_raw,title,event_type,event_date,event_time,registration_deadline,registration_url,source_url,summary",
      )
      .in("school_id", savedSchoolIds)
      .gte("event_date", today)
      .order("event_date", { ascending: true })
      .limit(40);

    upcomingEvents = (eventsData ?? [])
      .map((raw): SchoolEventRecord | null => {
        const row = asRecord(raw);
        if (!row) return null;
        const id = cleanStr(row.id);
        const title = cleanStr(row.title);
        const schoolNameRaw = cleanStr(row.school_name_raw);
        const schoolId = cleanStr(row.school_id);
        if (!id || !title || !schoolNameRaw) return null;

        const rawType = cleanStr(row.event_type) as SchoolEventType | null;
        const eventType: SchoolEventType =
          rawType && VALID_EVENT_TYPES.has(rawType) ? rawType : "other";
        const sMeta = schoolId ? schoolMetaById.get(schoolId) : undefined;

        return {
          id,
          schoolId,
          schoolNameRaw,
          title,
          eventType,
          eventDate: cleanStr(row.event_date),
          eventTime: cleanStr(row.event_time),
          registrationDeadline: cleanStr(row.registration_deadline),
          registrationUrl: cleanStr(row.registration_url),
          sourceUrl: cleanStr(row.source_url),
          summary: cleanStr(row.summary),
          schoolNameZh: sMeta?.nameZh ?? schoolNameRaw,
          schoolNameEn: sMeta?.nameEn ?? null,
          district: sMeta?.district ?? null,
          schoolNet: sMeta?.schoolNet ?? null,
          stageKey: null,
          stageLabel: null,
          financeType: sMeta?.financeType ?? null,
          addressZh: null,
        };
      })
      .filter((item): item is SchoolEventRecord => item !== null);
  }

  return (
    <div className="site-frame">
      <SiteHeader />
      <main className="member-main">
        <MemberDashboard
          initialProfile={initialProfile}
          initialSavedSchools={savedSchools}
          upcomingEvents={upcomingEvents}
        />
      </main>
      <SiteFooter />
    </div>
  );
}

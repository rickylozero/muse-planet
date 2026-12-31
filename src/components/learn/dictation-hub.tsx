"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  Edit3,
  Flame,
  GraduationCap,
  Headphones,
  Lightbulb,
  Lock,
  PenLine,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { CustomDeckEditor } from "@/components/learn/custom-deck-editor";
import {
  DictationSession,
  type SessionCompletionPayload,
  type SessionMode,
} from "@/components/learn/dictation-session";
import { useMember } from "@/components/member/member-provider";
import {
  DECK_LEVEL_LABELS,
  DECK_LEVEL_SHORT_LABELS,
  LEVEL_FILTER_OPTIONS,
  PLATFORM_CATEGORIES,
  computeLevelInfo,
  computeNextStreak,
  getCustomCategoryLabel,
  matchesLevelFilter,
  type LearningDeck,
  type LearningItem,
  type LevelFilterKey,
  type UserDeckProgress,
  type UserLearningStats,
  type UserMistakeEntry,
} from "@/lib/dictation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type DictationHubProps = {
  initialPlatformDecks: LearningDeck[];
};

type DeckGroup = {
  groupKey: string;
  groupTitle: string;
  category: LearningDeck["category"];
  decks: LearningDeck[];
};

const DEFAULT_STATS: UserLearningStats = {
  xp: 0,
  level: 1,
  currentStreak: 0,
  lastPracticedAt: null,
};

function CardStarProgress({
  progress,
}: {
  progress?: UserDeckProgress;
}) {
  const stars = progress?.stars ?? 0;
  return (
    <div
      className="dict-card-stars"
      title={
        progress
          ? `最佳成績 ${progress.bestScore}%（已練習 ${progress.attempts} 次）`
          : "尚未挑戰"
      }
    >
      <span className="dict-stars-row" aria-label={`星級 ${stars} / 3`}>
        {[1, 2, 3].map((n) => (
          <Star
            key={n}
            size={14}
            strokeWidth={1.9}
            className={n <= stars ? "dict-star is-filled" : "dict-star"}
            fill={n <= stars ? "currentColor" : "none"}
            aria-hidden="true"
          />
        ))}
      </span>
      {progress ? (
        <span className="dict-card-best-score">{progress.bestScore}%</span>
      ) : null}
    </div>
  );
}

export function DictationHub({ initialPlatformDecks }: DictationHubProps) {
  const { user, openAuthModal } = useMember();
  const [activeTab, setActiveTab] = useState<"platform" | "custom">("platform");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedLevel, setSelectedLevel] = useState<LevelFilterKey>("all");
  const [groupDeckSelection, setGroupDeckSelection] = useState<
    Record<string, string>
  >({});
  const [rawCustomDecks, setCustomDecks] = useState<LearningDeck[]>([]);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [rawMistakes, setMistakes] = useState<UserMistakeEntry[]>([]);
  const [rawProgressMap, setProgressMap] = useState<
    Record<string, UserDeckProgress>
  >({});
  const [rawStats, setStats] = useState<UserLearningStats>(DEFAULT_STATS);
  const [levelUpModal, setLevelUpModal] = useState<{
    newLevel: number;
    newTitle: string;
    totalXp: number;
  } | null>(null);

  const [editorState, setEditorState] = useState<{
    open: boolean;
    editingDeck: LearningDeck | null;
  }>({ open: false, editingDeck: null });

  const [activeSession, setActiveSession] = useState<{
    deck: LearningDeck;
    mode: SessionMode;
    isMistakeReview?: boolean;
  } | null>(null);

  const loadMemberDictationData = useCallback(async (userId: string) => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    try {
      const [customRes, mistakesRes, progressRes, statsRes] = await Promise.all([
        supabase
          .from("learning_decks")
          .select(
            "id,owner_id,source_type,category,level,title,description,is_free_preview,read_punctuation,rule_tag,rule_tip,group_key,group_title,sort_order,created_at,learning_items(id,deck_id,item_type,prompt,basic_word,meaning_zh,example_sentence,verb_past,verb_pp,verb_ing,sort_order)",
          )
          .eq("owner_id", userId)
          .eq("source_type", "custom")
          .order("created_at", { ascending: false }),
        supabase
          .from("user_mistakes")
          .select(
            "id,item_id,wrong_count,last_wrong_at,learning_items(id,deck_id,item_type,prompt,basic_word,meaning_zh,example_sentence,verb_past,verb_pp,verb_ing,sort_order,learning_decks(title))",
          )
          .eq("user_id", userId)
          .order("last_wrong_at", { ascending: false })
          .limit(60),
        supabase
          .from("user_deck_progress")
          .select("deck_id,best_score,stars,attempts,updated_at")
          .eq("user_id", userId),
        supabase
          .from("user_learning_stats")
          .select("xp,level,current_streak,last_practiced_at")
          .eq("user_id", userId)
          .maybeSingle(),
      ]);

      if (customRes.data) {
        const mappedCustom: LearningDeck[] = customRes.data.map((d) => {
          const rawItems = Array.isArray(d.learning_items)
            ? d.learning_items
            : [];
          const items: LearningItem[] = rawItems
            .map((it) => ({
              id: it.id as string,
              deckId: it.deck_id as string,
              itemType: it.item_type as LearningItem["itemType"],
              prompt: it.prompt as string,
              basicWord: (it.basic_word as string | null) ?? null,
              meaningZh: (it.meaning_zh as string) ?? "",
              exampleSentence: (it.example_sentence as string | null) ?? null,
              verbPast: (it.verb_past as string | null) ?? null,
              verbPp: (it.verb_pp as string | null) ?? null,
              verbIng: (it.verb_ing as string | null) ?? null,
              sortOrder: typeof it.sort_order === "number" ? it.sort_order : 0,
            }))
            .sort((a, b) => a.sortOrder - b.sortOrder);

          return {
            id: d.id as string,
            ownerId: (d.owner_id as string | null) ?? null,
            sourceType: "custom",
            category: d.category as LearningDeck["category"],
            level: d.level as LearningDeck["level"],
            title: d.title as string,
            description: (d.description as string) ?? "",
            isFreePreview: Boolean(d.is_free_preview),
            readPunctuation: d.read_punctuation !== false,
            ruleTag: (d.rule_tag as string | null) ?? null,
            ruleTip: (d.rule_tip as string | null) ?? null,
            groupKey: (d.group_key as string | null) ?? null,
            groupTitle: (d.group_title as string | null) ?? null,
            sortOrder: typeof d.sort_order === "number" ? d.sort_order : 0,
            createdAt: (d.created_at as string) ?? "",
            items,
          };
        });
        setCustomDecks(mappedCustom);
      }

      if (mistakesRes.data) {
        const mappedMistakes: UserMistakeEntry[] = [];
        for (const row of mistakesRes.data) {
          const itemRaw = Array.isArray(row.learning_items)
            ? row.learning_items[0]
            : row.learning_items;
          if (!itemRaw || typeof itemRaw !== "object") continue;

          const itemRec = itemRaw as Record<string, unknown>;
          const deckRaw = Array.isArray(itemRec.learning_decks)
            ? itemRec.learning_decks[0]
            : itemRec.learning_decks;
          const deckTitle =
            deckRaw && typeof deckRaw === "object"
              ? String((deckRaw as Record<string, unknown>).title ?? "默書單元")
              : "默書單元";

          mappedMistakes.push({
            id: String(row.id),
            itemId: String(row.item_id),
            wrongCount: Number(row.wrong_count ?? 1),
            lastWrongAt: String(row.last_wrong_at ?? ""),
            deckTitle,
            item: {
              id: String(itemRec.id),
              deckId: String(itemRec.deck_id),
              itemType: (itemRec.item_type as LearningItem["itemType"]) ?? "vocab",
              prompt: String(itemRec.prompt ?? ""),
              basicWord: (itemRec.basic_word as string | null) ?? null,
              meaningZh: String(itemRec.meaning_zh ?? ""),
              exampleSentence:
                (itemRec.example_sentence as string | null) ?? null,
              verbPast: (itemRec.verb_past as string | null) ?? null,
              verbPp: (itemRec.verb_pp as string | null) ?? null,
              verbIng: (itemRec.verb_ing as string | null) ?? null,
              sortOrder: Number(itemRec.sort_order ?? 0),
            },
          });
        }
        setMistakes(mappedMistakes);
      }

      if (progressRes.data) {
        const nextMap: Record<string, UserDeckProgress> = {};
        for (const row of progressRes.data) {
          nextMap[String(row.deck_id)] = {
            deckId: String(row.deck_id),
            bestScore: Number(row.best_score ?? 0),
            stars: Number(row.stars ?? 0),
            attempts: Number(row.attempts ?? 1),
            updatedAt: String(row.updated_at ?? ""),
          };
        }
        setProgressMap(nextMap);
      }

      if (statsRes.data) {
        setStats({
          xp: Number(statsRes.data.xp ?? 0),
          level: Number(statsRes.data.level ?? 1),
          currentStreak: Number(statsRes.data.current_streak ?? 0),
          lastPracticedAt:
            (statsRes.data.last_practiced_at as string | null) ?? null,
        });
      }
    } catch (err) {
      console.error("[dictation] loadMemberDictationData failed", err);
    } finally {
      setLoadedUserId(userId);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const run = async () => {
      if (!active) return;
      await loadMemberDictationData(user.id);
    };
    void run();
    return () => {
      active = false;
    };
  }, [user, loadMemberDictationData]);

  const customLoading = Boolean(user) && loadedUserId !== user?.id;
  const customDecks = user ? rawCustomDecks : [];
  const mistakes = user ? rawMistakes : [];
  const progressMap = useMemo(
    () => (user ? rawProgressMap : {}),
    [user, rawProgressMap],
  );
  const stats = user ? rawStats : DEFAULT_STATS;
  const levelInfo = useMemo(() => computeLevelInfo(stats.xp), [stats.xp]);

  const totalPlatformItems = useMemo(
    () =>
      initialPlatformDecks.reduce((acc, d) => acc + d.items.length, 0),
    [initialPlatformDecks],
  );

  const groupedPlatformDecks = useMemo<DeckGroup[]>(() => {
    const filtered = initialPlatformDecks.filter((d) => {
      if (selectedCategory !== "all" && d.category !== selectedCategory) {
        return false;
      }
      return matchesLevelFilter(d.level, selectedLevel);
    });

    const groups: DeckGroup[] = [];
    const byKey = new Map<string, DeckGroup>();

    for (const deck of filtered) {
      const key = deck.groupKey ?? deck.id;
      const existing = byKey.get(key);
      if (existing) {
        existing.decks.push(deck);
      } else {
        const nextGroup: DeckGroup = {
          groupKey: key,
          groupTitle: deck.groupTitle ?? deck.title,
          category: deck.category,
          decks: [deck],
        };
        byKey.set(key, nextGroup);
        groups.push(nextGroup);
      }
    }

    return groups;
  }, [initialPlatformDecks, selectedCategory, selectedLevel]);

  const handleOpenDeck = (deck: LearningDeck, mode: SessionMode) => {
    const canAccess =
      deck.sourceType === "custom" || deck.isFreePreview || Boolean(user);

    if (!canAccess) {
      openAuthModal(
        "/learn/dictation",
        `免費登入沐智星球會員，即可解鎖「${deck.title}」及全套 ${initialPlatformDecks.length} 個官方分級單元（${totalPlatformItems}+ 題）、累積等級星級並建立自訂默書庫。`,
      );
      return;
    }

    setActiveSession({ deck, mode, isMistakeReview: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenMistakeReview = () => {
    if (!user) {
      openAuthModal(
        "/learn/dictation",
        "登入沐智星球會員後，系統會自動記錄每次默書答錯的詞語、動詞與文法題，隨時一鍵重溫。",
      );
      return;
    }

    if (mistakes.length === 0) return;

    const mistakeDeck: LearningDeck = {
      id: "mistake-review",
      ownerId: user.id,
      sourceType: "custom",
      category: "custom_vocab",
      level: "ALL",
      title: `我的錯題重溫本（${mistakes.length} 題）`,
      description:
        "集中重練過往答錯的生字、動詞、文法或面試句子；答對後會自動從錯題本移除。",
      isFreePreview: false,
      readPunctuation: true,
      ruleTag: null,
      ruleTip: null,
      groupKey: null,
      groupTitle: null,
      sortOrder: 0,
      createdAt: new Date().toISOString(),
      items: mistakes.map((m) => m.item),
    };

    setActiveSession({
      deck: mistakeDeck,
      mode: "test",
      isMistakeReview: true,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCompleteSession = async ({
    scorePct,
    stars,
    earnedXp,
    wrongItemIds,
    correctItemIds,
  }: SessionCompletionPayload) => {
    if (!user || !activeSession) return;
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    try {
      const nowIso = new Date().toISOString();

      // 1. Update user_mistakes
      if (wrongItemIds.length > 0) {
        const existingCounts = new Map(
          mistakes.map((m) => [m.itemId, m.wrongCount]),
        );
        const upsertRows = Array.from(new Set(wrongItemIds)).map((itemId) => ({
          user_id: user.id,
          item_id: itemId,
          wrong_count: (existingCounts.get(itemId) ?? 0) + 1,
          last_wrong_at: nowIso,
        }));

        await supabase
          .from("user_mistakes")
          .upsert(upsertRows, { onConflict: "user_id,item_id" });
      }

      if (activeSession.isMistakeReview && correctItemIds.length > 0) {
        await supabase
          .from("user_mistakes")
          .delete()
          .eq("user_id", user.id)
          .in("item_id", correctItemIds);
      }

      // 2. Update user_deck_progress (skip virtual mistake-review deck)
      if (!activeSession.isMistakeReview) {
        const prev = progressMap[activeSession.deck.id];
        await supabase.from("user_deck_progress").upsert(
          {
            user_id: user.id,
            deck_id: activeSession.deck.id,
            best_score: Math.max(prev?.bestScore ?? 0, scorePct),
            stars: Math.max(prev?.stars ?? 0, stars),
            attempts: (prev?.attempts ?? 0) + 1,
            updated_at: nowIso,
          },
          { onConflict: "user_id,deck_id" },
        );
      }

      // 3. Update user_learning_stats & check level-up
      const prevLevel = computeLevelInfo(stats.xp).level;
      const nextXp = stats.xp + Math.max(0, earnedXp);
      const nextLevelInfo = computeLevelInfo(nextXp);
      const nextStreak = computeNextStreak(
        stats.currentStreak,
        stats.lastPracticedAt,
      );

      await supabase.from("user_learning_stats").upsert(
        {
          user_id: user.id,
          xp: nextXp,
          level: nextLevelInfo.level,
          current_streak: nextStreak,
          last_practiced_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: "user_id" },
      );

      if (nextLevelInfo.level > prevLevel) {
        setLevelUpModal({
          newLevel: nextLevelInfo.level,
          newTitle: nextLevelInfo.title,
          totalXp: nextXp,
        });
      }

      await loadMemberDictationData(user.id);
    } catch (err) {
      console.error("[dictation] handleCompleteSession failed", err);
    }
  };

  const handleOpenCreateCustom = () => {
    if (!user) {
      openAuthModal(
        "/learn/dictation",
        "免費登入沐智星球會員，即可建立專屬自訂英文默書庫，跨裝置隨時播音溫習。",
      );
      return;
    }
    setEditorState({ open: true, editingDeck: null });
  };

  const handleDeleteCustomDeck = async (deck: LearningDeck) => {
    if (!user) return;
    const confirmed = window.confirm(`確定要刪除自訂清單「${deck.title}」嗎？`);
    if (!confirmed) return;

    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const snapshot = customDecks;
    setCustomDecks((prev) => prev.filter((d) => d.id !== deck.id));

    const { error } = await supabase
      .from("learning_decks")
      .delete()
      .eq("id", deck.id)
      .eq("owner_id", user.id);

    if (error) {
      console.error("[dictation] delete custom deck failed", error);
      setCustomDecks(snapshot);
    }
  };

  if (activeSession) {
    return (
      <div className="page-shell dict-shell">
        <DictationSession
          deck={activeSession.deck}
          initialMode={activeSession.mode}
          isMistakeReview={activeSession.isMistakeReview}
          onExit={() => setActiveSession(null)}
          onCompleteSession={handleCompleteSession}
        />

        {levelUpModal ? (
          <div
            className="auth-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="恭喜升級"
            onClick={() => setLevelUpModal(null)}
          >
            <div
              className="dict-levelup-dialog"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="auth-modal-close"
                onClick={() => setLevelUpModal(null)}
                aria-label="關閉祝賀視窗"
              >
                <X size={18} strokeWidth={2} aria-hidden="true" />
              </button>
              <span className="dict-levelup-icon">
                <Trophy size={32} strokeWidth={2} aria-hidden="true" />
              </span>
              <h2>🎉 恭喜升級！</h2>
              <p className="dict-levelup-title">
                Lv.{levelUpModal.newLevel} {levelUpModal.newTitle}
              </p>
              <p className="dict-levelup-desc">
                累積經驗值已達 <strong>{levelUpModal.totalXp} XP</strong>！繼續刷題儲星，向「呈分試王者」邁進！
              </p>
              <button
                type="button"
                className="button-primary"
                onClick={() => setLevelUpModal(null)}
              >
                <span>繼續挑戰</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="page-shell dict-shell">
      {/* Top Hero */}
      <header className="dict-hero-card">
        <div className="dict-hero-copy">
          <p className="eyebrow">
            <span className="section-heading-icon" aria-hidden="true">
              <Headphones size={14} strokeWidth={2.1} />
            </span>
            <span>MUSE PLANET · ENGLISH DICTATION STUDIO</span>
          </p>
          <h1 className="dict-hero-title">互動英文學習與默書溫習室</h1>
          <p className="dict-hero-desc">
            免費內置英式 UK／美式 US 多口音語音朗讀與默書語速控制，精選 5 大皇牌專題（Verb Table 規律、作文升級庫、串字陷阱、面試高頻句、文法與介詞應用）按 Level 1–3 循序進階，超過 {totalPlatformItems} 題闖關儲星升級，亦可自建每週學校默書庫。
          </p>

          <div className="dict-hero-actions">
            <button
              type="button"
              className="button-primary"
              onClick={handleOpenCreateCustom}
            >
              <Plus size={16} strokeWidth={2.1} aria-hidden="true" />
              <span>建立自訂默書庫</span>
            </button>

            <button
              type="button"
              className={
                mistakes.length > 0
                  ? "dict-mistakes-btn has-items"
                  : "dict-mistakes-btn"
              }
              onClick={handleOpenMistakeReview}
              disabled={Boolean(user) && mistakes.length === 0}
            >
              <RotateCcw size={15} strokeWidth={2.1} aria-hidden="true" />
              <span>
                {!user
                  ? "一鍵重溫錯題（會員功能）"
                  : mistakes.length > 0
                    ? `一鍵重溫錯題（${mistakes.length} 題）`
                    : "錯題本目前全清"}
              </span>
            </button>
          </div>
        </div>

        {/* Member Gamification Level Bar */}
        {user ? (
          <div className="dict-level-bar" aria-label="個人學習等級與經驗值">
            <div className="dict-level-bar-top">
              <div className="dict-level-identity">
                <span className="dict-level-badge">
                  <Award size={15} strokeWidth={2.1} aria-hidden="true" />
                  <span>
                    Lv.{levelInfo.level} {levelInfo.title}
                  </span>
                </span>
                <span className="dict-level-xp">
                  <strong>{stats.xp}</strong> XP
                  {levelInfo.nextMinXp !== null
                    ? ` / ${levelInfo.nextMinXp} XP`
                    : "（最高等級）"}
                </span>
              </div>

              <div className="dict-level-streak">
                <Flame size={14} strokeWidth={2.2} aria-hidden="true" />
                <span>連續學習 {stats.currentStreak} 天</span>
              </div>
            </div>

            <div className="dict-xp-track" aria-hidden="true">
              <div
                className="dict-xp-fill"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="dict-hero-highlights" aria-label="功能亮點">
            <div className="dict-highlight-pill">
              <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
              <span>5 大專題・Level 1–3 共 {totalPlatformItems} 題精選字庫</span>
            </div>
            <div className="dict-highlight-pill">
              <Headphones size={14} strokeWidth={2} aria-hidden="true" />
              <span>支援 0.6x–1.2x 語速＋讀出標點符號</span>
            </div>
            <div className="dict-highlight-pill">
              <Trophy size={14} strokeWidth={2} aria-hidden="true" />
              <span>免費登入即可累積 XP、星級與升級稱號</span>
            </div>
          </div>
        )}
      </header>

      {/* Main Tabs: Part A vs Part B */}
      <div className="dict-main-tabs" role="tablist" aria-label="教材來源切換">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "platform"}
          className={
            activeTab === "platform"
              ? "dict-main-tab is-active"
              : "dict-main-tab"
          }
          onClick={() => setActiveTab("platform")}
        >
          <BookOpen size={16} strokeWidth={2} aria-hidden="true" />
          <span>Part A：平台皇牌教材（{initialPlatformDecks.length} 單元）</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "custom"}
          className={
            activeTab === "custom" ? "dict-main-tab is-active" : "dict-main-tab"
          }
          onClick={() => setActiveTab("custom")}
        >
          <PenLine size={16} strokeWidth={2} aria-hidden="true" />
          <span>
            Part B：我的自訂默書庫{user ? `（${customDecks.length}）` : ""}
          </span>
        </button>
      </div>

      {/* ================================================================= */}
      {/* PART A: PLATFORM FLAGSHIP DECKS (GROUPED + LEVEL 1-3 SWITCHER)    */}
      {/* ================================================================= */}
      {activeTab === "platform" ? (
        <section className="dict-section" aria-label="平台官方皇牌教材">
          {/* Row 1: Category Filter Pills */}
          <div className="dict-filter-stack">
            <div className="dict-cat-pills" role="group" aria-label="篩選學習專題">
              <button
                type="button"
                className={
                  selectedCategory === "all"
                    ? "dict-cat-pill is-active"
                    : "dict-cat-pill"
                }
                onClick={() => setSelectedCategory("all")}
              >
                全部專題（{PLATFORM_CATEGORIES.length}）
              </button>
              {PLATFORM_CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  className={
                    selectedCategory === cat.key
                      ? "dict-cat-pill is-active"
                      : "dict-cat-pill"
                  }
                  onClick={() => setSelectedCategory(cat.key)}
                >
                  {cat.shortTitle}
                </button>
              ))}
            </div>

            {/* Row 2: Level Filter Pills */}
            <div className="dict-grade-pills" role="group" aria-label="篩選難度等級">
              <span className="dict-grade-label">
                <GraduationCap size={14} strokeWidth={2} aria-hidden="true" />
                <span>難度等級：</span>
              </span>
              {LEVEL_FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={
                    selectedLevel === opt.key
                      ? "dict-grade-pill is-active"
                      : "dict-grade-pill"
                  }
                  onClick={() => setSelectedLevel(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="dict-deck-grid">
            {groupedPlatformDecks.map((group) => {
              const selectedId = groupDeckSelection[group.groupKey];
              const activeDeck =
                group.decks.find((d) => d.id === selectedId) ?? group.decks[0];
              if (!activeDeck) return null;

              const catMeta = PLATFORM_CATEGORIES.find(
                (c) => c.key === activeDeck.category,
              );
              const isLocked = !activeDeck.isFreePreview && !user;
              const progress = progressMap[activeDeck.id];
              const hasMultipleLevels = group.decks.length > 1;

              return (
                <article
                  key={group.groupKey}
                  className={
                    isLocked ? "dict-deck-card is-locked" : "dict-deck-card"
                  }
                >
                  <div className="dict-deck-top">
                    <div className="dict-deck-badges">
                      <span
                        className={`school-badge school-badge--${catMeta?.badgeTone ?? "sage"}`}
                      >
                        {catMeta?.shortTitle ??
                          getCustomCategoryLabel(activeDeck.category)}
                      </span>
                      <span className="school-badge school-badge--neutral">
                        {DECK_LEVEL_SHORT_LABELS[activeDeck.level] ??
                          activeDeck.level}
                      </span>
                    </div>

                    {activeDeck.isFreePreview ? (
                      <span className="dict-preview-badge">免費試玩</span>
                    ) : isLocked ? (
                      <span className="dict-lock-badge">
                        <Lock size={11} strokeWidth={2.2} aria-hidden="true" />
                        <span>會員解鎖</span>
                      </span>
                    ) : (
                      <span className="dict-unlocked-badge">已解鎖</span>
                    )}
                  </div>

                  <h2 className="dict-deck-title">{group.groupTitle}</h2>

                  {/* Inline Level Switcher inside multi-level group cards */}
                  {hasMultipleLevels ? (
                    <div
                      className="dict-group-level-tabs"
                      role="tablist"
                      aria-label={`${group.groupTitle} 等級切換`}
                    >
                      {group.decks.map((d) => {
                        const isActiveLevel = d.id === activeDeck.id;
                        const levelStars = progressMap[d.id]?.stars ?? 0;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            role="tab"
                            aria-selected={isActiveLevel}
                            className={
                              isActiveLevel
                                ? "dict-group-level-tab is-active"
                                : "dict-group-level-tab"
                            }
                            onClick={() =>
                              setGroupDeckSelection((prev) => ({
                                ...prev,
                                [group.groupKey]: d.id,
                              }))
                            }
                          >
                            <span>{d.level}</span>
                            {user && levelStars > 0 ? (
                              <span className="dict-tab-star-badge">
                                ★{levelStars}
                              </span>
                            ) : !user && d.isFreePreview ? (
                              <span className="dict-tab-free-dot" title="免費試玩" />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}

                  <p className="dict-deck-desc">{activeDeck.description}</p>

                  {activeDeck.ruleTip ? (
                    <p className="dict-card-rule-tip">
                      <Lightbulb size={13} strokeWidth={2} aria-hidden="true" />
                      <span>{activeDeck.ruleTip}</span>
                    </p>
                  ) : null}

                  <div className="dict-deck-footer">
                    <div className="dict-deck-meta-left">
                      <span className="dict-deck-count">
                        共 {activeDeck.items.length} 題
                      </span>
                      {user ? <CardStarProgress progress={progress} /> : null}
                    </div>

                    <div className="dict-deck-actions">
                      <button
                        type="button"
                        className="speech-btn"
                        onClick={() => handleOpenDeck(activeDeck, "revision")}
                      >
                        <BookOpen size={14} strokeWidth={2} aria-hidden="true" />
                        <span>溫習</span>
                      </button>
                      <button
                        type="button"
                        className="speech-btn speech-btn--primary"
                        onClick={() => handleOpenDeck(activeDeck, "test")}
                      >
                        <PenLine size={14} strokeWidth={2} aria-hidden="true" />
                        <span>
                          {activeDeck.category === "grammar_usage"
                            ? "填空測驗"
                            : "模擬默書"}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* ================================================================= */}
      {/* PART B: MEMBER CUSTOM DECKS                                       */}
      {/* ================================================================= */}
      {activeTab === "custom" ? (
        <section className="dict-section" aria-label="我的自訂默書庫">
          <div className="dict-custom-bar">
            <div>
              <h2>我的自訂默書庫</h2>
              <p>
                輸入學校每週默書詞語、句子或 Verb Table，隨時讓系統幫您讀音溫習、批改並累積星級 XP。
              </p>
            </div>
            <div className="dict-custom-bar-actions">
              <button
                type="button"
                disabled
                className="dict-ocr-teaser-btn"
                title="Phase 2B 功能開發中"
              >
                <Camera size={14} strokeWidth={2} aria-hidden="true" />
                <span>影相辨識默書紙（即將推出）</span>
              </button>
              <button
                type="button"
                className="button-primary"
                onClick={handleOpenCreateCustom}
              >
                <Plus size={15} strokeWidth={2.1} aria-hidden="true" />
                <span>新增自訂清單</span>
              </button>
            </div>
          </div>

          {!user ? (
            <div className="member-empty-card">
              <Lock size={28} strokeWidth={1.8} aria-hidden="true" />
              <h3>免費登入即可建立專屬默書庫</h3>
              <p>
                使用 Google 帳號一鍵登入或電郵及密碼登入，即可建立無限份學校默書清單並自動雲端同步。
              </p>
              <button
                type="button"
                className="button-primary"
                onClick={handleOpenCreateCustom}
              >
                <span>立即免費登入</span>
                <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          ) : customLoading ? (
            <p className="dict-loading-note">正在載入您的自訂默書庫…</p>
          ) : customDecks.length === 0 ? (
            <div className="member-empty-card member-empty-card--soft">
              <PenLine size={26} strokeWidth={1.8} aria-hidden="true" />
              <h3>尚未建立任何自訂默書清單</h3>
              <p>
                點擊上方「新增自訂清單」，支援逐行表格輸入或直接貼上「英文, 中文」快速建立！
              </p>
              <button
                type="button"
                className="button-primary"
                onClick={handleOpenCreateCustom}
              >
                <Plus size={15} strokeWidth={2} aria-hidden="true" />
                <span>建立第一份默書清單</span>
              </button>
            </div>
          ) : (
            <div className="dict-deck-grid">
              {customDecks.map((deck) => (
                <article key={deck.id} className="dict-deck-card">
                  <div className="dict-deck-top">
                    <div className="dict-deck-badges">
                      <span className="school-badge school-badge--apricot">
                        {getCustomCategoryLabel(deck.category)}
                      </span>
                      <span className="school-badge school-badge--neutral">
                        {DECK_LEVEL_LABELS[deck.level] ?? deck.level}
                      </span>
                    </div>

                    <div className="dict-custom-icon-actions">
                      <button
                        type="button"
                        className="dict-icon-mini-btn"
                        onClick={() =>
                          setEditorState({ open: true, editingDeck: deck })
                        }
                        aria-label={`編輯 ${deck.title}`}
                        title="編輯清單"
                      >
                        <Edit3 size={14} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="dict-icon-mini-btn is-danger"
                        onClick={() => void handleDeleteCustomDeck(deck)}
                        aria-label={`刪除 ${deck.title}`}
                        title="刪除清單"
                      >
                        <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <h2 className="dict-deck-title">{deck.title}</h2>
                  {deck.description ? (
                    <p className="dict-deck-desc">{deck.description}</p>
                  ) : null}

                  <div className="dict-deck-footer">
                    <div className="dict-deck-meta-left">
                      <span className="dict-deck-count">
                        共 {deck.items.length} 題
                      </span>
                      <CardStarProgress progress={progressMap[deck.id]} />
                    </div>
                    <div className="dict-deck-actions">
                      <button
                        type="button"
                        className="speech-btn"
                        onClick={() => handleOpenDeck(deck, "revision")}
                      >
                        <BookOpen size={14} strokeWidth={2} aria-hidden="true" />
                        <span>溫習</span>
                      </button>
                      <button
                        type="button"
                        className="speech-btn speech-btn--primary"
                        onClick={() => handleOpenDeck(deck, "test")}
                      >
                        <PenLine size={14} strokeWidth={2} aria-hidden="true" />
                        <span>模擬默書</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {editorState.open && user ? (
        <CustomDeckEditor
          userId={user.id}
          editingDeck={editorState.editingDeck}
          onClose={() => setEditorState({ open: false, editingDeck: null })}
          onSaved={(savedDeck) => {
            setCustomDecks((prev) => {
              const exists = prev.some((d) => d.id === savedDeck.id);
              if (exists) {
                return prev.map((d) => (d.id === savedDeck.id ? savedDeck : d));
              }
              return [savedDeck, ...prev];
            });
            setEditorState({ open: false, editingDeck: null });
            setActiveTab("custom");
          }}
        />
      ) : null}
    </div>
  );
}

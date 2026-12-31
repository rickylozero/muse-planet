"use client";

import { useCallback, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  Flame,
  Keyboard,
  Lightbulb,
  PenLine,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  SpeechControls,
  useDictationSpeech,
} from "@/components/learn/speech-controls";
import {
  DECK_LEVEL_LABELS,
  computeStarsFromScore,
  normalizeDictationAnswer,
  type LearningDeck,
  type LearningItem,
} from "@/lib/dictation";

export type SessionMode = "revision" | "test";

export type SessionCompletionPayload = {
  scorePct: number;
  stars: number;
  earnedXp: number;
  wrongItemIds: string[];
  correctItemIds: string[];
};

type VerbFieldKey = "prompt" | "verbPast" | "verbPp" | "verbIng";

type GradedResult = {
  item: LearningItem;
  isCorrect: boolean;
  userAnswer: string;
  expectedAnswer: string;
};

type DictationSessionProps = {
  deck: LearningDeck;
  initialMode: SessionMode;
  isMistakeReview?: boolean;
  onExit: () => void;
  onCompleteSession: (payload: SessionCompletionPayload) => Promise<void>;
};

const VERB_FIELD_LABELS: Record<VerbFieldKey, string> = {
  prompt: "Base（原式）",
  verbPast: "Past（過去式）",
  verbPp: "PP（過去分詞）",
  verbIng: "-ing（進行式）",
};

function buildVerbMasks(items: LearningItem[]): Record<string, VerbFieldKey[]> {
  const masks: Record<string, VerbFieldKey[]> = {};
  const candidates: VerbFieldKey[] = ["verbPast", "verbPp", "verbIng"];
  items.forEach((item, idx) => {
    const available = candidates.filter((k) => Boolean(item[k]));
    if (available.length <= 1) {
      masks[item.id] = available;
      return;
    }
    const first = available[idx % available.length];
    const second = available[(idx + 1) % available.length];
    masks[item.id] = idx % 2 === 0 ? [first, second] : [first];
  });
  return masks;
}

function StarRow({ stars }: { stars: number }) {
  return (
    <div className="dict-stars-row dict-stars-row--lg" aria-label={`獲得 ${stars} 顆星`}>
      {[1, 2, 3].map((n) => (
        <Star
          key={n}
          size={24}
          strokeWidth={1.8}
          className={n <= stars ? "dict-star is-filled" : "dict-star"}
          fill={n <= stars ? "currentColor" : "none"}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function DictationSession({
  deck,
  initialMode,
  isMistakeReview = false,
  onExit,
  onCompleteSession,
}: DictationSessionProps) {
  const speech = useDictationSpeech(deck.readPunctuation);
  const [mode, setMode] = useState<SessionMode>(initialMode);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Test mode states (vocab / sentence)
  const [testInputMode, setTestInputMode] = useState<"typing" | "handwriting">(
    "typing",
  );
  const [typedAnswer, setTypedAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [results, setResults] = useState<GradedResult[]>([]);
  const [finished, setFinished] = useState(false);

  // Gamification Combo & XP states
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [earnedXp, setEarnedXp] = useState(0);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    key: number;
    correct: boolean;
    xpDelta: number;
    comboCount: number;
  } | null>(null);

  // Verb Table Test state
  const verbMasks = useMemo(() => buildVerbMasks(deck.items), [deck.items]);
  const [verbAnswers, setVerbAnswers] = useState<Record<string, string>>({});
  const [verbGraded, setVerbGraded] = useState(false);

  const items = deck.items;
  const isVerbDeck =
    deck.category === "verb_table" ||
    deck.category === "custom_verb" ||
    (items.length > 0 && items.every((i) => i.itemType === "verb"));
  const isSentenceDeck =
    deck.category === "interview" ||
    deck.category === "custom_sentence" ||
    (items.length > 0 && items.some((i) => i.itemType === "sentence"));

  const currentItem = items[currentIndex] ?? null;

  const speakCurrent = useCallback(() => {
    if (!currentItem) return;
    speech.speak(currentItem.prompt, {
      isSentence: currentItem.itemType === "sentence",
    });
  }, [currentItem, speech]);

  const resetTest = () => {
    speech.stop();
    setCurrentIndex(0);
    setTypedAnswer("");
    setRevealed(false);
    setResults([]);
    setFinished(false);
    setCombo(0);
    setMaxCombo(0);
    setEarnedXp(0);
    setFeedbackBanner(null);
    setVerbAnswers({});
    setVerbGraded(false);
  };

  const switchMode = (nextMode: SessionMode) => {
    speech.stop();
    setMode(nextMode);
    resetTest();
  };

  const recordStepAndAdvance = async (
    item: LearningItem,
    isCorrect: boolean,
    userAnswer: string,
  ) => {
    const nextCombo = isCorrect ? combo + 1 : 0;
    const nextMaxCombo = Math.max(maxCombo, nextCombo);
    const stepXp = isCorrect ? 10 + (nextCombo >= 3 ? 5 : 0) : 0;
    const nextTotalXp = earnedXp + stepXp;

    setCombo(nextCombo);
    setMaxCombo(nextMaxCombo);
    setEarnedXp(nextTotalXp);
    setFeedbackBanner({
      key: Date.now(),
      correct: isCorrect,
      xpDelta: stepXp,
      comboCount: nextCombo,
    });

    const nextResults: GradedResult[] = [
      ...results,
      {
        item,
        isCorrect,
        userAnswer,
        expectedAnswer: item.prompt,
      },
    ];
    setResults(nextResults);
    setTypedAnswer("");
    setRevealed(false);

    if (currentIndex + 1 < items.length) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      const nextItem = items[nextIdx];
      if (nextItem) {
        speech.speak(nextItem.prompt, {
          isSentence: nextItem.itemType === "sentence",
        });
      }
    } else {
      speech.stop();
      setFinished(true);
      const correctTotal = nextResults.filter((r) => r.isCorrect).length;
      const pct =
        nextResults.length > 0
          ? Math.round((correctTotal / nextResults.length) * 100)
          : 0;
      const stars = computeStarsFromScore(pct);
      const completionBonus = pct === 100 ? 20 : pct >= 80 ? 10 : 0;
      const finalXp = nextTotalXp + completionBonus;
      setEarnedXp(finalXp);

      const wrongItemIds = nextResults
        .filter((r) => !r.isCorrect)
        .map((r) => r.item.id);
      const correctItemIds = nextResults
        .filter((r) => r.isCorrect)
        .map((r) => r.item.id);

      await onCompleteSession({
        scorePct: pct,
        stars,
        earnedXp: finalXp,
        wrongItemIds,
        correctItemIds,
      });
    }
  };

  const handleSubmitTyping = async () => {
    if (!currentItem) return;
    const isCorrect =
      normalizeDictationAnswer(typedAnswer) ===
      normalizeDictationAnswer(currentItem.prompt);
    await recordStepAndAdvance(
      currentItem,
      isCorrect,
      typedAnswer.trim() || "（留空）",
    );
  };

  const handleGradeVerbTable = async () => {
    const graded: GradedResult[] = [];
    let streak = 0;
    let bestStreak = 0;
    let xpAcc = 0;

    for (const item of items) {
      const maskedFields = verbMasks[item.id] ?? [];
      let allRight = true;
      const userParts: string[] = [];
      const expectedParts: string[] = [];

      for (const field of maskedFields) {
        const expected = item[field] ?? "";
        const actual = verbAnswers[`${item.id}:${field}`] ?? "";
        expectedParts.push(`${VERB_FIELD_LABELS[field]}: ${expected}`);
        userParts.push(actual.trim() || "（留空）");
        if (
          normalizeDictationAnswer(actual) !==
          normalizeDictationAnswer(expected)
        ) {
          allRight = false;
        }
      }

      if (allRight) {
        streak += 1;
        bestStreak = Math.max(bestStreak, streak);
        xpAcc += 10 + (streak >= 3 ? 5 : 0);
      } else {
        streak = 0;
      }

      graded.push({
        item,
        isCorrect: allRight,
        userAnswer: userParts.join(" / "),
        expectedAnswer: expectedParts.join(" / "),
      });
    }

    const correctTotal = graded.filter((r) => r.isCorrect).length;
    const pct =
      graded.length > 0 ? Math.round((correctTotal / graded.length) * 100) : 0;
    const stars = computeStarsFromScore(pct);
    const completionBonus = pct === 100 ? 20 : pct >= 80 ? 10 : 0;
    const finalXp = xpAcc + completionBonus;

    setResults(graded);
    setMaxCombo(bestStreak);
    setEarnedXp(finalXp);
    setVerbGraded(true);

    const wrongItemIds = graded
      .filter((r) => !r.isCorrect)
      .map((r) => r.item.id);
    const correctItemIds = graded
      .filter((r) => r.isCorrect)
      .map((r) => r.item.id);

    await onCompleteSession({
      scorePct: pct,
      stars,
      earnedXp: finalXp,
      wrongItemIds,
      correctItemIds,
    });
  };

  const correctCount = results.filter((r) => r.isCorrect).length;
  const totalCount = results.length || items.length;
  const scorePct =
    totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const earnedStars = computeStarsFromScore(scorePct);

  return (
    <div className="dict-session">
      {/* Top Session Bar */}
      <div className="dict-session-topbar">
        <button type="button" className="school-back-pill" onClick={onExit}>
          <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
          <span>返回默書大廳</span>
        </button>

        <div className="dict-mode-tabs" role="tablist" aria-label="學習模式切換">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "revision"}
            className={
              mode === "revision" ? "dict-mode-tab is-active" : "dict-mode-tab"
            }
            onClick={() => switchMode("revision")}
          >
            <BookOpen size={14} strokeWidth={2} aria-hidden="true" />
            <span>溫習模式</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "test"}
            className={
              mode === "test" ? "dict-mode-tab is-active" : "dict-mode-tab"
            }
            onClick={() => switchMode("test")}
          >
            <PenLine size={14} strokeWidth={2} aria-hidden="true" />
            <span>模擬默書測驗</span>
          </button>
        </div>
      </div>

      {/* Deck Heading */}
      <header className="dict-session-header">
        <div className="dict-session-badges">
          <span className="school-badge school-badge--sage">
            {isMistakeReview
              ? "錯題重溫本"
              : (DECK_LEVEL_LABELS[deck.level] ?? deck.level)}
          </span>
          <span className="school-badge school-badge--apricot">
            共 {items.length} 題
          </span>
        </div>
        <h1>{deck.title}</h1>
        {deck.description ? <p>{deck.description}</p> : null}
        {deck.ruleTip ? (
          <div className="dict-rule-tip-banner" role="note">
            <Lightbulb size={16} strokeWidth={2} aria-hidden="true" />
            <span>
              <strong>學習口訣：</strong>
              {deck.ruleTip}
            </span>
          </div>
        ) : null}
      </header>

      {/* Shared Free Web Speech API Controls */}
      <SpeechControls
        speech={speech}
        showPunctuationToggle={isSentenceDeck}
        onPlayCurrent={
          mode === "test" && !isVerbDeck && !finished ? speakCurrent : undefined
        }
        onReplayCurrent={
          mode === "test" && !isVerbDeck && !finished ? speakCurrent : undefined
        }
        onNext={
          mode === "test" && !isVerbDeck && !finished
            ? () => {
                if (currentIndex + 1 < items.length) {
                  const nextIdx = currentIndex + 1;
                  setCurrentIndex(nextIdx);
                  setTypedAnswer("");
                  setRevealed(false);
                }
              }
            : undefined
        }
        hasNext={currentIndex + 1 < items.length}
      />

      {/* ================================================================= */}
      {/* REVISION MODE                                                     */}
      {/* ================================================================= */}
      {mode === "revision" ? (
        isVerbDeck ? (
          <div className="dict-verb-table-wrap">
            <p className="dict-verb-hint">
              點擊表格中任何一格英文動詞，即可即時發音跟讀。
            </p>
            <div className="dict-table-scroll">
              <table className="dict-verb-table">
                <thead>
                  <tr>
                    <th>Base（原式）</th>
                    <th>Past（過去式）</th>
                    <th>Past Participle</th>
                    <th>-ing（進行式）</th>
                    <th>中文意思</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      {(["prompt", "verbPast", "verbPp", "verbIng"] as const).map(
                        (col) => {
                          const val = item[col];
                          return (
                            <td key={col}>
                              {val ? (
                                <button
                                  type="button"
                                  className="dict-verb-cell-btn"
                                  onClick={() => speech.speak(val)}
                                >
                                  <span>{val}</span>
                                  <Volume2
                                    size={13}
                                    strokeWidth={2}
                                    aria-hidden="true"
                                  />
                                </button>
                              ) : (
                                "—"
                              )}
                            </td>
                          );
                        },
                      )}
                      <td className="dict-verb-meaning">{item.meaningZh}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="dict-revision-cta">
              <button
                type="button"
                className="button-primary"
                onClick={() => switchMode("test")}
              >
                <span>溫習完成，立即開始 Verb Table 默書測驗</span>
                <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="dict-revision-list">
            <div
              className={
                isSentenceDeck
                  ? "dict-sentence-grid"
                  : "dict-flashcard-grid"
              }
            >
              {items.map((item, idx) => (
                <article key={item.id} className="dict-flashcard">
                  <div className="dict-flashcard-top">
                    <span className="dict-card-index">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    {item.basicWord ? (
                      <span className="dict-upgrade-pill">
                        <span>{item.basicWord}</span>
                        <ArrowRight size={11} strokeWidth={2.2} aria-hidden="true" />
                        <strong>{item.prompt}</strong>
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className="dict-speak-icon-btn"
                      onClick={() =>
                        speech.speak(item.prompt, {
                          isSentence: item.itemType === "sentence",
                        })
                      }
                      aria-label={`朗讀 ${item.prompt}`}
                      title="點擊發音"
                    >
                      <Volume2 size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>

                  <h3 className="dict-flashcard-prompt">{item.prompt}</h3>
                  {item.meaningZh ? (
                    <p className="dict-flashcard-meaning">{item.meaningZh}</p>
                  ) : null}

                  {item.exampleSentence ? (
                    <div className="dict-flashcard-example">
                      <p>{item.exampleSentence}</p>
                      {item.itemType !== "sentence" ? (
                        <button
                          type="button"
                          className="dict-example-speak-btn"
                          onClick={() =>
                            speech.speak(item.exampleSentence!, {
                              isSentence: true,
                            })
                          }
                          aria-label="朗讀例句"
                        >
                          <Volume2 size={13} strokeWidth={2} aria-hidden="true" />
                          <span>聽例句</span>
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>

            <div className="dict-revision-cta">
              <button
                type="button"
                className="button-primary"
                onClick={() => switchMode("test")}
              >
                <span>溫習完成，進入模擬默書測驗</span>
                <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        )
      ) : null}

      {/* ================================================================= */}
      {/* TEST MODE: VERB TABLE                                             */}
      {/* ================================================================= */}
      {mode === "test" && isVerbDeck ? (
        <div className="dict-verb-table-wrap">
          {verbGraded ? (
            <div className="dict-score-banner">
              <div className="dict-score-left">
                <Trophy size={26} strokeWidth={2} aria-hidden="true" />
                <div>
                  <div className="dict-score-top-row">
                    <strong>
                      測驗完成！得分：{correctCount} / {totalCount}（{scorePct}%）
                    </strong>
                    <StarRow stars={earnedStars} />
                  </div>
                  <p>
                    獲得 <strong>+{earnedXp} XP</strong>
                    {maxCombo >= 3 ? ` · 最高連擊 🔥 Combo x${maxCombo}` : ""}
                    。下方已為答錯欄位標紅並顯示正確串法。
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="speech-btn speech-btn--primary"
                onClick={resetTest}
              >
                <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                <span>重新測驗</span>
              </button>
            </div>
          ) : (
            <p className="dict-verb-hint">
              請填寫空白的動詞變化欄位，完成後按「提交並即時批改」。點擊原式可聽讀音。
            </p>
          )}

          <div className="dict-table-scroll">
            <table className="dict-verb-table">
              <thead>
                <tr>
                  <th>Base（原式）</th>
                  <th>Past（過去式）</th>
                  <th>Past Participle</th>
                  <th>-ing（進行式）</th>
                  <th>中文意思</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const masked = verbMasks[item.id] ?? [];
                  return (
                    <tr key={item.id}>
                      {(["prompt", "verbPast", "verbPp", "verbIng"] as const).map(
                        (col) => {
                          const expected = item[col] ?? "";
                          const isMasked = masked.includes(col);
                          const key = `${item.id}:${col}`;
                          const val = verbAnswers[key] ?? "";
                          const isCellRight =
                            normalizeDictationAnswer(val) ===
                            normalizeDictationAnswer(expected);

                          if (!isMasked) {
                            return (
                              <td key={col}>
                                <button
                                  type="button"
                                  className="dict-verb-cell-btn"
                                  onClick={() => speech.speak(expected)}
                                >
                                  <span>{expected || "—"}</span>
                                  <Volume2
                                    size={12}
                                    strokeWidth={2}
                                    aria-hidden="true"
                                  />
                                </button>
                              </td>
                            );
                          }

                          return (
                            <td key={col}>
                              <input
                                type="text"
                                value={val}
                                disabled={verbGraded}
                                onChange={(e) =>
                                  setVerbAnswers((prev) => ({
                                    ...prev,
                                    [key]: e.target.value,
                                  }))
                                }
                                placeholder="輸入…"
                                className={
                                  verbGraded
                                    ? isCellRight
                                      ? "dict-verb-input is-correct"
                                      : "dict-verb-input is-wrong"
                                    : "dict-verb-input"
                                }
                              />
                              {verbGraded && !isCellRight ? (
                                <span className="dict-verb-correction">
                                  正確：{expected}
                                </span>
                              ) : null}
                            </td>
                          );
                        },
                      )}
                      <td className="dict-verb-meaning">{item.meaningZh}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!verbGraded ? (
            <div className="dict-revision-cta">
              <button
                type="button"
                className="button-primary"
                onClick={() => void handleGradeVerbTable()}
              >
                <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />
                <span>提交並即時批改</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* TEST MODE: VOCAB / SENTENCE                                       */}
      {/* ================================================================= */}
      {mode === "test" && !isVerbDeck ? (
        finished ? (
          <div className="dict-summary-card">
            <div className="dict-summary-hero">
              <span className="dict-summary-trophy">
                <Trophy size={28} strokeWidth={2} aria-hidden="true" />
              </span>
              <h2>模擬默書完成！</h2>
              <StarRow stars={earnedStars} />
              <p className="dict-summary-score">
                {correctCount} / {totalCount} 題正確（{scorePct}%）
              </p>
              <div className="dict-summary-xp-pills">
                <span className="dict-xp-pill">+{earnedXp} XP</span>
                {maxCombo >= 3 ? (
                  <span className="dict-combo-pill">
                    <Flame size={13} strokeWidth={2.2} aria-hidden="true" />
                    <span>最高連擊 Combo x{maxCombo}</span>
                  </span>
                ) : null}
              </div>
              <p className="dict-summary-sub">
                {results.some((r) => !r.isCorrect)
                  ? "已登入會員的星級、經驗值及錯題已自動同步至個人檔案。"
                  : "太棒了！全部題目一次過關，滿星通關！"}
              </p>
            </div>

            <div className="dict-results-list">
              {results.map((res, idx) => (
                <div
                  key={`${res.item.id}-${idx}`}
                  className={
                    res.isCorrect
                      ? "dict-result-row is-correct"
                      : "dict-result-row is-wrong"
                  }
                >
                  <div className="dict-result-icon">
                    {res.isCorrect ? (
                      <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <XCircle size={18} strokeWidth={2} aria-hidden="true" />
                    )}
                  </div>
                  <div className="dict-result-body">
                    <div className="dict-result-expected">
                      <strong>{res.expectedAnswer}</strong>
                      <button
                        type="button"
                        className="dict-inline-speak"
                        onClick={() =>
                          speech.speak(res.expectedAnswer, {
                            isSentence: res.item.itemType === "sentence",
                          })
                        }
                        aria-label="朗讀正確答案"
                      >
                        <Volume2 size={13} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                    {res.item.meaningZh ? (
                      <span className="dict-result-meaning">
                        {res.item.meaningZh}
                      </span>
                    ) : null}
                    {!res.isCorrect ? (
                      <span className="dict-result-user">
                        你的作答：{res.userAnswer}
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <div className="dict-summary-actions">
              <button
                type="button"
                className="button-primary"
                onClick={resetTest}
              >
                <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />
                <span>再測一次</span>
              </button>
              <button
                type="button"
                className="speech-btn"
                onClick={() => switchMode("revision")}
              >
                <BookOpen size={15} strokeWidth={2} aria-hidden="true" />
                <span>返回溫習模式</span>
              </button>
            </div>
          </div>
        ) : currentItem ? (
          <div className="dict-test-stage">
            <div className="dict-test-stage-top">
              <div className="dict-test-status-left">
                <span className="dict-progress-pill">
                  第 {currentIndex + 1} / {items.length} 題
                </span>
                <span className="dict-xp-live-pill">+{earnedXp} XP</span>
                {combo >= 3 ? (
                  <span className="dict-combo-pill">
                    <Flame size={13} strokeWidth={2.2} aria-hidden="true" />
                    <span>Combo x{combo}</span>
                  </span>
                ) : null}
              </div>

              <div className="dict-submode-switch">
                <button
                  type="button"
                  className={
                    testInputMode === "typing"
                      ? "dict-submode-btn is-active"
                      : "dict-submode-btn"
                  }
                  onClick={() => {
                    setTestInputMode("typing");
                    setRevealed(false);
                  }}
                >
                  <Keyboard size={14} strokeWidth={2} aria-hidden="true" />
                  <span>直接打字批改</span>
                </button>
                <button
                  type="button"
                  className={
                    testInputMode === "handwriting"
                      ? "dict-submode-btn is-active"
                      : "dict-submode-btn"
                  }
                  onClick={() => {
                    setTestInputMode("handwriting");
                    setRevealed(false);
                  }}
                >
                  <PenLine size={14} strokeWidth={2} aria-hidden="true" />
                  <span>紙筆手寫自核</span>
                </button>
              </div>
            </div>

            {feedbackBanner ? (
              <div
                key={feedbackBanner.key}
                className={
                  feedbackBanner.correct
                    ? "dict-step-toast is-correct"
                    : "dict-step-toast is-wrong"
                }
                role="status"
              >
                {feedbackBanner.correct ? (
                  <>
                    <CheckCircle2 size={15} strokeWidth={2.2} aria-hidden="true" />
                    <span>
                      上一題答對！<strong>+{feedbackBanner.xpDelta} XP</strong>
                      {feedbackBanner.comboCount >= 3
                        ? ` · 🔥 Combo x${feedbackBanner.comboCount} 連擊加成！`
                        : ""}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle size={15} strokeWidth={2.2} aria-hidden="true" />
                    <span>上一題已記下，測驗結束後可查看詳解並重溫。</span>
                  </>
                )}
              </div>
            ) : null}

            <div className="dict-audio-prompt-box">
              <button
                type="button"
                className="dict-big-play-btn"
                onClick={speakCurrent}
              >
                <Volume2 size={24} strokeWidth={2} aria-hidden="true" />
                <span>點擊播音聽題</span>
              </button>

              {currentItem.meaningZh ? (
                <p className="dict-test-hint">
                  <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
                  <span>中文提示：{currentItem.meaningZh}</span>
                </p>
              ) : null}

              {currentItem.basicWord ? (
                <p className="dict-test-hint">
                  普通字對照：<strong>{currentItem.basicWord}</strong> ➔ 請拼寫升級字
                </p>
              ) : null}
            </div>

            {testInputMode === "typing" ? (
              <div className="dict-typing-box">
                <input
                  type="text"
                  value={typedAnswer}
                  onChange={(e) => setTypedAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleSubmitTyping();
                    }
                  }}
                  placeholder={
                    currentItem.itemType === "sentence"
                      ? "聽音輸入完整英文句子，按 Enter 提交…"
                      : "聽音輸入英文串法，按 Enter 提交…"
                  }
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="dict-typing-input"
                />
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => void handleSubmitTyping()}
                >
                  <span>提交並進入下一題</span>
                  <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="dict-handwriting-box">
                {!revealed ? (
                  <>
                    <p>請先在默書簿或白紙上手寫答案，寫好後點擊下方顯示正確串法自核。</p>
                    <button
                      type="button"
                      className="button-primary"
                      onClick={() => setRevealed(true)}
                    >
                      <Eye size={15} strokeWidth={2} aria-hidden="true" />
                      <span>顯示正確答案</span>
                    </button>
                  </>
                ) : (
                  <div className="dict-revealed-answer">
                    <span className="dict-revealed-label">正確答案</span>
                    <p className="dict-revealed-text">{currentItem.prompt}</p>
                    <div className="dict-self-grade-actions">
                      <button
                        type="button"
                        className="dict-grade-btn dict-grade-btn--right"
                        onClick={() =>
                          void recordStepAndAdvance(
                            currentItem,
                            true,
                            "（紙筆自核：正確）",
                          )
                        }
                      >
                        <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />
                        <span>我寫對了 (+10 XP)</span>
                      </button>
                      <button
                        type="button"
                        className="dict-grade-btn dict-grade-btn--wrong"
                        onClick={() =>
                          void recordStepAndAdvance(
                            currentItem,
                            false,
                            "（紙筆自核：答錯）",
                          )
                        }
                      >
                        <XCircle size={16} strokeWidth={2} aria-hidden="true" />
                        <span>寫錯了，加入錯題本</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : null
      ) : null}
    </div>
  );
}

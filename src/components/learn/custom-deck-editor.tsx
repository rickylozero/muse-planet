"use client";

import { useState, type FormEvent } from "react";
import {
  Camera,
  ClipboardPaste,
  Plus,
  Save,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import {
  DECK_LEVEL_LABELS,
  type DeckCategory,
  type DeckLevel,
  type LearningDeck,
  type LearningItemType,
} from "@/lib/dictation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type DraftRow = {
  key: string;
  prompt: string;
  meaningZh: string;
  exampleSentence: string;
  verbPast: string;
  verbPp: string;
  verbIng: string;
};

function createEmptyRow(): DraftRow {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    prompt: "",
    meaningZh: "",
    exampleSentence: "",
    verbPast: "",
    verbPp: "",
    verbIng: "",
  };
}

type CustomDeckEditorProps = {
  userId: string;
  editingDeck?: LearningDeck | null;
  onSaved: (deck: LearningDeck) => void;
  onClose: () => void;
};

export function CustomDeckEditor({
  userId,
  editingDeck = null,
  onSaved,
  onClose,
}: CustomDeckEditorProps) {
  const initialCategory: DeckCategory = editingDeck?.category ?? "custom_vocab";
  const [title, setTitle] = useState(editingDeck?.title ?? "");
  const [description, setDescription] = useState(
    editingDeck?.description ?? "",
  );
  const [category, setCategory] = useState<
    "custom_vocab" | "custom_sentence" | "custom_verb"
  >(
    initialCategory === "custom_sentence" || initialCategory === "custom_verb"
      ? initialCategory
      : "custom_vocab",
  );
  const [level, setLevel] = useState<DeckLevel>(editingDeck?.level ?? "Level 1");
  const [readPunctuation, setReadPunctuation] = useState<boolean>(
    editingDeck?.readPunctuation ?? true,
  );
  const [inputMode, setInputMode] = useState<"table" | "paste">("table");
  const [pasteText, setPasteText] = useState("");
  const [rows, setRows] = useState<DraftRow[]>(() => {
    if (editingDeck && editingDeck.items.length > 0) {
      return editingDeck.items.map((item) => ({
        key: item.id,
        prompt: item.prompt,
        meaningZh: item.meaningZh,
        exampleSentence: item.exampleSentence ?? "",
        verbPast: item.verbPast ?? "",
        verbPp: item.verbPp ?? "",
        verbIng: item.verbIng ?? "",
      }));
    }
    return [createEmptyRow(), createEmptyRow(), createEmptyRow()];
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const itemType: LearningItemType =
    category === "custom_verb"
      ? "verb"
      : category === "custom_sentence"
        ? "sentence"
        : "vocab";

  const handleImportPaste = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const parsed: DraftRow[] = lines.map((line) => {
      const parts = line.split(/[,\t，|]+/).map((p) => p.trim());
      if (category === "custom_verb") {
        return {
          ...createEmptyRow(),
          prompt: parts[0] ?? "",
          verbPast: parts[1] ?? "",
          verbPp: parts[2] ?? "",
          verbIng: parts[3] ?? "",
          meaningZh: parts[4] ?? "",
        };
      }
      return {
        ...createEmptyRow(),
        prompt: parts[0] ?? "",
        meaningZh: parts[1] ?? "",
        exampleSentence: parts[2] ?? "",
      };
    });

    setRows((prev) => {
      const nonEmpty = prev.filter((r) => r.prompt.trim().length > 0);
      return [...nonEmpty, ...parsed];
    });
    setPasteText("");
    setInputMode("table");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg("請填寫默書清單名稱（例如：小四英文 Unit 5 默書）。");
      return;
    }

    const validRows = rows.filter((r) => r.prompt.trim().length > 0);
    if (validRows.length === 0) {
      setErrorMsg("請至少輸入 1 個英文詞語、句子或動詞題目。");
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg("無法連線至資料庫，請稍後再試。");
      return;
    }

    setSaving(true);
    try {
      let deckId = editingDeck?.id ?? "";

      if (editingDeck) {
        const { error: updateErr } = await supabase
          .from("learning_decks")
          .update({
            title: trimmedTitle,
            description: description.trim(),
            category,
            level,
            read_punctuation: readPunctuation,
          })
          .eq("id", editingDeck.id)
          .eq("owner_id", userId);
        if (updateErr) throw updateErr;

        const { error: delErr } = await supabase
          .from("learning_items")
          .delete()
          .eq("deck_id", editingDeck.id);
        if (delErr) throw delErr;
      } else {
        const { data: insertedDeck, error: insertErr } = await supabase
          .from("learning_decks")
          .insert({
            owner_id: userId,
            source_type: "custom",
            category,
            level,
            title: trimmedTitle,
            description: description.trim(),
            is_free_preview: false,
            read_punctuation: readPunctuation,
          })
          .select("id,created_at")
          .single();

        if (insertErr || !insertedDeck) throw insertErr;
        deckId = insertedDeck.id;
      }

      const itemPayload = validRows.map((row, idx) => ({
        deck_id: deckId,
        item_type: itemType,
        prompt: row.prompt.trim(),
        meaning_zh: row.meaningZh.trim(),
        example_sentence: row.exampleSentence.trim() || null,
        verb_past:
          itemType === "verb" ? row.verbPast.trim() || null : null,
        verb_pp: itemType === "verb" ? row.verbPp.trim() || null : null,
        verb_ing: itemType === "verb" ? row.verbIng.trim() || null : null,
        sort_order: idx + 1,
      }));

      const { data: insertedItems, error: itemsErr } = await supabase
        .from("learning_items")
        .insert(itemPayload)
        .select(
          "id,deck_id,item_type,prompt,basic_word,meaning_zh,example_sentence,verb_past,verb_pp,verb_ing,sort_order",
        );

      if (itemsErr) throw itemsErr;

      const savedDeck: LearningDeck = {
        id: deckId,
        ownerId: userId,
        sourceType: "custom",
        category,
        level,
        title: trimmedTitle,
        description: description.trim(),
        isFreePreview: false,
        readPunctuation,
        ruleTag: null,
        ruleTip: null,
        groupKey: null,
        groupTitle: null,
        sortOrder: 0,
        createdAt: editingDeck?.createdAt ?? new Date().toISOString(),
        items: (insertedItems ?? []).map((it) => ({
          id: it.id,
          deckId: it.deck_id,
          itemType: it.item_type,
          prompt: it.prompt,
          basicWord: it.basic_word,
          meaningZh: it.meaning_zh ?? "",
          exampleSentence: it.example_sentence,
          verbPast: it.verb_past,
          verbPp: it.verb_pp,
          verbIng: it.verb_ing,
          sortOrder: it.sort_order ?? 0,
        })),
      };

      onSaved(savedDeck);
    } catch (err) {
      console.error("[dictation] save custom deck failed", err);
      setErrorMsg("儲存清單失敗，請稍後再試。");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={editingDeck ? "編輯自訂默書庫" : "建立自訂默書庫"}
      onClick={onClose}
    >
      <div
        className="dict-editor-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dict-editor-header">
          <div>
            <p className="school-section-kicker">CUSTOM DICTATION DECK</p>
            <h2>{editingDeck ? "編輯自訂默書庫" : "建立我的自訂默書庫"}</h2>
          </div>
          <button
            type="button"
            className="auth-modal-close"
            onClick={onClose}
            aria-label="關閉視窗"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Phase 2B Teaser Button */}
        <div className="dict-ocr-teaser">
          <button
            type="button"
            disabled
            className="dict-ocr-teaser-btn"
            title="Phase 2B 功能開發中"
          >
            <Camera size={15} strokeWidth={2} aria-hidden="true" />
            <span>影相／上傳默書紙（AI 自動辨識・即將推出）</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="dict-editor-form">
          {errorMsg ? (
            <div className="auth-alert auth-alert--error" role="alert">
              {errorMsg}
            </div>
          ) : null}

          <div className="dict-editor-meta-grid">
            <label className="dict-field dict-field--wide">
              <span>清單名稱 *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：小四下學期 Unit 5 默書詞語"
                className="dict-input"
              />
            </label>

            <label className="dict-field">
              <span>題目類型</span>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as
                      | "custom_vocab"
                      | "custom_sentence"
                      | "custom_verb",
                  )
                }
                className="dict-input"
              >
                <option value="custom_vocab">詞語默書（Vocab）</option>
                <option value="custom_sentence">句子默書（Sentence）</option>
                <option value="custom_verb">動詞表（Verb Table）</option>
              </select>
            </label>

            <label className="dict-field">
              <span>難度等級</span>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as DeckLevel)}
                className="dict-input"
              >
                {(Object.keys(DECK_LEVEL_LABELS) as DeckLevel[]).map((lv) => (
                  <option key={lv} value={lv}>
                    {DECK_LEVEL_LABELS[lv]}
                  </option>
                ))}
              </select>
            </label>

            <label className="dict-field dict-field--wide">
              <span>備註說明（選填）</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="例如：逢星期三英文默書範圍"
                className="dict-input"
              />
            </label>

            {category === "custom_sentence" ? (
              <label className="dict-punct-option dict-field--wide">
                <input
                  type="checkbox"
                  checked={readPunctuation}
                  onChange={(e) => setReadPunctuation(e.target.checked)}
                />
                <span>
                  <strong>
                    默書時讀出標點符號（Comma / Full stop / Question mark）
                  </strong>
                  <small>
                    開啟後朗讀句子時會自動讀出逗號、句號、問號與感嘆號，模擬香港學校英文句子默書，亦可於播放器隨時切換。
                  </small>
                </span>
              </label>
            ) : null}
          </div>

          {/* Input Mode Switcher */}
          <div className="dict-editor-mode-bar">
            <div className="dict-mode-tabs">
              <button
                type="button"
                className={
                  inputMode === "table"
                    ? "dict-mode-tab is-active"
                    : "dict-mode-tab"
                }
                onClick={() => setInputMode("table")}
              >
                <Table2 size={14} strokeWidth={2} aria-hidden="true" />
                <span>表格輸入（{rows.length} 行）</span>
              </button>
              <button
                type="button"
                className={
                  inputMode === "paste"
                    ? "dict-mode-tab is-active"
                    : "dict-mode-tab"
                }
                onClick={() => setInputMode("paste")}
              >
                <ClipboardPaste size={14} strokeWidth={2} aria-hidden="true" />
                <span>多行快速貼上</span>
              </button>
            </div>
          </div>

          {inputMode === "paste" ? (
            <div className="dict-paste-panel">
              <p className="dict-paste-hint">
                {category === "custom_verb"
                  ? "每行輸入一組動詞，以逗號分隔：原式, 過去式, 過去分詞, -ing, 中文意思（例：go, went, gone, going, 去）"
                  : "每行輸入一題，以逗號分隔：英文詞語或句子, 中文意思（例：environment, 環境）"}
              </p>
              <textarea
                rows={6}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={
                  category === "custom_verb"
                    ? "go, went, gone, going, 去\nwrite, wrote, written, writing, 寫作"
                    : "environment, 環境\nnecessary, 必須的\nWednesday, 星期三"
                }
                className="dict-textarea"
              />
              <button
                type="button"
                onClick={handleImportPaste}
                className="speech-btn speech-btn--primary"
              >
                <Plus size={14} strokeWidth={2} aria-hidden="true" />
                <span>解析並加入下方表格</span>
              </button>
            </div>
          ) : (
            <div className="dict-rows-list">
              {rows.map((row, idx) => (
                <div key={row.key} className="dict-row-card">
                  <span className="dict-row-num">{idx + 1}</span>
                  <div className="dict-row-fields">
                    <input
                      type="text"
                      value={row.prompt}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.key === row.key
                              ? { ...r, prompt: e.target.value }
                              : r,
                          ),
                        )
                      }
                      placeholder={
                        category === "custom_verb"
                          ? "Base（原式）"
                          : category === "custom_sentence"
                            ? "英文句子"
                            : "英文詞語"
                      }
                      className="dict-input"
                    />
                    {category === "custom_verb" ? (
                      <>
                        <input
                          type="text"
                          value={row.verbPast}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r) =>
                                r.key === row.key
                                  ? { ...r, verbPast: e.target.value }
                                  : r,
                              ),
                            )
                          }
                          placeholder="Past（過去式）"
                          className="dict-input"
                        />
                        <input
                          type="text"
                          value={row.verbPp}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r) =>
                                r.key === row.key
                                  ? { ...r, verbPp: e.target.value }
                                  : r,
                              ),
                            )
                          }
                          placeholder="PP（過去分詞）"
                          className="dict-input"
                        />
                        <input
                          type="text"
                          value={row.verbIng}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r) =>
                                r.key === row.key
                                  ? { ...r, verbIng: e.target.value }
                                  : r,
                              ),
                            )
                          }
                          placeholder="-ing（進行式）"
                          className="dict-input"
                        />
                      </>
                    ) : null}
                    <input
                      type="text"
                      value={row.meaningZh}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.key === row.key
                              ? { ...r, meaningZh: e.target.value }
                              : r,
                          ),
                        )
                      }
                      placeholder="中文意思／提示"
                      className="dict-input"
                    />
                  </div>
                  <button
                    type="button"
                    className="dict-row-del"
                    onClick={() =>
                      setRows((prev) =>
                        prev.length > 1
                          ? prev.filter((r) => r.key !== row.key)
                          : prev,
                      )
                    }
                    aria-label="刪除此行"
                  >
                    <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              ))}

              <button
                type="button"
                className="dict-add-row-btn"
                onClick={() => setRows((prev) => [...prev, createEmptyRow()])}
              >
                <Plus size={15} strokeWidth={2} aria-hidden="true" />
                <span>新增一題</span>
              </button>
            </div>
          )}

          <div className="dict-editor-footer">
            <button
              type="button"
              className="speech-btn"
              onClick={onClose}
              disabled={saving}
            >
              取消
            </button>
            <button
              type="submit"
              className="button-primary"
              disabled={saving}
            >
              <Save size={15} strokeWidth={2} aria-hidden="true" />
              <span>{saving ? "儲存中…" : "儲存默書庫"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

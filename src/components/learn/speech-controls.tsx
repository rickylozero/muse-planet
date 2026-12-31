"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Headphones,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  SPEECH_RATES,
  expandPunctuationForSpeech,
} from "@/lib/dictation";

export type AccentGroupKey = "UK" | "US" | "AU" | "IE" | "OTHER";

export type VoiceOption = {
  uri: string;
  label: string;
  accent: AccentGroupKey;
  qualityScore: number;
  voice: SpeechSynthesisVoice;
};

const ACCENT_GROUP_META: ReadonlyArray<{
  key: AccentGroupKey;
  groupLabel: string;
  tag: string;
}> = [
  { key: "UK", groupLabel: "英式英語（UK）", tag: "[UK 英式]" },
  { key: "US", groupLabel: "美式英語（US）", tag: "[US 美式]" },
  { key: "AU", groupLabel: "澳式英語（AU）", tag: "[AU 澳式]" },
  { key: "IE", groupLabel: "愛爾蘭英語（IE）", tag: "[IE 愛爾蘭]" },
  { key: "OTHER", groupLabel: "其他英語口音", tag: "[EN 英語]" },
];

const HIGH_NATURALNESS_HINTS = [
  "natural",
  "google",
  "enhanced",
  "premium",
  "siri",
  "daniel",
  "samantha",
  "serena",
  "martha",
  "arthur",
  "karen",
  "moira",
  "libby",
  "sonia",
  "ryan",
  "aria",
  "jenny",
];

const MALE_HINTS = [
  "daniel",
  "arthur",
  "oliver",
  "george",
  "ryan",
  "male",
  "alex",
  "aaron",
  "david",
  "mark",
  "guy",
  "fred",
  "tom",
  "james",
  "nathan",
  "lee",
  "gordon",
  "rishi",
];

const FEMALE_HINTS = [
  "martha",
  "serena",
  "kate",
  "libby",
  "sonia",
  "hazel",
  "female",
  "samantha",
  "victoria",
  "karen",
  "moira",
  "allison",
  "ava",
  "aria",
  "jenny",
  "zira",
  "susan",
  "tessa",
  "fiona",
  "veena",
];

function detectAccentGroup(lang: string): AccentGroupKey {
  const lower = lang.toLowerCase();
  if (lower.includes("gb") || lower.includes("uk")) return "UK";
  if (lower.includes("us")) return "US";
  if (lower.includes("au")) return "AU";
  if (lower.includes("ie")) return "IE";
  return "OTHER";
}

function getAccentTag(accent: AccentGroupKey): string {
  return (
    ACCENT_GROUP_META.find((g) => g.key === accent)?.tag ?? "[EN 英語]"
  );
}

function computeQualityScore(voice: SpeechSynthesisVoice): number {
  const lower = voice.name.toLowerCase();
  let score = 0;

  if (lower.includes("natural")) score += 50;
  if (lower.includes("google")) score += 45;
  if (lower.includes("enhanced") || lower.includes("premium")) score += 42;
  if (lower.includes("siri")) score += 40;
  if (lower.includes("daniel") || lower.includes("samantha")) score += 35;

  if (HIGH_NATURALNESS_HINTS.some((hint) => lower.includes(hint))) {
    score += 15;
  }

  // Prefer remote high-quality neural voices slightly over robotic legacy ones when named Natural/Google
  if (!voice.localService && (lower.includes("google") || lower.includes("natural"))) {
    score += 10;
  }

  return score;
}

function classifyVoice(voice: SpeechSynthesisVoice): VoiceOption | null {
  const lang = (voice.lang || "").trim();
  if (!lang.toLowerCase().startsWith("en")) return null;

  const accent = detectAccentGroup(lang);
  const lowerName = voice.name.toLowerCase();

  let genderTag = "";
  if (MALE_HINTS.some((h) => lowerName.includes(h))) {
    genderTag = " 男聲";
  } else if (FEMALE_HINTS.some((h) => lowerName.includes(h))) {
    genderTag = " 女聲";
  }

  const cleanName = voice.name
    .replace(/^Microsoft\s+/i, "")
    .replace(/^Google\s+/i, "Google ")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const regionSuffix =
    accent === "OTHER" && lang.length > 2 ? ` (${lang})` : "";

  return {
    uri: voice.voiceURI,
    label: `${getAccentTag(accent)}${genderTag} · ${cleanName}${regionSuffix}`,
    accent,
    qualityScore: computeQualityScore(voice),
    voice,
  };
}

export function useDictationSpeech(initialReadPunctuation = true) {
  const [supported] = useState(
    () => typeof window !== "undefined" && "speechSynthesis" in window,
  );
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>("");
  const [rate, setRate] = useState<number>(0.8);
  const [readPunctuation, setReadPunctuation] = useState<boolean>(
    initialReadPunctuation,
  );
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const accentOrder: Record<AccentGroupKey, number> = {
      UK: 0,
      US: 1,
      AU: 2,
      IE: 3,
      OTHER: 4,
    };

    const loadVoices = () => {
      const rawVoices = synth.getVoices();
      if (!rawVoices || rawVoices.length === 0) return;

      const seenUris = new Set<string>();
      const filtered: VoiceOption[] = [];

      for (const raw of rawVoices) {
        if (seenUris.has(raw.voiceURI)) continue;
        const opt = classifyVoice(raw);
        if (!opt) continue;
        seenUris.add(raw.voiceURI);
        filtered.push(opt);
      }

      filtered.sort((a, b) => {
        if (a.accent !== b.accent) {
          return accentOrder[a.accent] - accentOrder[b.accent];
        }
        if (a.qualityScore !== b.qualityScore) {
          return b.qualityScore - a.qualityScore;
        }
        return a.label.localeCompare(b.label);
      });

      setVoices(filtered);
      setSelectedVoiceUri((prev) => {
        if (prev && filtered.some((v) => v.uri === prev)) return prev;
        // Prefer highest-quality UK voice first, otherwise highest-quality voice overall
        const bestOverall = [...filtered].sort((a, b) => {
          if (b.qualityScore !== a.qualityScore) {
            return b.qualityScore - a.qualityScore;
          }
          return accentOrder[a.accent] - accentOrder[b.accent];
        })[0];
        return bestOverall?.uri ?? filtered[0]?.uri ?? "";
      });
    };

    loadVoices();

    // Listen via both onvoiceschanged and addEventListener for Chrome/Safari/Edge compatibility
    const prevHandler = synth.onvoiceschanged;
    synth.onvoiceschanged = () => {
      loadVoices();
    };
    synth.addEventListener?.("voiceschanged", loadVoices);

    // Fallback retries for Safari / iOS where getVoices() populates asynchronously
    const retryShort = window.setTimeout(loadVoices, 250);
    const retryLong = window.setTimeout(loadVoices, 900);

    return () => {
      window.clearTimeout(retryShort);
      window.clearTimeout(retryLong);
      synth.removeEventListener?.("voiceschanged", loadVoices);
      synth.onvoiceschanged = prevHandler ?? null;
      synth.cancel();
    };
  }, [supported]);

  const activeVoice = useMemo(
    () => voices.find((v) => v.uri === selectedVoiceUri)?.voice ?? null,
    [voices, selectedVoiceUri],
  );

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
  }, [supported]);

  const speak = useCallback(
    (text: string, options?: { isSentence?: boolean }) => {
      if (!supported || !text.trim()) return;
      const synth = window.speechSynthesis;
      synth.cancel();

      const spokenText =
        options?.isSentence && readPunctuation
          ? expandPunctuationForSpeech(text)
          : text;

      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.rate = rate;
      utterance.lang = activeVoice?.lang || "en-GB";
      if (activeVoice) {
        utterance.voice = activeVoice;
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
        setIsPaused(false);
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        setIsPaused(false);
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setIsPaused(false);
      };

      synth.speak(utterance);
    },
    [supported, rate, readPunctuation, activeVoice],
  );

  const togglePause = useCallback(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    if (!isSpeaking) return;
    if (isPaused) {
      synth.resume();
      setIsPaused(false);
    } else {
      synth.pause();
      setIsPaused(true);
    }
  }, [supported, isSpeaking, isPaused]);

  return {
    supported,
    voices,
    selectedVoiceUri,
    setSelectedVoiceUri,
    rate,
    setRate,
    readPunctuation,
    setReadPunctuation,
    isSpeaking,
    isPaused,
    speak,
    stop,
    togglePause,
  };
}

type SpeechControlsProps = {
  speech: ReturnType<typeof useDictationSpeech>;
  showPunctuationToggle?: boolean;
  onPlayCurrent?: () => void;
  onReplayCurrent?: () => void;
  onNext?: () => void;
  hasNext?: boolean;
};

export function SpeechControls({
  speech,
  showPunctuationToggle = false,
  onPlayCurrent,
  onReplayCurrent,
  onNext,
  hasNext = false,
}: SpeechControlsProps) {
  const groupedVoices = useMemo(() => {
    return ACCENT_GROUP_META.map((group) => ({
      ...group,
      options: speech.voices.filter((v) => v.accent === group.key),
    })).filter((g) => g.options.length > 0);
  }, [speech.voices]);

  if (!speech.supported) {
    return (
      <div className="speech-unsupported" role="note">
        <VolumeX size={16} strokeWidth={2} aria-hidden="true" />
        <span>
          此瀏覽器暫不支援內置語音朗讀，建議使用 Chrome、Safari 或 Edge 以獲得完整聽寫體驗。
        </span>
      </div>
    );
  }

  return (
    <div className="speech-controls-bar" aria-label="語音朗讀設定與控制">
      <div className="speech-controls-settings">
        <div className="speech-control-field">
          <label htmlFor="dictation-voice-select" className="speech-control-label">
            <Volume2 size={13} strokeWidth={2} aria-hidden="true" />
            <span>聲線{speech.voices.length > 0 ? `（${speech.voices.length}）` : ""}</span>
          </label>
          <select
            id="dictation-voice-select"
            value={speech.selectedVoiceUri}
            onChange={(e) => speech.setSelectedVoiceUri(e.target.value)}
            className="speech-select"
            aria-label="選擇英語朗讀聲線"
          >
            {groupedVoices.length === 0 ? (
              <option value="">系統預設英語聲線</option>
            ) : (
              groupedVoices.map((group) => (
                <optgroup key={group.key} label={group.groupLabel}>
                  {group.options.map((v) => (
                    <option key={v.uri} value={v.uri}>
                      {v.label}
                    </option>
                  ))}
                </optgroup>
              ))
            )}
          </select>

          <button
            type="button"
            className="speech-btn speech-btn--sample"
            onClick={() =>
              speech.speak(
                "Good morning! Let us practise English dictation together.",
              )
            }
            title="試聽目前所選英語聲線與語速"
          >
            <Headphones size={13} strokeWidth={2.1} aria-hidden="true" />
            <span>試聽聲線</span>
          </button>
        </div>

        <div className="speech-control-field">
          <span className="speech-control-label">語速</span>
          <div className="speech-rate-pills" role="group" aria-label="選擇語速">
            {SPEECH_RATES.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => speech.setRate(opt.value)}
                className={
                  speech.rate === opt.value
                    ? "speech-rate-pill is-active"
                    : "speech-rate-pill"
                }
                title={opt.label}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>
        </div>

        {showPunctuationToggle ? (
          <label className="speech-punct-toggle">
            <input
              type="checkbox"
              checked={speech.readPunctuation}
              onChange={(e) => speech.setReadPunctuation(e.target.checked)}
            />
            <span>讀出標點（Comma / Full stop / Question mark）</span>
          </label>
        ) : null}
      </div>

      {onPlayCurrent ? (
        <div className="speech-playback-actions">
          <button
            type="button"
            className="speech-btn speech-btn--primary"
            onClick={onPlayCurrent}
          >
            <Play size={14} strokeWidth={2.2} aria-hidden="true" />
            <span>播放題目</span>
          </button>

          {onReplayCurrent ? (
            <button
              type="button"
              className="speech-btn"
              onClick={onReplayCurrent}
            >
              <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
              <span>重播</span>
            </button>
          ) : null}

          <button
            type="button"
            className="speech-btn"
            disabled={!speech.isSpeaking}
            onClick={speech.togglePause}
          >
            <Pause size={14} strokeWidth={2} aria-hidden="true" />
            <span>{speech.isPaused ? "繼續" : "暫停"}</span>
          </button>

          {onNext ? (
            <button
              type="button"
              className="speech-btn"
              disabled={!hasNext}
              onClick={onNext}
            >
              <span>下一題</span>
              <SkipForward size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

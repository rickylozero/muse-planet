"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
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

export type VoiceOption = {
  uri: string;
  label: string;
  accent: "UK" | "US" | "EN";
  voice: SpeechSynthesisVoice;
};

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
];

function classifyVoice(voice: SpeechSynthesisVoice): VoiceOption | null {
  const lang = (voice.lang || "").toLowerCase();
  if (!lang.startsWith("en")) return null;

  let accent: "UK" | "US" | "EN" = "EN";
  if (lang.includes("gb") || lang.includes("uk")) {
    accent = "UK";
  } else if (lang.includes("us")) {
    accent = "US";
  } else {
    return null;
  }

  const lowerName = voice.name.toLowerCase();
  let genderTag = "";
  if (MALE_HINTS.some((h) => lowerName.includes(h))) {
    genderTag = "・男聲";
  } else if (FEMALE_HINTS.some((h) => lowerName.includes(h))) {
    genderTag = "・女聲";
  }

  const accentLabel = accent === "UK" ? "英式 UK" : "美式 US";
  const cleanName = voice.name
    .replace(/Microsoft\s+/i, "")
    .replace(/Google\s+/i, "")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .trim();

  return {
    uri: voice.voiceURI,
    label: `${accentLabel}${genderTag} · ${cleanName}`,
    accent,
    voice,
  };
}

export function useDictationSpeech() {
  const [supported] = useState(
    () => typeof window !== "undefined" && "speechSynthesis" in window,
  );
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>("");
  const [rate, setRate] = useState<number>(0.8);
  const [readPunctuation, setReadPunctuation] = useState<boolean>(true);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;

    const loadVoices = () => {
      const rawVoices = synth.getVoices();
      const filtered = rawVoices
        .map(classifyVoice)
        .filter((v): v is VoiceOption => v !== null)
        .sort((a, b) => {
          if (a.accent !== b.accent) {
            return a.accent === "UK" ? -1 : 1;
          }
          return a.label.localeCompare(b.label);
        });

      setVoices(filtered);
      setSelectedVoiceUri((prev) => {
        if (prev && filtered.some((v) => v.uri === prev)) return prev;
        return filtered[0]?.uri ?? "";
      });
    };

    loadVoices();
    synth.addEventListener?.("voiceschanged", loadVoices);
    return () => {
      synth.removeEventListener?.("voiceschanged", loadVoices);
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
        <label className="speech-control-field">
          <span className="speech-control-label">
            <Volume2 size={13} strokeWidth={2} aria-hidden="true" />
            <span>聲線</span>
          </span>
          <select
            value={speech.selectedVoiceUri}
            onChange={(e) => speech.setSelectedVoiceUri(e.target.value)}
            className="speech-select"
            aria-label="選擇英語朗讀聲線"
          >
            {speech.voices.length === 0 ? (
              <option value="">系統預設英語聲線</option>
            ) : (
              speech.voices.map((v) => (
                <option key={v.uri} value={v.uri}>
                  {v.label}
                </option>
              ))
            )}
          </select>
        </label>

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
            <span>讀出標點（Comma / Full stop）</span>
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

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { toast } from "sonner";

interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
}

const LANGS = [
  ["ar-JO", "عربي"],
  ["en-US", "EN"],
] as const;

/** Speech-to-text in the browser: spoken words are appended to the prompt as the user talks. */
export function VoiceInput({ onText, disabled }: { onText: (text: string) => void; disabled?: boolean }) {
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState<string>("ar-JO");
  const recRef = useRef<RecognitionLike | null>(null);

  useEffect(() => () => recRef.current?.stop(), []);

  const toggle = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      toast.error("Voice input isn't supported in this browser. Try Chrome or Edge.");
      return;
    }
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result?.isFinal && result[0]) onText(result[0].transcript.trim());
      }
    };
    rec.onerror = (event) => {
      if (event.error === "not-allowed") toast.error("Allow microphone access to talk to the AI.");
      else if (event.error !== "no-speech" && event.error !== "aborted") toast.error("Voice input stopped");
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  };

  return (
    <div className="flex items-center">
      <button
        type="button"
        disabled={disabled}
        onClick={toggle}
        title={listening ? "Stop listening" : "Speak your request"}
        aria-label={listening ? "Stop listening" : "Speak your request"}
        aria-pressed={listening}
        className={`prompt-icon relative ${listening ? "bg-destructive text-destructive-foreground" : ""}`}
      >
        {listening && <span className="absolute inset-0 animate-ping rounded-lg bg-destructive/40" />}
        {listening ? <MicOff className="relative size-4" /> : <Mic className="size-4" />}
      </button>
      <button
        type="button"
        disabled={listening}
        onClick={() => setLang((current) => (current === "ar-JO" ? "en-US" : "ar-JO"))}
        title="Voice language"
        aria-label="Voice language"
        className="pl-0.5 pr-1.5 text-[10px] font-semibold text-muted-foreground hover:text-foreground disabled:opacity-50"
      >
        {LANGS.find(([id]) => id === lang)?.[1]}
      </button>
    </div>
  );
}

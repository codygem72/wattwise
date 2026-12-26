export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

export interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message?: string;
}

export interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onerror:
    | ((
        this: SpeechRecognitionInstance,
        ev: SpeechRecognitionErrorEventLike,
      ) => void)
    | null;
  onresult:
    | ((
        this: SpeechRecognitionInstance,
        ev: SpeechRecognitionEventLike,
      ) => void)
    | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export interface VoiceCapabilities {
  recognitionSupported: boolean;
  synthesisSupported: boolean;
}

/**
 * Safely retrieves the browser's SpeechRecognition constructor, if supported.
 */
export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

/**
 * Checks whether browser Speech Synthesis is supported.
 */
export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return (
    "speechSynthesis" in window &&
    typeof window.speechSynthesis?.speak === "function" &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

/**
 * Feature-detects speech recognition and synthesis safely without requesting permissions.
 */
export function detectVoiceCapabilities(): VoiceCapabilities {
  return {
    recognitionSupported: getSpeechRecognitionConstructor() !== null,
    synthesisSupported: isSpeechSynthesisSupported(),
  };
}

/**
 * Maps Web Speech API error codes to clear, actionable user-facing messages.
 */
export function mapSpeechErrorMessage(errorCode: string): string {
  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Allow microphone access in your browser settings or type your question below.";
    case "no-speech":
      return "No speech was detected. Try speaking closer to your microphone or type your question.";
    case "audio-capture":
      return "No microphone was found on this device. You can continue using text chat.";
    case "network":
      return "Speech recognition encountered a network error. Please try again or use text chat.";
    case "aborted":
      return "Voice input stopped.";
    default:
      return "Voice input could not complete. Text chat remains available.";
  }
}

/**
 * Cleans lightweight Markdown syntax so spoken playback sounds natural.
 */
export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, " ")
    .trim();
}

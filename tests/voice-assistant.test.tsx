import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssistantWorkspace } from "@/components/assistant/assistant-workspace";
import { ToastProvider } from "@/components/ui/toast";
import {
  detectVoiceCapabilities,
  mapSpeechErrorMessage,
  stripMarkdownForSpeech,
} from "@/lib/voice/speech-support";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  const win = window as unknown as Record<string, unknown>;
  delete win.SpeechRecognition;
  delete win.webkitSpeechRecognition;
  delete win.speechSynthesis;
  delete win.SpeechSynthesisUtterance;
});

describe("Voice assistant feature detection and graceful fallbacks", () => {
  it("detects voice support accurately and maps speech errors + markdown cleanup", () => {
    expect(detectVoiceCapabilities()).toEqual({
      recognitionSupported: false,
      synthesisSupported: false,
    });

    expect(mapSpeechErrorMessage("not-allowed")).toMatch(/permission was denied/i);
    expect(mapSpeechErrorMessage("no-speech")).toMatch(/no speech/i);
    expect(stripMarkdownForSpeech("**300 kWh** used.\n\n- Tip 1")).toBe(
      "300 kWh used. Tip 1",
    );
  });

  it("keeps text chat fully usable when browser speech APIs are unsupported", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          reply: {
            answer: "Your verified usage is 300 kWh.",
            caveats: [],
            referencedPeriods: [],
            model: "llama-3.3-70b-versatile",
            provider: "groq",
          },
          userMessageId: "u1",
          assistantMessageId: "a1",
        }),
        { status: 200 },
      ),
    );

    render(
      <ToastProvider>
        <AssistantWorkspace initialMessages={[]} aiConfigured />
      </ToastProvider>,
    );

    expect(
      screen.getByText(/voice input unsupported in this browser — text chat ready/i),
    ).toBeInTheDocument();

    const input = screen.getByLabelText(/ask a question/i);
    fireEvent.change(input, { target: { value: "Summarize my bills" } });
    fireEvent.click(screen.getByRole("button", { name: /ask assistant/i }));

    await waitFor(() => {
      expect(
        screen.getByText("Your verified usage is 300 kWh."),
      ).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("supports microphone click, editable transcript, permission denial, and speech synthesis playback", async () => {
    const instances: Array<{
      onstart: (() => void) | null;
      onend: (() => void) | null;
      onerror: ((ev: { error: string }) => void) | null;
      onresult:
        | ((ev: {
            results: Array<Array<{ transcript: string }>>;
          }) => void)
        | null;
      start: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
      abort: ReturnType<typeof vi.fn>;
    }> = [];

    class MockSpeechRecognition {
      continuous = false;
      interimResults = false;
      lang = "en-US";
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((ev: { error: string }) => void) | null = null;
      onresult:
        | ((ev: { results: Array<Array<{ transcript: string }>> }) => void)
        | null = null;
      start = vi.fn(() => {
        this.onstart?.();
      });
      stop = vi.fn(() => {
        this.onend?.();
      });
      abort = vi.fn();

      constructor() {
        instances.push(this);
      }
    }

    const speakMock = vi.fn();
    const cancelMock = vi.fn();

    class MockUtterance {
      text: string;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    const win = window as unknown as Record<string, unknown>;
    win.webkitSpeechRecognition = MockSpeechRecognition;
    win.speechSynthesis = {
      speak: speakMock,
      cancel: cancelMock,
    };
    win.SpeechSynthesisUtterance = MockUtterance;

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          reply: {
            answer: "Your January daily average was 10 kWh/day.",
            caveats: [],
            referencedPeriods: [],
            model: "llama-3.3-70b-versatile",
            provider: "groq",
          },
          userMessageId: "u1",
          assistantMessageId: "a1",
        }),
        { status: 200 },
      ),
    );

    render(
      <ToastProvider>
        <AssistantWorkspace initialMessages={[]} aiConfigured />
      </ToastProvider>,
    );

    // 1. Click mic -> listening state
    const micBtn = screen.getByRole("button", { name: /start voice input/i });
    fireEvent.click(micBtn);
    expect(
      screen.getByText(/listening — speak now, edit transcript before sending/i),
    ).toBeInTheDocument();

    // 2. Receive speech result into editable transcript
    const rec = instances[0];
    act(() => {
      rec.onresult?.({
        results: [[{ transcript: "What was my January usage" }]],
      });
    });

    const input = screen.getByLabelText(/transcript \(editable before sending\)/i);
    expect(input).toHaveValue("What was my January usage");

    // Stop listening & edit transcript before submitting
    fireEvent.click(screen.getByRole("button", { name: /stop listening/i }));
    fireEvent.change(input, {
      target: { value: "What was my January daily usage?" },
    });

    // Enable spoken replies & submit
    fireEvent.click(screen.getByRole("button", { name: /spoken replies: off/i }));
    fireEvent.click(screen.getByRole("button", { name: /ask assistant/i }));

    await waitFor(() => {
      expect(
        screen.getByText("Your January daily average was 10 kWh/day."),
      ).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(speakMock).toHaveBeenCalledTimes(1);

    // Stop speaking control works
    fireEvent.click(screen.getByRole("button", { name: /^stop speaking$/i }));
    expect(cancelMock).toHaveBeenCalled();

    // 3. Permission denied error keeps text chat usable
    fireEvent.click(screen.getByRole("button", { name: /start voice input/i }));
    const rec2 = instances[1];
    act(() => {
      rec2.onerror?.({ error: "not-allowed" });
      rec2.onend?.();
    });
    expect(
      await screen.findByText(/microphone permission was denied/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/ask a question/i)).toBeEnabled();
  });
});

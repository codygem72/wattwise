"use client";

import * as React from "react";
import { ArrowRight, Check, ClipboardPaste, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

export type DominoOtpStatus = "idle" | "checking" | "success" | "error";

export interface DominoOtpProps {
  email: string;
  length?: number;
  status: DominoOtpStatus;
  errorMessage?: string | null;
  failedCode?: string | null;
  resendSeconds?: number;
  onComplete: (code: string) => void | Promise<void>;
  onResend?: () => void | Promise<void>;
  onBack?: () => void;
  onContinueSuccess?: () => void;
}

function formatCodeWithGap(code: string): string {
  const clean = code.replace(/\D/g, "").slice(0, 6);
  if (clean.length <= 3) return clean;
  return `${clean.slice(0, 3)} ${clean.slice(3)}`;
}

export function DominoOtp({
  email,
  length = 6,
  status,
  errorMessage,
  failedCode,
  resendSeconds = 30,
  onComplete,
  onResend,
  onBack,
  onContinueSuccess,
}: DominoOtpProps) {
  const [code, setCode] = React.useState("");
  const [countdown, setCountdown] = React.useState(resendSeconds);
  const [showVerifiedPill, setShowVerifiedPill] = React.useState(false);
  const [isFocused, setIsFocused] = React.useState(true);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    inputRef.current?.focus();
  }, []);

  React.useEffect(() => {
    if (countdown <= 0) return;
    const id = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [countdown]);

  React.useEffect(() => {
    if (status !== "success") return;
    const timer = window.setTimeout(() => {
      setShowVerifiedPill(true);
    }, 620);
    return () => window.clearTimeout(timer);
  }, [status]);

  React.useEffect(() => {
    if (status === "error") {
      const timer = window.setTimeout(() => {
        setCode("");
        inputRef.current?.focus();
      }, 680);
      return () => window.clearTimeout(timer);
    }
  }, [status]);

  const submitIfReady = React.useCallback(
    (next: string) => {
      if (next.length === length && status !== "checking" && status !== "success") {
        void onComplete(next);
      }
    },
    [length, onComplete, status],
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (status === "checking" || status === "success") return;
    const digits = e.target.value.replace(/\D/g, "").slice(0, length);
    setCode(digits);
    submitIfReady(digits);
  };

  const handlePasteClick = async () => {
    if (status === "checking" || status === "success") return;
    try {
      const text = await navigator.clipboard.readText();
      const digits = text.replace(/\D/g, "").slice(0, length);
      if (digits.length > 0) {
        setCode(digits);
        submitIfReady(digits);
        inputRef.current?.focus();
      }
    } catch {
      inputRef.current?.focus();
    }
  };

  const handleResendClick = async () => {
    if (countdown > 0 || !onResend) return;
    setCode("");
    setCountdown(resendSeconds);
    await onResend();
    inputRef.current?.focus();
  };

  const activeIndex = Math.min(code.length, length - 1);
  const formattedCountdown = `0:${String(countdown).padStart(2, "0")}`;

  return (
    <div className="space-y-6">
      <style>{`
        @keyframes domino-pendulum-wind {
          0% { transform: rotate(0deg); }
          35% { transform: rotate(24deg); }
          100% { transform: rotate(-32deg); }
        }
        @keyframes domino-digit-pop {
          0% { transform: scale(0.76); opacity: 0.4; }
          60% { transform: scale(1.1); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes domino-error-rebound {
          0% { transform: rotateX(0deg) translateX(0); }
          25% { transform: rotateX(-28deg) translateX(4px); }
          55% { transform: rotateX(10deg) translateX(-4px); }
          80% { transform: rotateX(-6deg) translateX(2px); }
          100% { transform: rotateX(0deg) translateX(0); }
        }
        @keyframes verified-pill-in {
          0% { transform: scale(0.86); opacity: 0; }
          60% { transform: scale(1.03); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .domino-anim-reduce { animation: none !important; transition: none !important; }
        }
      `}</style>

      {/* Header */}
      <div className="space-y-1.5 text-center">
        <h2
          className={cn(
            "text-xl font-semibold tracking-tight transition-colors duration-200",
            status === "error"
              ? "text-[#f87171]"
              : status === "success"
                ? "text-[#34d399]"
                : "text-[#f1f5f9]",
          )}
        >
          {status === "error"
            ? "Wrong code"
            : status === "success"
              ? "You\u2019re in"
              : `Enter the ${length}-digit code`}
        </h2>

        <p className="text-sm text-[#94a3b8]">
          {status === "checking" ? (
            "Checking the code..."
          ) : status === "success" ? (
            "This device is now trusted."
          ) : status === "error" ? (
            <span>
              {failedCode ? (
                <>
                  <span className="line-through opacity-80">
                    {formatCodeWithGap(failedCode)}
                  </span>{" "}
                  didn&apos;t match
                </>
              ) : (
                errorMessage || "Code didn\u2019t match"
              )}
            </span>
          ) : (
            <>
              Sent to <span className="font-medium text-[#e2e8f0]">{email}</span>
            </>
          )}
        </p>
      </div>

      {/* Isometric 3D Domino + Pendulum Stage */}
      <div
        onClick={() => inputRef.current?.focus()}
        className="relative mx-auto flex h-44 w-full max-w-[360px] cursor-text items-center justify-center select-none"
      >
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label={`${length}-digit verification code`}
          value={code}
          onChange={handleChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          disabled={status === "checking" || status === "success"}
          className="sr-only"
        />

        {status === "success" && showVerifiedPill ? (
          <button
            type="button"
            onClick={onContinueSuccess}
            style={{ animation: "verified-pill-in 320ms cubic-bezier(0.22,1,0.36,1) both" }}
            className="domino-anim-reduce group inline-flex items-center gap-3 rounded-full border border-emerald-400/50 bg-gradient-to-r from-emerald-500 to-emerald-400 px-8 py-3.5 text-base font-semibold text-[#052e16] shadow-[0_0_32px_rgba(16,185,129,0.45)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            <Check className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
            <span>Verified</span>
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        ) : (
          <div
            className="relative flex h-36 w-full items-center justify-center"
            style={{ perspective: "900px" }}
          >
            {/* Track rail */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-4 left-6 right-4 h-7 rounded-full border border-[#263449]/80 bg-[#0b1220]/90 shadow-inner"
              style={{
                transform: "rotateX(58deg) rotateZ(-14deg)",
              }}
            />

            {/* Metallic Pendulum */}
            <div
              aria-hidden="true"
              className="pointer-events-none relative mr-1 flex h-28 w-10 shrink-0 items-start justify-center"
            >
              {/* Stand */}
              <svg
                viewBox="0 0 44 112"
                className="h-28 w-11 overflow-visible"
              >
                <defs>
                  <radialGradient id="pendulum-ball" cx="35%" cy="30%" r="65%">
                    <stop offset="0%" stopColor="#f8fafc" />
                    <stop offset="50%" stopColor="#94a3b8" />
                    <stop offset="100%" stopColor="#334155" />
                  </radialGradient>
                </defs>
                {/* Base + arm */}
                <ellipse cx="14" cy="102" rx="9" ry="3.5" fill="#1e293b" stroke="#475569" strokeWidth="1" />
                <path
                  d="M14 102 L14 20 L34 10"
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Swinging arm + sphere */}
                <g
                  style={{
                    transformOrigin: "34px 10px",
                    animation:
                      status === "checking" || status === "success" || status === "error"
                        ? "domino-pendulum-wind 460ms cubic-bezier(0.34,1.56,0.64,1) forwards"
                        : undefined,
                  }}
                  className="domino-anim-reduce"
                >
                  <line
                    x1="34"
                    y1="10"
                    x2="24"
                    y2="60"
                    stroke="#94a3b8"
                    strokeWidth="1.6"
                  />
                  <circle cx="24" cy="64" r="9.5" fill="url(#pendulum-ball)" />
                </g>
              </svg>
            </div>

            {/* 6 Isometric 3D Dominoes */}
            <div
              className="flex items-center gap-1.5 sm:gap-2"
              style={{ transformStyle: "preserve-3d" }}
            >
              {Array.from({ length }).map((_, idx) => {
                const digit = code[idx] ?? "";
                const isSlotActive =
                  isFocused && status === "idle" && idx === activeIndex;
                const isSuccess = status === "success";
                const isError = status === "error";

                return (
                  <div
                    key={idx}
                    className="relative"
                    style={{
                      transformStyle: "preserve-3d",
                      transform: `translateY(${(length - 1 - idx) * 3}px)`,
                    }}
                  >
                    {/* Ground shadow */}
                    <div
                      aria-hidden="true"
                      className={cn(
                        "absolute -bottom-2 left-1 right-0 h-2 rounded-full blur-[4px] transition-all duration-300",
                        isSuccess
                          ? "bg-emerald-500/45"
                          : isError
                            ? "bg-red-500/45"
                            : isSlotActive
                              ? "bg-[#38bdf8]/40"
                              : "bg-black/60",
                      )}
                    />

                    {/* Domino block */}
                    <div
                      style={{
                        transformStyle: "preserve-3d",
                        transformOrigin: "bottom center",
                        transition:
                          "transform 340ms cubic-bezier(0.22,1,0.36,1), background-color 220ms ease, border-color 220ms ease, box-shadow 220ms ease",
                        transitionDelay: isSuccess ? `${idx * 65}ms` : "0ms",
                        transform: isSuccess
                          ? "rotateY(-14deg) rotateX(-76deg) rotateZ(8deg)"
                          : "rotateY(-14deg) rotateX(0deg)",
                        animation: isError
                          ? `domino-error-rebound 520ms cubic-bezier(0.36,0.07,0.19,0.97) ${idx * 35}ms`
                          : undefined,
                      }}
                      className={cn(
                        "domino-anim-reduce relative flex h-16 w-10 items-center justify-center rounded-lg border-2 text-2xl font-bold tabular-nums shadow-lg sm:h-[70px] sm:w-11",
                        isSuccess
                          ? "border-emerald-300 bg-gradient-to-b from-emerald-400 to-emerald-600 text-[#052e16] shadow-[0_0_18px_rgba(16,185,129,0.45)]"
                          : isError
                            ? "border-red-400 bg-gradient-to-b from-red-500 to-red-700 text-white shadow-[0_0_16px_rgba(239,68,68,0.4)]"
                            : isSlotActive
                              ? "border-[#38bdf8] bg-gradient-to-b from-[#1a2c48] to-[#111c2e] text-[#f1f5f9] shadow-[0_0_16px_rgba(56,189,248,0.28)]"
                              : digit
                                ? "border-[#3b5275] bg-gradient-to-b from-[#17243a] to-[#0f172a] text-[#f1f5f9]"
                                : "border-[#263449] bg-gradient-to-b from-[#111c2e] to-[#0b1220] text-[#475569]",
                      )}
                    >
                      {digit ? (
                        <span
                          key={`${idx}-${digit}`}
                          style={{
                            animation:
                              "domino-digit-pop 200ms cubic-bezier(0.34,1.56,0.64,1)",
                          }}
                          className="domino-anim-reduce"
                        >
                          {digit}
                        </span>
                      ) : isSlotActive ? (
                        <span
                          aria-hidden="true"
                          className="h-5 w-0.5 animate-pulse rounded-full bg-[#38bdf8]"
                        />
                      ) : null}

                      {/* 3D right bevel */}
                      <span
                        aria-hidden="true"
                        className={cn(
                          "pointer-events-none absolute -right-[5px] top-1 bottom-1 w-[4px] rounded-r-sm",
                          isSuccess
                            ? "bg-emerald-700"
                            : isError
                              ? "bg-red-900"
                              : "bg-[#1e293b]",
                        )}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Paste + Resend + Back */}
      {status !== "success" ? (
        <div className="space-y-3">
          {errorMessage && status === "error" ? (
            <p className="text-center text-xs text-[#f87171]">{errorMessage}</p>
          ) : null}

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#94a3b8]">
            <button
              type="button"
              onClick={handlePasteClick}
              disabled={status === "checking"}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium text-[#cbd5e1] transition-colors hover:bg-[#17243a] hover:text-[#f1f5f9] disabled:opacity-50"
            >
              <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
              Paste code
            </button>

            <span aria-hidden="true">·</span>

            {onResend ? (
              <button
                type="button"
                onClick={handleResendClick}
                disabled={countdown > 0 || status === "checking"}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors hover:bg-[#17243a] hover:text-[#f1f5f9] disabled:cursor-default disabled:text-[#64748b]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {countdown > 0 ? `Resend in ${formattedCountdown}` : "Resend code"}
              </button>
            ) : null}
          </div>

          {onBack ? (
            <div className="text-center">
              <button
                type="button"
                onClick={onBack}
                className="text-xs text-[#64748b] underline-offset-4 hover:text-[#94a3b8] hover:underline"
              >
                Use a different email or sign-in method
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

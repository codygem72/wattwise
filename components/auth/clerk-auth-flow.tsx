"use client";

import * as React from "react";
import { useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import Link from "next/link";
import { ArrowRight, KeyRound, Mail } from "lucide-react";
import {
  DominoOtp,
  type DominoOtpStatus,
} from "@/components/auth/domino-otp";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/form-field";

export interface ClerkAuthFlowProps {
  mode: "sign-in" | "sign-up";
  redirectTo?: string;
}

type Step = "identify" | "password" | "otp";

function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const maybe = err as {
      longMessage?: string;
      message?: string;
      errors?: Array<{ longMessage?: string; message?: string }>;
    };
    if (maybe.errors?.[0]?.longMessage) return maybe.errors[0].longMessage;
    if (maybe.errors?.[0]?.message) return maybe.errors[0].message;
    if (maybe.longMessage) return maybe.longMessage;
    if (maybe.message) return maybe.message;
  }
  return fallback;
}

export function ClerkAuthFlow({
  mode,
  redirectTo = "/dashboard",
}: ClerkAuthFlowProps) {
  const clerk = useClerk();
  const { signIn, fetchStatus: signInFetchStatus } = useSignIn();
  const { signUp, fetchStatus: signUpFetchStatus } = useSignUp();

  const [step, setStep] = React.useState<Step>("identify");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [usePasswordOnLogin, setUsePasswordOnLogin] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const [otpStatus, setOtpStatus] = React.useState<DominoOtpStatus>("idle");
  const [otpError, setOtpError] = React.useState<string | null>(null);
  const [failedCode, setFailedCode] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const isBusy =
    submitting ||
    signInFetchStatus === "fetching" ||
    signUpFetchStatus === "fetching";

  const completeAndRedirect = React.useCallback(async () => {
    let navigated = false;
    const navigate = async () => {
      navigated = true;
      window.location.assign(redirectTo);
    };

    if (mode === "sign-in" && signIn) {
      const { error } = await signIn.finalize({ navigate });
      if (error && signIn.createdSessionId) {
        await clerk.setActive({ session: signIn.createdSessionId, navigate });
      }
    } else if (mode === "sign-up" && signUp) {
      const { error } = await signUp.finalize({ navigate });
      if (error && signUp.createdSessionId) {
        await clerk.setActive({ session: signUp.createdSessionId, navigate });
      }
    }

    if (!navigated) {
      window.location.assign(redirectTo);
    }
  }, [clerk, mode, redirectTo, signIn, signUp]);

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setSubmitting(true);
    try {
      const ssoParams = {
        strategy: "oauth_google" as const,
        redirectUrl: redirectTo,
        redirectCallbackUrl: "/login/sso-callback",
      };
      const result =
        mode === "sign-in"
          ? await signIn?.sso(ssoParams)
          : await signUp?.sso(ssoParams);

      if (result?.error) {
        setFormError(getErrorMessage(result.error, "Unable to continue with Google."));
      }
    } catch (err) {
      setFormError(getErrorMessage(err, "Unable to continue with Google."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleIdentifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFormError("Please enter your email address.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "sign-in") {
        if (!signIn) return;

        if (usePasswordOnLogin) {
          if (!password) {
            setStep("password");
            setSubmitting(false);
            return;
          }
          const { error } = await signIn.password({
            emailAddress: trimmedEmail,
            password,
          });
          if (error) {
            setFormError(getErrorMessage(error, "Invalid email or password."));
            return;
          }
          if (signIn.status === "complete") {
            await completeAndRedirect();
            return;
          }
          if (
            signIn.status === "needs_second_factor" ||
            signIn.status === "needs_client_trust"
          ) {
            const sendRes = await signIn.mfa.sendEmailCode();
            if (sendRes.error) {
              setFormError(getErrorMessage(sendRes.error, "Could not send verification code."));
              return;
            }
            setOtpStatus("idle");
            setOtpError(null);
            setFailedCode(null);
            setStep("otp");
            return;
          }
        }

        const { error } = await signIn.emailCode.sendCode({
          emailAddress: trimmedEmail,
        });
        if (error) {
          setFormError(getErrorMessage(error, "Unable to send verification code."));
          return;
        }
        setOtpStatus("idle");
        setOtpError(null);
        setFailedCode(null);
        setStep("otp");
      } else {
        if (!signUp) return;
        const createRes = await signUp.create({
          emailAddress: trimmedEmail,
          ...(password ? { password } : {}),
        });
        if (createRes.error) {
          setFormError(getErrorMessage(createRes.error, "Unable to create account."));
          return;
        }
        const sendRes = await signUp.verifications.sendEmailCode();
        if (sendRes.error) {
          setFormError(getErrorMessage(sendRes.error, "Unable to send verification code."));
          return;
        }
        setOtpStatus("idle");
        setOtpError(null);
        setFailedCode(null);
        setStep("otp");
      }
    } catch (err) {
      setFormError(getErrorMessage(err, "Authentication failed. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (code: string) => {
    setOtpStatus("checking");
    setOtpError(null);
    setFailedCode(null);

    try {
      if (mode === "sign-in") {
        if (!signIn) return;
        const isSecondFactor =
          signIn.status === "needs_second_factor" ||
          signIn.status === "needs_client_trust";
        const res = isSecondFactor
          ? await signIn.mfa.verifyEmailCode({ code })
          : await signIn.emailCode.verifyCode({ code });

        if (res.error) {
          setOtpStatus("error");
          setFailedCode(code);
          setOtpError(getErrorMessage(res.error, "Invalid or expired code."));
          window.setTimeout(() => {
            setOtpStatus("idle");
          }, 700);
          return;
        }

        if (
          signIn.status === "needs_second_factor" ||
          signIn.status === "needs_client_trust"
        ) {
          await signIn.mfa.sendEmailCode();
          setOtpStatus("idle");
          setOtpError(
            "Device verification required. A second 6-digit code was sent to your email.",
          );
          return;
        }

        if (signIn.status !== "complete" && !signIn.createdSessionId) {
          setOtpStatus("error");
          setFailedCode(code);
          setOtpError(`Sign-in incomplete (${signIn.status ?? "unknown"}).`);
          window.setTimeout(() => {
            setOtpStatus("idle");
          }, 700);
          return;
        }
      } else {
        if (!signUp) return;
        const res = await signUp.verifications.verifyEmailCode({ code });
        if (res.error) {
          setOtpStatus("error");
          setFailedCode(code);
          setOtpError(getErrorMessage(res.error, "Invalid or expired code."));
          window.setTimeout(() => {
            setOtpStatus("idle");
          }, 700);
          return;
        }

        if (signUp.status !== "complete" && !signUp.createdSessionId) {
          setOtpStatus("error");
          setFailedCode(code);
          setOtpError(
            signUp.status === "missing_requirements"
              ? "Please go back and fill in all required fields (such as password)."
              : `Sign-up incomplete (${signUp.status ?? "unknown"}).`,
          );
          window.setTimeout(() => {
            setOtpStatus("idle");
          }, 700);
          return;
        }
      }

      setOtpStatus("success");
      window.setTimeout(() => {
        void completeAndRedirect();
      }, 1150);
    } catch (err) {
      setOtpStatus("error");
      setFailedCode(code);
      setOtpError(getErrorMessage(err, "Verification failed."));
      window.setTimeout(() => {
        setOtpStatus("idle");
      }, 700);
    }
  };

  const handleResendOtp = async () => {
    setOtpError(null);
    setFailedCode(null);
    if (mode === "sign-in" && signIn) {
      if (
        signIn.status === "needs_second_factor" ||
        signIn.status === "needs_client_trust"
      ) {
        await signIn.mfa.sendEmailCode();
      } else {
        await signIn.emailCode.sendCode({ emailAddress: email.trim() });
      }
    } else if (mode === "sign-up" && signUp) {
      await signUp.verifications.sendEmailCode();
    }
  };

  const handleBackToIdentify = async () => {
    setFormError(null);
    setOtpError(null);
    setFailedCode(null);
    setOtpStatus("idle");
    if (mode === "sign-in") await signIn?.reset();
    else await signUp?.reset();
    setStep("identify");
  };

  return (
    <div className="w-full max-w-[420px] rounded-2xl border border-[#263449] bg-[#111c2e] p-6 shadow-2xl sm:p-8">
      {step === "otp" ? (
        <DominoOtp
          email={email.trim()}
          status={otpStatus}
          errorMessage={otpError}
          failedCode={failedCode}
          onComplete={handleVerifyOtp}
          onResend={handleResendOtp}
          onBack={handleBackToIdentify}
          onContinueSuccess={() => void completeAndRedirect()}
        />
      ) : (
        <div className="space-y-6">
          <div className="space-y-1.5 text-center">
            <h1 className="text-xl font-semibold tracking-tight text-[#f1f5f9]">
              {mode === "sign-in"
                ? "Sign in to WattWise"
                : "Create your WattWise account"}
            </h1>
            <p className="text-sm text-[#94a3b8]">
              {mode === "sign-in"
                ? "Welcome back! Sign in with Google or a 6-digit email code."
                : "Start tracking bills, tariffs, and energy insights."}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleSignIn}
            disabled={isBusy}
            className="h-11 w-full justify-center gap-2.5 border-[#263449] bg-[#17243a] text-[#f1f5f9] hover:border-[#38bdf8]/40 hover:bg-[#1e2f4a]"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continue with Google</span>
          </Button>

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-[#263449]" />
            <span className="mx-3 shrink-0 text-xs uppercase tracking-wider text-[#64748b]">
              or
            </span>
            <div className="flex-grow border-t border-[#263449]" />
          </div>

          <form onSubmit={handleIdentifySubmit} className="space-y-4">
            <FormField label="Email address" id="auth-email">
              <Input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </FormField>

            {mode === "sign-up" || usePasswordOnLogin || step === "password" ? (
              <FormField
                label={mode === "sign-up" ? "Password (optional if using email code)" : "Password"}
                id="auth-password"
              >
                <Input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required={mode === "sign-in" && usePasswordOnLogin}
                />
              </FormField>
            ) : null}

            {formError ? (
              <p
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-[#f87171]"
              >
                {formError}
              </p>
            ) : null}

            <Button type="submit" disabled={isBusy} className="h-11 w-full gap-2">
              {usePasswordOnLogin && mode === "sign-in" ? (
                <>
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  <span>{isBusy ? "Signing in..." : "Sign in"}</span>
                </>
              ) : (
                <>
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isBusy
                      ? "Sending 6-digit code..."
                      : mode === "sign-in"
                        ? "Continue with email code"
                        : "Send verification code"}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </Button>
          </form>

          {mode === "sign-in" ? (
            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setUsePasswordOnLogin((prev) => !prev);
                }}
                className="text-xs text-[#94a3b8] underline-offset-4 hover:text-[#38bdf8] hover:underline"
              >
                {usePasswordOnLogin
                  ? "Use 6-digit email code instead"
                  : "Sign in with password instead"}
              </button>
            </div>
          ) : null}

          <p className="border-t border-[#263449] pt-4 text-center text-sm text-[#94a3b8]">
            {mode === "sign-in" ? (
              <>
                Don&apos;t have an account?{" "}
                <Link
                  href="/signup"
                  className="font-medium text-[#38bdf8] hover:underline"
                >
                  Sign up
                </Link>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-medium text-[#38bdf8] hover:underline"
                >
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      )}
    </div>
  );
}

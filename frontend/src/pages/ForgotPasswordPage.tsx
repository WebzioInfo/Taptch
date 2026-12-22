import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { requestPasswordReset } from '../lib/auth/client';
import {
  AuthLayout,
  AuthSubmitButton,
  OtpInput,
} from '../components/auth/AuthLayout';

type ForgotStage = 'email' | 'sent';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [stage, setStage] = useState<ForgotStage>('email');
  const [email, setEmail] = useState(() => (searchParams.get('email') || '').trim().toLowerCase());
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(30);

  useEffect(() => {
    if (stage !== 'sent' || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, secondsLeft]);

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setErrorMessage('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset({ email: trimmed });
      setEmail(trimmed);
      setSecondsLeft(30);
      setCode('');
      setStage('sent');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not send reset code. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || submitting) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await requestPasswordReset({ email });
      setSecondsLeft(30);
      setCode('');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not resend code. Try again shortly.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProceedToReset = (targetCode: string) => {
    const clean = targetCode.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) return;
    const query = new URLSearchParams({ email, code: clean });
    navigate(`/reset-password?${query.toString()}`);
  };

  const formattedTimer = `0:${String(secondsLeft).padStart(2, '0')}`;

  return (
    <AuthLayout
      statement={
        <>
          It happens to the best of{' '}
          <em className="font-editorial-inline italic font-normal">us.</em>
        </>
      }
      topLink={{ label: '← Sign in', to: '/login' }}
    >
      {stage === 'email' ? (
        <div className="flex flex-col w-full text-[#202C3F]">
          <p className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#3B475B] mb-2">
            (Reset password)
          </p>
          <h1 className="font-display-hero text-[36px] sm:text-[48px] leading-[1.05] tracking-[-0.03em] font-normal text-[#202C3F]">
            Forgot it?{' '}
            <em className="font-editorial-inline italic font-normal">No stress.</em>
          </h1>
          <p className="text-base text-[#3B475B] mt-3 mb-9">
            Enter the email you signed up with and we&apos;ll send you a code to reset
            your password.
          </p>

          <form onSubmit={handleSendEmail} noValidate className="flex flex-col w-full">
            <div className="flex flex-col w-full group mb-8">
              <label
                htmlFor="forgot-email"
                className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#3B475B] mb-1 transition-colors group-focus-within:text-[#202C3F]"
              >
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="you@domain.com"
                aria-invalid={Boolean(errorMessage) || undefined}
                className="w-full bg-transparent border-0 py-2.5 px-0 text-base text-[#202C3F] placeholder:text-[#CBD5E1] focus:outline-none"
                required
              />
              <div
                className={`w-full transition-colors ${
                  errorMessage
                    ? 'h-[1.5px] bg-[#ba1a1a]'
                    : 'h-[1px] bg-[#CBD5E1] group-focus-within:bg-[#202C3F] group-focus-within:h-[1.5px]'
                }`}
              />
              <div aria-live="polite">
                {errorMessage && (
                  <p className="mt-2 text-[13px] text-[#ba1a1a]">{errorMessage}</p>
                )}
              </div>
            </div>

            <AuthSubmitButton type="submit" loading={submitting}>
              <span>Send code</span>
              <span className="font-editorial-inline text-lg italic font-normal">&rarr;</span>
            </AuthSubmitButton>
          </form>
        </div>
      ) : (
        <div className="flex flex-col w-full text-[#202C3F]">
          <p className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#3B475B] mb-2">
            (Check inbox)
          </p>
          <h1 className="font-display-hero text-[36px] sm:text-[48px] leading-[1.05] tracking-[-0.03em] font-normal text-[#202C3F]">
            Code{' '}
            <em className="font-editorial-inline italic font-normal">on its way.</em>
          </h1>
          <p className="text-base text-[#3B475B] mt-3 mb-5 leading-relaxed">
            Enter the 6-digit code sent to your inbox to reset your password.
          </p>

          <div className="mb-7 flex items-center justify-between gap-3 rounded-xl border border-[#CBD5E1] bg-white px-4 py-3">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.1em] text-[#64748B] font-medium">
                Resetting password for
              </p>
              <p className="text-sm font-medium text-[#202C3F] truncate mt-0.5">{email}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStage('email');
                setCode('');
                setErrorMessage(null);
              }}
              className="shrink-0 rounded-full border border-[#CBD5E1] px-3 py-1.5 text-xs font-medium text-[#202C3F] hover:bg-[#f3f4f6] transition-colors cursor-pointer"
            >
              Change
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleProceedToReset(code);
            }}
            className="flex flex-col w-full"
          >
            <div className="mb-8">
              <OtpInput
                value={code}
                onChange={(next) => {
                  setCode(next);
                  setErrorMessage(null);
                }}
                onComplete={handleProceedToReset}
                ariaLabel="6-digit password reset code"
              />
              <div aria-live="polite">
                {errorMessage && (
                  <p className="mt-2.5 text-[13px] text-[#ba1a1a]">{errorMessage}</p>
                )}
              </div>
            </div>

            <AuthSubmitButton type="submit" disabled={code.length !== 6}>
              <span>Continue</span>
              <span className="font-editorial-inline text-lg italic font-normal">&rarr;</span>
            </AuthSubmitButton>

            <div className="flex flex-col items-center gap-3 mt-6 text-sm text-[#3B475B]">
              {secondsLeft > 0 ? (
                <p>
                  Resend in{' '}
                  <span className="text-[#202C3F] font-medium tabular-nums">
                    {formattedTimer}
                  </span>
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={submitting}
                  className="text-[#202C3F] font-medium underline underline-offset-4 hover:opacity-75 transition-opacity cursor-pointer"
                >
                  {submitting ? 'Sending…' : 'Resend code'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setStage('email');
                  setCode('');
                  setErrorMessage(null);
                }}
                className="text-xs text-[#3B475B] hover:text-[#202C3F] underline underline-offset-4 transition-colors cursor-pointer"
              >
                Use a different email
              </button>
            </div>
          </form>
        </div>
      )}
    </AuthLayout>
  );
}

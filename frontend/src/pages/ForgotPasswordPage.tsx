import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { requestPasswordReset } from '../lib/auth/client';
import {
  AuthLayout,
  AuthSubmitButton,
  OtpInput,
} from '../components/auth/AuthLayout';

type ForgotStage = 'email' | 'sent';

export function ForgotPasswordPage() {
  const navigate = useNavigate();

  const [stage, setStage] = useState<ForgotStage>('email');
  const [email, setEmail] = useState('');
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
        <div className="flex flex-col w-full text-[#191c1d]">
          <p className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#5f5e61] mb-2">
            (Reset password)
          </p>
          <h1 className="font-display-hero text-[36px] sm:text-[48px] leading-[1.05] tracking-[-0.03em] font-normal text-[#000000]">
            Forgot it?{' '}
            <em className="font-editorial-inline italic font-normal">No stress.</em>
          </h1>
          <p className="text-base text-[#5f5e61] mt-3 mb-9">
            Enter the email you signed up with and we&apos;ll send you a code to reset
            your password.
          </p>

          <form onSubmit={handleSendEmail} noValidate className="flex flex-col w-full">
            <div className="flex flex-col w-full group mb-8">
              <label
                htmlFor="forgot-email"
                className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] mb-1 transition-colors group-focus-within:text-[#000000]"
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
                className="w-full bg-transparent border-0 py-2.5 px-0 text-base text-[#191c1d] placeholder:text-[#c7c6ca] focus:outline-none"
                required
              />
              <div
                className={`w-full transition-colors ${
                  errorMessage
                    ? 'h-[1.5px] bg-[#ba1a1a]'
                    : 'h-[1px] bg-[#c7c6ca] group-focus-within:bg-[#000000] group-focus-within:h-[1.5px]'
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
        <div className="flex flex-col w-full text-[#191c1d]">
          <p className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#5f5e61] mb-2">
            (Check inbox)
          </p>
          <h1 className="font-display-hero text-[36px] sm:text-[48px] leading-[1.05] tracking-[-0.03em] font-normal text-[#000000]">
            Code{' '}
            <em className="font-editorial-inline italic font-normal">on its way.</em>
          </h1>
          <p className="text-base text-[#5f5e61] mt-3 mb-9 leading-relaxed">
            If an account exists for{' '}
            <span className="text-[#000000] font-medium">{email}</span>, you&apos;ll get
            a code in a moment.
          </p>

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

            <div className="flex flex-col items-center gap-3 mt-6 text-sm text-[#5f5e61]">
              {secondsLeft > 0 ? (
                <p>
                  Resend in{' '}
                  <span className="text-[#191c1d] font-medium tabular-nums">
                    {formattedTimer}
                  </span>
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={submitting}
                  className="text-[#000000] font-medium underline underline-offset-4 hover:opacity-75 transition-opacity cursor-pointer"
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
                className="text-xs text-[#5f5e61] hover:text-[#000000] underline underline-offset-4 transition-colors cursor-pointer"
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

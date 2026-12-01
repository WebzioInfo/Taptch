import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import {
  resendEmailOtp,
  resolvePostAuthRedirect,
  verifyEmailOtp,
} from '../lib/auth/client';
import {
  AuthLayout,
  AuthSubmitButton,
  OtpInput,
} from '../components/auth/AuthLayout';
import { usePrefersReducedMotion } from '../components/landing/landingData';

type VerifyStatus =
  | 'idle'
  | 'filled'
  | 'verifying'
  | 'wrongCode'
  | 'expired'
  | 'locked'
  | 'verified';

export function VerifyOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const reducedMotion = usePrefersReducedMotion();

  const searchParams = new URLSearchParams(location.search);
  const emailParam = (searchParams.get('email') || '').trim();
  const redirectParam = searchParams.get('redirect');

  const [code, setCode] = useState('');
  const [status, setStatus] = useState<VerifyStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const submitCode = async (targetCode: string) => {
    if (!emailParam) {
      setStatus('expired');
      setErrorMessage('Missing email address. Please return to registration.');
      return;
    }

    const clean = targetCode.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) return;

    setErrorMessage(null);
    setStatus('verifying');

    try {
      const authRes = await verifyEmailOtp({ email: emailParam, code: clean });
      setStatus('verified');
      queryClient.clear();
      queryClient.setQueryData(['auth', 'session'], authRes);

      const dest = resolvePostAuthRedirect({
        redirectParam,
        fromState: (location.state as { from?: unknown } | null)?.from,
        systemRole: authRes?.user?.systemRole,
      });

      const delay = reducedMotion ? 100 : 500;
      window.setTimeout(() => {
        navigate(dest, { replace: true });
      }, delay);
    } catch (err: any) {
      const errCode = err?.code;
      const msg = String(err?.message || 'Verification failed. Try again.');
      if (errCode === 'LOCKED' || err?.statusCode === 429) {
        setStatus('locked');
      } else if (errCode === 'EXPIRED' || msg.toLowerCase().includes('expired')) {
        setStatus('expired');
      } else {
        setStatus('wrongCode');
      }
      setErrorMessage(msg);
    }
  };

  const handleCodeChange = (next: string) => {
    setCode(next);
    setErrorMessage(null);
    setStatus(next.length === 6 ? 'filled' : 'idle');
  };

  const handleResend = async () => {
    if (!emailParam || secondsLeft > 0 || resending) return;
    setResending(true);
    setErrorMessage(null);
    try {
      await resendEmailOtp({ email: emailParam });
      setSecondsLeft(30);
      setCode('');
      setStatus('idle');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not resend code. Try again shortly.');
    } finally {
      setResending(false);
    }
  };

  const formattedTimer = `0:${String(secondsLeft).padStart(2, '0')}`;
  const hasError = status === 'wrongCode' || status === 'expired' || status === 'locked';

  return (
    <AuthLayout
      statement={
        <>
          One quick code, then it&apos;s{' '}
          <em className="font-editorial-inline italic font-normal">yours.</em>
        </>
      }
      topLink={{ label: '← Sign in', to: '/login' }}
    >
      <div className="flex flex-col w-full text-[#191c1d]">
        <p className="font-label-caps text-xs uppercase tracking-[0.14em] text-[#5f5e61] mb-3">
          (Verification)
        </p>

        <h1 className="font-display-hero text-[40px] sm:text-[52px] leading-[1.05] tracking-[-0.03em] font-normal text-[#000000]">
          Check your{' '}
          <em className="font-editorial-inline italic font-normal">inbox.</em>
        </h1>

        <p className="text-base text-[#5f5e61] mt-3 mb-10">
          {emailParam ? (
            <>
              We sent a 6-digit code to{' '}
              <span className="text-[#000000] font-medium">{emailParam}</span>.
            </>
          ) : (
            'Enter the 6-digit verification code sent to your email.'
          )}
        </p>

        {status === 'verified' ? (
          <div
            aria-live="polite"
            className="flex flex-col items-start py-6 gap-3"
          >
            <div className="w-11 h-11 rounded-full bg-[#1F7A4D] text-[#ffffff] flex items-center justify-center">
              <Check className="w-5 h-5" strokeWidth={2} />
            </div>
            <p className="text-lg font-medium text-[#000000]">Email verified.</p>
            <p className="text-sm text-[#5f5e61]">Setting up your workspace&hellip;</p>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitCode(code);
            }}
            className="flex flex-col w-full"
          >
            <div className="mb-8">
              <OtpInput
                value={code}
                onChange={handleCodeChange}
                onComplete={submitCode}
                hasError={hasError}
                disabled={status === 'verifying' || status === 'locked'}
              />

              <div aria-live="polite" className="min-h-[24px]">
                {hasError && errorMessage && (
                  <p className="mt-3 text-[13px] text-[#ba1a1a]">{errorMessage}</p>
                )}
              </div>
            </div>

            <AuthSubmitButton
              type="submit"
              disabled={code.length !== 6 || status === 'locked'}
              loading={status === 'verifying'}
            >
              <span>Verify</span>
              <span className="font-editorial-inline text-lg italic font-normal">&rarr;</span>
            </AuthSubmitButton>

            <div className="w-full flex flex-col items-center gap-3 mt-7 text-sm text-[#5f5e61]">
              {secondsLeft > 0 ? (
                <p>
                  Didn&apos;t get it?{' '}
                  <span className="text-[#191c1d] font-medium tabular-nums">
                    Resend in {formattedTimer}
                  </span>
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="text-[#000000] font-medium underline underline-offset-4 hover:opacity-75 transition-opacity cursor-pointer"
                >
                  {resending ? 'Sending…' : 'Resend code'}
                </button>
              )}

              <Link
                to="/register"
                className="text-xs text-[#5f5e61] hover:text-[#000000] underline underline-offset-4 transition-colors"
              >
                Wrong email? Change it
              </Link>
            </div>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}

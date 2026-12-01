import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check } from 'lucide-react';
import { resetPasswordWithOtp } from '../lib/auth/client';
import {
  AuthLayout,
  AuthPasswordInput,
  AuthSubmitButton,
  PasswordStrengthBar,
} from '../components/auth/AuthLayout';

type ResetStatus = 'idle' | 'submitting' | 'success' | 'expired';

export function ResetPasswordPage() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const email = (searchParams.get('email') || '').trim();
  const code = (searchParams.get('code') || '').trim();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<ResetStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const passwordsMatch =
    Boolean(confirmPassword) && newPassword === confirmPassword && newPassword.length >= 8;
  const showMismatch = Boolean(confirmPassword) && newPassword !== confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email || code.length !== 6) {
      setStatus('expired');
      setErrorMessage('Your reset code is missing or has expired. Request a new code.');
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage('Password must be at least 8 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setStatus('submitting');
    try {
      await resetPasswordWithOtp({ email, code, newPassword });
      setStatus('success');
    } catch (err: any) {
      const errCode = err?.code;
      const msg = String(err?.message || 'Could not reset password.');
      if (errCode === 'EXPIRED' || errCode === 'LOCKED' || msg.toLowerCase().includes('expired')) {
        setStatus('expired');
      } else {
        setStatus('idle');
      }
      setErrorMessage(msg);
    }
  };

  return (
    <AuthLayout
      statement={
        <>
          Fresh start.{' '}
          <em className="font-editorial-inline italic font-normal">Same</em> card.
        </>
      }
      topLink={{ label: '← Sign in', to: '/login' }}
    >
      {status === 'success' ? (
        <div className="flex flex-col w-full text-[#191c1d]">
          <div className="w-11 h-11 rounded-full bg-[#1F7A4D] text-[#ffffff] flex items-center justify-center mb-6">
            <Check className="w-5 h-5" strokeWidth={2} />
          </div>
          <h1 className="font-display-hero text-[36px] sm:text-[48px] leading-[1.05] tracking-[-0.03em] font-normal text-[#000000]">
            Password{' '}
            <em className="font-editorial-inline italic font-normal">updated.</em>
          </h1>
          <p className="text-base text-[#5f5e61] mt-3 mb-9">
            Your new password is ready. Sign in to access your dashboard.
          </p>
          <Link
            to="/login"
            className="w-full inline-flex items-center justify-center gap-2 bg-[#000000] text-[#ffffff] rounded-full py-4 px-8 text-base font-medium hover:bg-[#1c1b1c] active:scale-[0.99] transition-all"
          >
            <span>Sign in</span>
            <span className="font-editorial-inline text-lg italic font-normal">&rarr;</span>
          </Link>
        </div>
      ) : (
        <div className="flex flex-col w-full text-[#191c1d]">
          <p className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#5f5e61] mb-2">
            (New password)
          </p>
          <h1 className="font-display-hero text-[36px] sm:text-[48px] leading-[1.05] tracking-[-0.03em] font-normal text-[#000000]">
            Set a{' '}
            <em className="font-editorial-inline italic font-normal">new</em> password.
          </h1>
          <p className="text-base text-[#5f5e61] mt-3 mb-9">
            Choose a strong password for{' '}
            {email ? (
              <span className="text-[#000000] font-medium">{email}</span>
            ) : (
              'your account'
            )}
            .
          </p>

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
            <div className="flex flex-col group">
              <label
                htmlFor="reset-new-password"
                className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] mb-1"
              >
                New password
              </label>
              <AuthPasswordInput
                id="reset-new-password"
                value={newPassword}
                onChange={(val) => {
                  setNewPassword(val);
                  if (errorMessage) setErrorMessage(null);
                }}
                autoComplete="new-password"
                minLength={8}
              />
              <div className="w-full h-px bg-[#c7c6ca] group-focus-within:h-[1.5px] group-focus-within:bg-[#000000] transition-all" />
              <PasswordStrengthBar password={newPassword} />
            </div>

            <div className="flex flex-col group">
              <label
                htmlFor="reset-confirm-password"
                className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] mb-1"
              >
                Confirm password
              </label>
              <AuthPasswordInput
                id="reset-confirm-password"
                value={confirmPassword}
                onChange={(val) => {
                  setConfirmPassword(val);
                  if (errorMessage) setErrorMessage(null);
                }}
                autoComplete="new-password"
                minLength={8}
                hasError={showMismatch}
              />
              <div
                className={`w-full transition-all ${
                  showMismatch
                    ? 'h-[1.5px] bg-[#ba1a1a]'
                    : passwordsMatch
                      ? 'h-[1.5px] bg-[#1F7A4D]'
                      : 'h-px bg-[#c7c6ca] group-focus-within:h-[1.5px] group-focus-within:bg-[#000000]'
                }`}
              />
              <div aria-live="polite" className="min-h-[20px]">
                {passwordsMatch && (
                  <p className="mt-1.5 text-[11px] font-label-caps uppercase tracking-[0.1em] text-[#1F7A4D]">
                    Passwords match
                  </p>
                )}
                {showMismatch && (
                  <p className="mt-1.5 text-[11px] font-label-caps uppercase tracking-[0.1em] text-[#ba1a1a]">
                    Passwords do not match
                  </p>
                )}
              </div>
            </div>

            <div aria-live="polite">
              {errorMessage && (
                <p className="text-[13px] text-[#ba1a1a] leading-relaxed">
                  {errorMessage}{' '}
                  {status === 'expired' && (
                    <Link
                      to="/forgot-password"
                      className="text-[#000000] underline underline-offset-4 font-medium ml-1"
                    >
                      Request a new code &rarr;
                    </Link>
                  )}
                </p>
              )}
            </div>

            <AuthSubmitButton
              type="submit"
              loading={status === 'submitting'}
              disabled={!passwordsMatch}
            >
              <span>Update password</span>
              <span className="font-editorial-inline text-lg italic font-normal">&rarr;</span>
            </AuthSubmitButton>
          </form>
        </div>
      )}
    </AuthLayout>
  );
}

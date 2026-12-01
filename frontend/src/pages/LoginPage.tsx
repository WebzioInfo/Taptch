import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getAuthState,
  resendEmailOtp,
  resolvePostAuthRedirect,
  signIn,
  useSession,
} from '../lib/auth/client';
import { env } from '../config/env';
import {
  AuthLayout,
  AuthPasswordInput,
  AuthSubmitButton,
  GoogleMark,
} from '../components/auth/AuthLayout';

type LoginStatus =
  | 'idle'
  | 'submitting'
  | 'invalidCredentials'
  | 'emailUnverified'
  | 'googleError';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data: session, isPending } = useSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<LoginStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

    useEffect(() => {
      const params = new URLSearchParams(location.search);
      const err = params.get('error');
      if (!err) return;

      setStatus('googleError');
      if (err === 'google_not_configured') {
        setErrorMessage(
          'Google Sign-In is awaiting credentials. Please configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.',
        );
      } else if (err === 'google_auth_failed') {
        setErrorMessage('Google authorization was cancelled or failed. Please try again.');
      } else if (err === 'google_token_exchange_failed') {
        setErrorMessage(
          'Could not verify Google credentials. Please try again or sign in with email and password.',
        );
      } else if (err === 'oauth_exchange_failed') {
        setErrorMessage(
          'Your Google sign-in session expired or could not be verified. Please try signing in again.',
        );
      } else {
        setErrorMessage(decodeURIComponent(err));
      }
    }, [location.search]);

    const handleGoogleSignIn = () => {
      const searchParams = new URLSearchParams(location.search);
      const redirectPath = searchParams.get('redirect') || '';
      const returnTo =
        typeof window !== 'undefined'
          ? `${window.location.origin}${redirectPath.startsWith('/') ? redirectPath : ''}`
          : '';
      window.location.href = `${env.apiUrl}/api/auth/oauth/google?returnTo=${encodeURIComponent(returnTo)}`;
    };

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setErrorMessage(null);

      if (!email.trim()) {
        setStatus('invalidCredentials');
        setErrorMessage('Enter your email address.');
        return;
      }
      if (!password) {
        setStatus('invalidCredentials');
        setErrorMessage('Enter your password.');
        return;
      }

      setStatus('submitting');
      try {
        const authRes = await signIn.email({ email: email.trim(), password });
        queryClient.clear();
        queryClient.setQueryData(['auth', 'session'], authRes);
        const searchParams = new URLSearchParams(location.search);
        const redirectUrl = resolvePostAuthRedirect({
          redirectParam: searchParams.get('redirect'),
          fromState: (location.state as { from?: unknown } | null)?.from,
          systemRole: authRes?.user?.systemRole,
        });
        navigate(redirectUrl, { replace: true });
      } catch (err: any) {
        const errCode = err?.code;
        const msg = String(err?.message || '');
        if (errCode === 'EMAIL_UNVERIFIED' || msg.toLowerCase().includes('not verified')) {
          setStatus('emailUnverified');
          setErrorMessage("Your email isn't verified yet.");
        } else {
          setStatus('invalidCredentials');
          setErrorMessage(
            msg || 'Email or password is incorrect. Check your details and try again.',
          );
        }
      }
    };

    const handleGoToVerify = async () => {
      const targetEmail = email.trim();
      if (targetEmail) {
        try {
          await resendEmailOtp({ email: targetEmail });
        } catch {
          // Proceed to verify page even if resend rate limit hit
        }
      }
      const searchParams = new URLSearchParams(location.search);
      const redirect = searchParams.get('redirect');
      const query = new URLSearchParams({ email: targetEmail });
      if (redirect) query.set('redirect', redirect);
      navigate(`/verify-otp?${query.toString()}`);
    };

    if (getAuthState(session, isPending) === 'AUTHENTICATED') {
      const searchParams = new URLSearchParams(location.search);
      const dest = resolvePostAuthRedirect({
        redirectParam: searchParams.get('redirect'),
        fromState: (location.state as { from?: unknown } | null)?.from,
        systemRole: session?.user?.systemRole,
      });
      return <Navigate to={dest} replace />;
    }

    const isSubmitting = status === 'submitting';
    const hasCredError = status === 'invalidCredentials';

    return (
          <AuthLayout
            statement={
              <>
                Your next hello is{' '}
                <em className="font-editorial-inline italic font-normal">one tap</em> away.
              </>
            }
            topLink={{ label: 'Create account →', to: `/register${location.search}` }}
          >
            <div className="flex flex-col w-full text-[#191c1d]">
              <p className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#5f5e61] mb-2">
                (Sign in)
              </p>

              <h1 className="font-display-hero text-[40px] sm:text-[52px] leading-[1.05] tracking-[-0.03em] font-normal text-[#000000]">
                Welcome{' '}
                <em className="font-editorial-inline italic font-normal">back.</em>
              </h1>

              <p className="text-base text-[#5f5e61] mt-2 mb-10">
                Pick up where you left off: your cards, leads and studio.
              </p>

                    <form onSubmit={handleSubmit} noValidate className="flex flex-col w-full">
                      {/* Email */}
                      <div className="flex flex-col w-full mb-7 group">
                        <label
                          htmlFor="login-email"
                          className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] mb-1 transition-colors group-focus-within:text-[#000000]"
                        >
                          Email address
                        </label>
                        <input
                          id="login-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (status !== 'idle') setStatus('idle');
                          }}
                          placeholder="name@work.com"
                          aria-invalid={hasCredError || undefined}
                          className="w-full bg-transparent border-0 py-2.5 px-0 text-base text-[#191c1d] placeholder:text-[#c7c6ca] focus:outline-none"
                          required
                        />
                        <div
                          className={`w-full h-[1px] transition-colors ${hasCredError
                              ? 'bg-[#ba1a1a] h-[1.5px]'
                              : 'bg-[#c7c6ca] group-focus-within:bg-[#000000] group-focus-within:h-[1.5px]'
                            }`}
                        />
                      </div>

                        {/* Password */}
                        <div className="flex flex-col w-full mb-8 group">
                          <div className="flex items-center justify-between mb-1">
                              <label
                                htmlFor="login-password"
                                className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#5f5e61] transition-colors group-focus-within:text-[#000000]"
                              >
                                Password
                              </label>
                                <Link
                                  to="/forgot-password"
                                  className="text-xs text-[#191c1d] hover:text-[#5f5e61] underline-offset-4 hover:underline transition-colors"
                                >
                                  Forgot password?
                                </Link>
                              </div>
                                <AuthPasswordInput
                                  id="login-password"
                                  value={password}
                                  onChange={(val) => {
                                    setPassword(val);
                                    if (status !== 'idle') setStatus('idle');
                                  }}
                                  hasError={hasCredError}
                                  autoComplete="current-password"
                                />
                                <div
                                  className={`w-full h-[1px] transition-colors ${hasCredError
                                      ? 'bg-[#ba1a1a] h-[1.5px]'
                                      : 'bg-[#c7c6ca] group-focus-within:bg-[#000000] group-focus-within:h-[1.5px]'
                                    }`}
                                />

                                {/* Inline Status Feedback */}
                                <div aria-live="polite" className="min-h-[20px]">
                                  {status === 'emailUnverified' && (
                                    <p className="mt-2.5 text-[13px] text-[#5f5e61] leading-relaxed">
                                      Your email isn&apos;t verified yet.{' '}
                                      <button
                                        type="button"
                                        onClick={handleGoToVerify}
                                        className="text-[#000000] font-medium underline underline-offset-4 hover:opacity-75 transition-opacity ml-1 cursor-pointer"
                                      >
                                        Send a new code &rarr;
                                      </button>
                                    </p>
                                  )}

                                  {(status === 'invalidCredentials' || status === 'googleError') &&
                                    errorMessage && (
                                      <p className="mt-2.5 text-[13px] text-[#ba1a1a] leading-relaxed">
                                        {errorMessage}
                                      </p>
                                    )}
                                </div>
                              </div>

          <AuthSubmitButton type="submit" loading={isSubmitting}>
                                <span>Sign in</span>
                                <span className="font-editorial-inline text-lg italic font-normal">&rarr;</span>
                              </AuthSubmitButton>

                              <div className="w-full flex items-center justify-center my-6 select-none">
                                <span className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#77777b]">
                                  or
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={handleGoogleSignIn}
                                className="w-full bg-[#e7e8e9] text-[#191c1d] rounded-full py-4 px-8 text-base font-medium tracking-tight flex items-center justify-center gap-3 hover:bg-[#e1e3e4] active:scale-[0.99] transition-all duration-150 cursor-pointer"
                              >
                              <GoogleMark />
                              <span>Continue with Google</span>
                            </button>
                          </form>
                        </div>
                    </AuthLayout>
                    );
}

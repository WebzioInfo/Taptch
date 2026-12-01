import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getAuthState,
  resolvePostAuthRedirect,
  signUp,
  useSession,
} from '../lib/auth/client';
import { brandConfig } from '../config/brand';
import { env } from '../config/env';
import {
  AuthLayout,
  AuthPasswordInput,
  AuthSubmitButton,
  GoogleMark,
  PasswordStrengthBar,
} from '../components/auth/AuthLayout';

type RegisterStatus =
  | 'idle'
  | 'submitting'
  | 'fieldErrors'
  | 'emailExists'
  | 'googleError';

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data: session, isPending } = useSession();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<RegisterStatus>('idle');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const err = params.get('error');
    if (!err) return;

    setStatus('googleError');
    if (err === 'google_not_configured') {
      setGeneralError(
        'Google Sign-Up is awaiting credentials. Please configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.',
      );
    } else if (err === 'google_auth_failed') {
      setGeneralError('Google authorization was cancelled or failed. Please try again.');
    } else if (err === 'google_token_exchange_failed' || err === 'oauth_exchange_failed') {
      setGeneralError(
        'Could not verify Google account. Please try again or register with your email address.',
      );
    } else {
      setGeneralError(decodeURIComponent(err));
    }
  }, [location.search]);

  const handleGoogleSignUp = () => {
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
    setGeneralError(null);

    const nextErrors: FieldErrors = {};
    if (!name.trim()) {
      nextErrors.name = 'Enter your full name.';
    }
    if (!email.trim() || !email.includes('@')) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setStatus('fieldErrors');
      return;
    }

    setFieldErrors({});
    setStatus('submitting');

    try {
      const authRes = await signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });

      const searchParams = new URLSearchParams(location.search);
      const redirectParam = searchParams.get('redirect');

      if (authRes?.requiresVerification || !authRes?.session) {
        const query = new URLSearchParams({ email: email.trim().toLowerCase() });
        if (redirectParam) query.set('redirect', redirectParam);
        navigate(`/verify-otp?${query.toString()}`, { replace: true });
        return;
      }

      queryClient.clear();
      queryClient.setQueryData(['auth', 'session'], authRes);
      const redirectUrl = resolvePostAuthRedirect({
        redirectParam,
        fromState: (location.state as { from?: unknown } | null)?.from,
        systemRole: authRes?.user?.systemRole,
      });
      navigate(redirectUrl, { replace: true });
    } catch (err: any) {
      const errCode = err?.code;
      const msg = String(err?.message || '');
      if (errCode === 'EMAIL_EXISTS' || msg.toLowerCase().includes('already exists')) {
        setStatus('emailExists');
        setFieldErrors({ email: 'An account with this email already exists.' });
      } else {
        setStatus('fieldErrors');
        setGeneralError(msg || 'Registration failed. Try again with a different email.');
      }
    }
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

  return (
        <AuthLayout
          statement={
            <>
              Paper has your name. {brandConfig.name} has{' '}
              <em className="font-editorial-inline italic font-normal">the rest.</em>
            </>
          }
          topLink={{ label: 'Sign in →', to: `/login${location.search}` }}
        >
          <div className="flex flex-col w-full text-[#191c1d]">
            <p className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#77777b] mb-2">
              (Create account)
            </p>

            <h1 className="text-[32px] sm:text-[38px] leading-[1.1] tracking-[-0.02em] font-medium text-[#000000] mb-2">
              Make it{' '}
              <em className="font-editorial-inline italic font-normal">yours</em> in a
              minute.
            </h1>

            <p className="text-base text-[#46464a] mb-7">
              Create your account first. You&apos;ll choose how you&apos;ll use{' '}
              {brandConfig.name} right after.
            </p>

            <button
              type="button"
              onClick={handleGoogleSignUp}
              className="w-full bg-[#edeeef] hover:bg-[#e7e8e9] text-[#191c1d] font-medium text-base rounded-full py-3.5 px-6 flex items-center justify-center gap-3 transition-all active:scale-[0.98] cursor-pointer"
            >
              <GoogleMark />
              <span>Sign up with Google</span>
            </button>

            <p className="font-label-caps text-[11px] uppercase tracking-[0.14em] text-[#77777b] text-center my-5">
              or use email
            </p>

                  <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
                    {/* Full Name */}
                    <div className="group flex flex-col">
                      <label
                        htmlFor="register-name"
                        className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#46464a] mb-1"
                      >
                        Full name
                      </label>
                        <input
                          id="register-name"
                          name="fullName"
                          type="text"
                          autoComplete="name"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            if (fieldErrors.name) {
                              setFieldErrors((prev) => ({ ...prev, name: undefined }));
                            }
                          }}
                          placeholder="Aarav Sharma"
                          aria-invalid={Boolean(fieldErrors.name) || undefined}
                          className="w-full bg-transparent text-base lg:text-lg text-[#191c1d] placeholder:text-[#c7c6ca] py-2 outline-none"
                          required
                        />
                        <div
                          className={`w-full transition-all ${fieldErrors.name
                              ? 'h-[1.5px] bg-[#ba1a1a]'
                              : 'h-px bg-[#c7c6ca] group-focus-within:h-[2px] group-focus-within:bg-[#000000]'
                            }`}
                        />
                        <div aria-live="polite">
                          {fieldErrors.name && (
                            <p className="mt-1.5 text-[13px] text-[#ba1a1a]">{fieldErrors.name}</p>
                          )}
                        </div>
                      </div>

                          {/* Email */}
                          <div className="group flex flex-col">
                            <label
                              htmlFor="register-email"
                              className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#46464a] mb-1"
                            >
                              Email address
                            </label>
                              <input
                                id="register-email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => {
                                  setEmail(e.target.value);
                                  if (fieldErrors.email || status === 'emailExists') {
                                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                                    if (status === 'emailExists') setStatus('idle');
                                  }
                                }}
                                placeholder="name@work.com"
                                aria-invalid={Boolean(fieldErrors.email) || undefined}
                                className="w-full bg-transparent text-base lg:text-lg text-[#191c1d] placeholder:text-[#c7c6ca] py-2 outline-none"
                                required
                              />
                              <div
                                className={`w-full transition-all ${fieldErrors.email
                                    ? 'h-[1.5px] bg-[#ba1a1a]'
                                    : 'h-px bg-[#c7c6ca] group-focus-within:h-[2px] group-focus-within:bg-[#000000]'
                                  }`}
                              />
                              <div aria-live="polite">
                                {fieldErrors.email && (
                                  <p className="mt-1.5 text-[13px] text-[#ba1a1a]">
                                    {fieldErrors.email}{' '}
                                    {status === 'emailExists' && (
                                      <Link
                                        to={`/login${location.search}`}
                                        className="text-[#000000] underline underline-offset-4 font-medium ml-1"
                                      >
                                        Sign in instead &rarr;
                                      </Link>
                                    )}
                                  </p>
                                )}
                              </div>
                            </div>

                                {/* Password */}
                                <div className="group flex flex-col">
                                  <label
                                    htmlFor="register-password"
                                    className="font-label-caps text-xs uppercase tracking-[0.1em] text-[#46464a] mb-1"
                                  >
                                    Password (min. 8 characters)
                                  </label>
                                    <AuthPasswordInput
                                      id="register-password"
                                      value={password}
                                      onChange={(val) => {
                                        setPassword(val);
                                        if (fieldErrors.password) {
                                          setFieldErrors((prev) => ({ ...prev, password: undefined }));
                                        }
                                      }}
                                      hasError={Boolean(fieldErrors.password)}
                                      autoComplete="new-password"
                                      minLength={8}
                                    />
                                    <div
                                      className={`w-full transition-all ${fieldErrors.password
                                          ? 'h-[1.5px] bg-[#ba1a1a]'
                                          : 'h-px bg-[#c7c6ca] group-focus-within:h-[2px] group-focus-within:bg-[#000000]'
                                        }`}
                                    />
                                    <PasswordStrengthBar password={password} />
                                    <div aria-live="polite">
                                      {fieldErrors.password && (
                                        <p className="mt-1.5 text-[13px] text-[#ba1a1a]">{fieldErrors.password}</p>
                                      )}
                                    </div>
                                  </div>

                                    <div aria-live="polite">
                                      {generalError && (
                                        <p className="text-[13px] text-[#ba1a1a] leading-relaxed">{generalError}</p>
                                      )}
                                    </div>

                                    <AuthSubmitButton type="submit" loading={isSubmitting} className="mt-1">
                                      <span>Create account</span>
                                      <span className="font-editorial-inline text-lg italic font-normal">&rarr;</span>
                                    </AuthSubmitButton>
                                  </form>

                                      <p className="text-xs text-[#77777b] text-center mt-5">
                                        By continuing you agree to our{' '}
                                        <Link to="/pricing" className="underline underline-offset-4 hover:text-[#191c1d]">
                                          Terms
                                        </Link>{' '}
                                        and{' '}
                                        <Link to="/support" className="underline underline-offset-4 hover:text-[#191c1d]">
                                          Privacy Policy
                                        </Link>
                                        .
                                      </p>
                                    </div>
                              </AuthLayout>
                              );
}

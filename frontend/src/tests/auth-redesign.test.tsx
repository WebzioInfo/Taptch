// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { VerifyOtpPage } from '../pages/VerifyOtpPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { ApiClient } from '../services/api';

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

function renderApp(initialEntries: string[]) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() => {
    root.render(
      <MemoryRouter initialEntries={initialEntries}>
        <QueryClientProvider client={qc}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-otp" element={<VerifyOtpPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div data-testid="dashboard-screen">Dashboard Ready</div>} />
            </Route>
          </Routes>
        </QueryClientProvider>
      </MemoryRouter>,
    );
  });
  return qc;
}

async function flush(ms = 35) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('Auth Redesign & AccountTypeModal Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('Register omits accountType, shows field errors, and routes to VerifyOtp -> AccountTypeModal -> Dashboard', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') return { user: null, session: null };
      return null;
    });

    const postSpy = vi.spyOn(ApiClient, 'post').mockImplementation(async (url: string, body?: any) => {
      if (url === '/api/auth/sign-up/email') {
        expect(body.accountType).toBeUndefined();
        return {
          requiresVerification: true,
          email: body.email,
          user: { id: 'u-new', email: body.email, name: body.name, systemRole: 'user', accountType: null },
          session: null,
        };
      }
      if (url === '/api/auth/verify-otp') {
        if (body.code === '000000') {
          const err = new Error('That code does not match. Check and try again.') as Error & { code?: string };
          err.code = 'WRONG_CODE';
          throw err;
        }
        if (body.code === '999999') {
          const err = new Error('This code has expired. Request a new one.') as Error & { code?: string };
          err.code = 'EXPIRED';
          throw err;
        }
        return {
          user: { id: 'u-new', email: body.email, name: 'Aarav', systemRole: 'user', accountType: null },
          session: { token: 'tok-123', expiresAt: new Date(Date.now() + 86400000).toISOString() },
        };
      }
      if (url === '/api/auth/resend-otp') {
        return { ok: true };
      }
      return null;
    });

    vi.spyOn(ApiClient, 'patch').mockImplementation(async (url: string, body?: any) => {
      if (url === '/api/auth/account-type') {
        return { accountType: body.accountType };
      }
      return null;
    });

    renderApp(['/register']);
    await flush();

    // No account type radio/selector on Register
    expect(container.textContent).toContain('Make it yours in a minute.');
    expect(container.textContent).not.toContain('How will you use');

    // Empty submit triggers per-field errors
    const form = container.querySelector('form')!;
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await flush();
    expect(container.textContent).toContain('Enter your full name.');
    expect(container.textContent).toContain('Enter a valid email address.');
    expect(container.textContent).toContain('Password must be at least 8 characters.');

    // Fill valid fields
    const nameInput = container.querySelector('#register-name') as HTMLInputElement;
    const emailInput = container.querySelector('#register-email') as HTMLInputElement;
    const passInput = container.querySelector('#register-password') as HTMLInputElement;

    act(() => {
      setInputValue(nameInput, 'Aarav Sharma');
      setInputValue(emailInput, 'aarav@studio.in');
      setInputValue(passInput, 'StrongPass123!');
    });
    await flush();

    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await flush();

    // Verify OTP screen rendered with real email
    expect(postSpy).toHaveBeenCalledWith('/api/auth/sign-up/email', {
      name: 'Aarav Sharma',
      email: 'aarav@studio.in',
      password: 'StrongPass123!',
    });
    expect(container.textContent).toContain('Check your inbox.');
    expect(container.textContent).toContain('aarav@studio.in');

    const otpInput = container.querySelector('input[autocomplete="one-time-code"]') as HTMLInputElement;
    expect(otpInput).toBeTruthy();
    expect(otpInput.getAttribute('inputmode')).toBe('numeric');

    // Wrong code
    act(() => {
      setInputValue(otpInput, '000000');
    });
    await flush();
    expect(container.textContent).toContain('That code does not match. Check and try again.');

    // Expired code
    act(() => {
      setInputValue(otpInput, '999999');
    });
    await flush();
    expect(container.textContent).toContain('This code has expired. Request a new one.');

    // Correct code -> verified -> redirects to /dashboard -> AccountTypeModal opens
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') {
        return {
          user: { id: 'u-new', email: 'aarav@studio.in', name: 'Aarav', systemRole: 'user', accountType: null },
          session: { token: 'tok-123', expiresAt: new Date(Date.now() + 86400000).toISOString() },
        };
      }
      return null;
    });

    act(() => {
      setInputValue(otpInput, '123456');
    });
    await flush(600);

    expect(container.textContent).toContain('Dashboard Ready');
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain('How will you use');
    expect(dialog?.textContent).not.toContain('You can change this later in Settings.');

    // Continue disabled until selection
    const continueBtn = Array.from(dialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Continue'),
    ) as HTMLButtonElement;
    expect(continueBtn.disabled).toBe(true);

    // Select Personal -> Continue enabled -> saves & closes modal
    const personalBtn = Array.from(dialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Personal'),
    ) as HTMLButtonElement;
    act(() => {
      personalBtn.click();
    });
    await flush();
    expect(continueBtn.disabled).toBe(false);

    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') {
        return {
          user: { id: 'u-new', email: 'aarav@studio.in', name: 'Aarav', systemRole: 'user', accountType: 'personal' },
          session: { token: 'tok-123', expiresAt: new Date(Date.now() + 86400000).toISOString() },
        };
      }
      return null;
    });

    act(() => {
      continueBtn.click();
    });
    await flush();

    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  it('Returning user with existing accountType does NOT see AccountTypeModal', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') {
        return {
          user: { id: 'u-old', email: 'old@studio.in', name: 'Old User', systemRole: 'user', accountType: 'business' },
          session: { token: 'tok-old', expiresAt: new Date(Date.now() + 86400000).toISOString() },
        };
      }
      return null;
    });

    renderApp(['/dashboard']);
    await flush();

    expect(container.textContent).toContain('Dashboard Ready');
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  it('Login handles invalid credentials and unverified email routing to /verify-otp', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') return { user: null, session: null };
      return null;
    });

    vi.spyOn(ApiClient, 'post').mockImplementation(async (url: string, body?: any) => {
      if (url === '/api/auth/sign-in/email') {
        if (body.email === 'unverified@studio.in') {
          const err = new Error("Your email isn't verified yet.") as Error & { code?: string };
          err.code = 'EMAIL_UNVERIFIED';
          throw err;
        }
        throw new Error('Email or password is incorrect.');
      }
      if (url === '/api/auth/resend-otp') return { ok: true };
      return null;
    });

    renderApp(['/login']);
    await flush();

    const emailInput = container.querySelector('#login-email') as HTMLInputElement;
    const passInput = container.querySelector('#login-password') as HTMLInputElement;
    const form = container.querySelector('form')!;

    // Wrong credentials
    act(() => {
      setInputValue(emailInput, 'wrong@studio.in');
      setInputValue(passInput, 'badpass');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await flush();
    expect(container.textContent).toContain('Email or password is incorrect.');

    // Unverified email -> "Send a new code ->" routes to /verify-otp
    act(() => {
      setInputValue(emailInput, 'unverified@studio.in');
      setInputValue(passInput, 'Password123!');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await flush();
    expect(container.textContent).toContain("Your email isn't verified yet.");
    const sendNewBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Send a new code'),
    ) as HTMLButtonElement;
    expect(sendNewBtn).toBeTruthy();

    act(() => {
      sendNewBtn.click();
    });
    await flush();
    expect(container.textContent).toContain('Check your inbox.');
    expect(container.textContent).toContain('unverified@studio.in');
  });

  it('ForgotPassword -> sent stage -> ResetPassword -> success -> Sign in', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') return { user: null, session: null };
      return null;
    });

    vi.spyOn(ApiClient, 'post').mockImplementation(async (url: string) => {
      if (url === '/api/auth/forgot-password') {
        return { ok: true, message: 'If an account exists for that email, you will get a code in a moment.' };
      }
      if (url === '/api/auth/reset-password') {
        return { ok: true };
      }
      return null;
    });

    renderApp(['/forgot-password']);
    await flush();

    expect(container.textContent).toContain('Forgot it? No stress.');
    const forgotEmail = container.querySelector('#forgot-email') as HTMLInputElement;
    act(() => {
      setInputValue(forgotEmail, 'aarav@studio.in');
    });
    await flush();

    act(() => {
      container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await flush();

    expect(container.textContent).toContain('Code on its way.');
    expect(container.textContent).toContain('aarav@studio.in');

    // Enter 6-digit code -> navigates to /reset-password
    const otpInput = container.querySelector('input[autocomplete="one-time-code"]') as HTMLInputElement;
    act(() => {
      setInputValue(otpInput, '654321');
    });
    await flush();

    expect(container.textContent).toContain('Set a new password.');
    const newPass = container.querySelector('#reset-new-password') as HTMLInputElement;
    const confirmPass = container.querySelector('#reset-confirm-password') as HTMLInputElement;

    act(() => {
      setInputValue(newPass, 'NewSecurePass99!');
      setInputValue(confirmPass, 'NewSecurePass99!');
    });
    await flush();
    expect(container.textContent).toContain('Passwords match');

    act(() => {
      container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await flush();

    expect(container.textContent).toContain('Password updated.');
    const signInLink = Array.from(container.querySelectorAll('a')).find(
      (a) => a.getAttribute('href') === '/login' && a.textContent?.includes('Sign in'),
    );
    expect(signInLink).toBeTruthy();
  });
});

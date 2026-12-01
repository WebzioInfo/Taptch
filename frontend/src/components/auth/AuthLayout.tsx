import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { brandConfig } from '../../config/brand';
import { Ripple } from '../landing/Ripple';

interface AuthLayoutProps {
  /** Left black panel editorial statement (desktop only). */
  statement: React.ReactNode;
  /** Optional top-right navigation link in the form column. */
  topLink?: { label: string; to: string };
  /** Whether to show the split left black panel on desktop (default true). */
  showSidePanel?: boolean;
  children: React.ReactNode;
}

export function AuthLayout({
  statement,
  topLink,
  showSidePanel = true,
  children,
}: AuthLayoutProps) {
  const brandWord = `${brandConfig.name.toLowerCase()}.`;

  return (
    <div className="taptch-landing min-h-screen w-full flex flex-col lg:flex-row bg-[#f3f4f5] text-[#191c1d]">
      {showSidePanel && (
        <aside className="hidden lg:flex lg:w-[44%] min-h-screen bg-[#000000] text-[#f0f1f2] relative overflow-hidden flex-col justify-between p-12 xl:p-20 select-none">
          <div className="relative z-10">
            <Link
              to="/"
              className="text-[28px] font-medium tracking-[-0.03em] lowercase text-[#f0f1f2] hover:opacity-85 transition-opacity"
            >
              {brandWord}
            </Link>
          </div>

          <Ripple
            tone="dark"
            className="absolute -bottom-24 -left-24 w-[520px] h-[520px] opacity-20"
          />

          <div className="relative z-10 max-w-sm mt-auto pt-16">
            <p className="text-[32px] xl:text-[36px] leading-[1.15] tracking-[-0.02em] font-normal text-[#f0f1f2]">
              {statement}
            </p>
          </div>
        </aside>
      )}

      <div
        className={`w-full ${showSidePanel ? 'lg:w-[56%]' : 'lg:w-full'} min-h-screen bg-[#f3f4f5] flex flex-col justify-between p-6 sm:p-10 lg:px-20 lg:py-10`}
      >
        <div className="w-full flex justify-between items-center">
          <Link
            to="/"
            className={`${showSidePanel ? 'lg:invisible' : ''} text-[24px] font-medium tracking-[-0.03em] lowercase text-[#000000]`}
          >
            {brandWord}
          </Link>
          {topLink ? (
            <Link
              to={topLink.to}
              className="text-sm md:text-base text-[#46464a] hover:text-[#000000] transition-colors"
            >
              {topLink.label}
            </Link>
          ) : (
            <span />
          )}
        </div>

        <main className="w-full max-w-[400px] mx-auto my-auto py-8">{children}</main>

        <footer className="w-full flex justify-between items-center text-[11px] font-label-caps uppercase tracking-[0.12em] text-[#77777b]">
          <span>
            {brandConfig.name} &copy; {new Date().getFullYear()}
          </span>
          <div className="flex gap-6">
            <Link to="/pricing" className="hover:text-[#191c1d] transition-colors">
              Pricing
            </Link>
            <Link to="/support" className="hover:text-[#191c1d] transition-colors">
              Support
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}

export function GoogleMark() {
  return (
    <svg aria-hidden="true" className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
      <path
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.88c2.28-2.1 3.645-5.2 3.645-9.15z"
        fill="#4285F4"
      />
      <path
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.03 1.16-3.1 0-5.74-2.09-6.68-4.91H1.21v3.14C3.25 21.43 7.34 24 12 24z"
        fill="#34A853"
      />
      <path
        d="M5.28 14.29c-.24-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.57H1.21C.44 8.11 0 9.99 0 12s.44 3.89 1.21 5.43l4.11-3.14z"
        fill="#FBBC05"
      />
      <path
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.25 2.57 1.21 6.57l4.11 3.14c.94-2.82 3.58-4.96 6.68-4.96z"
        fill="#EA4335"
      />
    </svg>
  );
}

interface AuthSubmitButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  children: React.ReactNode;
}

export function AuthSubmitButton({
  loading = false,
  disabled,
  children,
  className = '',
  ...props
}: AuthSubmitButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`relative w-full rounded-full py-4 px-8 text-base font-medium tracking-tight flex items-center justify-center transition-all duration-150 ${
        disabled && !loading
          ? 'bg-[#e7e8e9] text-[#858384] cursor-not-allowed'
          : 'bg-[#000000] text-[#ffffff] hover:bg-[#1c1b1c] active:scale-[0.99] cursor-pointer'
      } ${className}`}
    >
      <span className={`inline-flex items-center justify-center gap-2 ${loading ? 'invisible' : ''}`}>
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <Loader2 className="w-5 h-5 animate-spin" strokeWidth={1.75} />
        </span>
      )}
    </button>
  );
}

export function AuthPasswordInput({
  id,
  value,
  onChange,
  placeholder = '••••••••',
  autoComplete = 'current-password',
  hasError = false,
  required = true,
  minLength,
  ariaDescribedBy,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  hasError?: boolean;
  required?: boolean;
  minLength?: number;
  ariaDescribedBy?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative w-full flex items-center">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        minLength={minLength}
        aria-invalid={hasError || undefined}
        aria-describedby={ariaDescribedBy}
        className="w-full bg-transparent border-0 py-2.5 pr-9 pl-0 text-base text-[#191c1d] placeholder:text-[#c7c6ca] focus:outline-none"
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-0 p-1 text-[#5f5e61] hover:text-[#000000] transition-colors cursor-pointer"
      >
        {visible ? (
          <Eye className="w-[18px] h-[18px]" strokeWidth={1.5} />
        ) : (
          <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.5} />
        )}
      </button>
    </div>
  );
}

export function getPasswordStrength(password: string): {
  score: number;
  label: string;
} {
  if (!password) return { score: 0, label: 'At least 8 characters' };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /\d/.test(password)) score += 1;
  if (password.length >= 12 || /[^A-Za-z0-9]/.test(password)) score += 1;

  const labels = [
    'At least 8 characters',
    'Weak',
    'Fair',
    'Strong',
    'Very strong',
  ];
  return { score, label: labels[score] || 'Fair' };
}

export function PasswordStrengthBar({ password }: { password: string }) {
  const { score, label } = getPasswordStrength(password);

  return (
    <div className="mt-2.5">
      <div aria-hidden="true" className="grid grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={`h-[2px] rounded-full transition-colors duration-300 ${
              idx < score ? 'bg-[#000000]' : 'bg-[#c7c6ca]'
            }`}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[11px] font-label-caps uppercase tracking-[0.1em] text-[#5f5e61]">
        {label}
      </p>
    </div>
  );
}

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (code: string) => void;
  hasError?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}

export function OtpInput({
  value,
  onChange,
  onComplete,
  hasError = false,
  disabled = false,
  ariaLabel = '6-digit verification code',
}: OtpInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [focused, setFocused] = useState(false);

  const digits = value.replace(/\D/g, '').slice(0, 6);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value.replace(/\D/g, '').slice(0, 6);
    onChange(next);
    if (next.length === 6 && onComplete) {
      onComplete(next);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted) {
      e.preventDefault();
      onChange(pasted);
      if (pasted.length === 6 && onComplete) {
        onComplete(pasted);
      }
    }
  };

  return (
    <div
      className="w-full relative select-none"
      onClick={() => inputRef.current?.focus()}
    >
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        value={digits}
        disabled={disabled}
        onChange={handleChange}
        onPaste={handlePaste}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        aria-label={ariaLabel}
        className="absolute inset-0 w-full h-full opacity-0 z-20 cursor-text"
      />

      <div className="flex items-end justify-between gap-2 w-full">
        {[0, 1, 2, 3, 4, 5].map((idx) => {
          const char = digits[idx] || '';
          const isCurrent = focused && idx === digits.length && digits.length < 6;
          const isFilled = Boolean(char);
          const lineColor = hasError
            ? 'bg-[#ba1a1a] h-[2px]'
            : isCurrent || isFilled
              ? 'bg-[#000000] h-[2px]'
              : 'bg-[#c7c6ca] h-[1px]';

          return (
            <div key={idx} className="flex-1 max-w-[48px] flex flex-col items-center">
              <div className="h-[52px] flex items-center justify-center font-mono text-[32px] sm:text-[36px] font-medium text-[#000000] tracking-tight">
                {char ? (
                  <span>{char}</span>
                ) : isCurrent ? (
                  <span className="inline-block w-[1.5px] h-[32px] bg-[#000000] animate-pulse" />
                ) : null}
              </div>
              <div className={`w-full transition-all duration-150 ${lineColor}`} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

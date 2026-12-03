import React, { useEffect, useState } from 'react';
import { ApiClient } from '../../services/api';
import { env } from '../../config/env';
import { validateUsernameFormat } from '../../config/reservedUsernames';
import { CheckCircle2, AlertCircle, Loader2, Lock } from 'lucide-react';

export interface UsernameInputProps {
  value: string;
  onChange: (value: string) => void;
  originalUsername?: string;
  isLocked?: boolean;
  label?: string;
  placeholder?: string;
  required?: boolean;
  onAvailabilityChange?: (available: boolean) => void;
  hasError?: boolean;
}

export function UsernameInput({
  value,
  onChange,
  originalUsername,
  isLocked = false,
  label = 'Public Username *',
  placeholder = 'john',
  required = true,
  onAvailabilityChange,
  hasError = false,
}: UsernameInputProps) {
  const [status, setStatus] = useState<'idle' | 'checking' | 'available' | 'unavailable'>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);

  const cleanValue = value.toLowerCase().trim();
  const baseUrl = env.nfcPublicBaseUrl || 'https://taptch.com';
  const publicUrl = cleanValue ? `${baseUrl}/${cleanValue}` : `${baseUrl}/username`;

  useEffect(() => {
    if (isLocked) {
      setStatus('available');
      setFeedback('Username is locked because an NFC card is linked to this profile.');
      onAvailabilityChange?.(true);
      return;
    }

    if (!cleanValue) {
      setStatus('idle');
      setFeedback(null);
      onAvailabilityChange?.(false);
      return;
    }

    // If editing and unchanged from original username, it is valid for this profile
    if (originalUsername && cleanValue === originalUsername.toLowerCase().trim()) {
      setStatus('available');
      setFeedback('Your current profile username');
      onAvailabilityChange?.(true);
      return;
    }

    const formatErr = validateUsernameFormat(cleanValue);
    if (formatErr) {
      setStatus('unavailable');
      setFeedback(formatErr);
      onAvailabilityChange?.(false);
      return;
    }

    setStatus('checking');
    setFeedback('Checking availability...');
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      try {
        const res = await ApiClient.get<{
          available: boolean;
          username: string;
          reason?: string;
        }>(`/api/v1/profiles/check-username/${encodeURIComponent(cleanValue)}`);
        if (cancelled) return;
        if (res?.available) {
          setStatus('available');
          setFeedback('Username is available');
          onAvailabilityChange?.(true);
        } else {
          setStatus('unavailable');
          setFeedback(res?.reason || 'Username is already taken.');
          onAvailabilityChange?.(false);
        }
      } catch {
        if (cancelled) return;
        // Fallback: format is valid, backend will re-validate on submit
        setStatus('idle');
        setFeedback(null);
        onAvailabilityChange?.(true);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cleanValue, originalUsername, isLocked, onAvailabilityChange]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
          {label}
        </label>
        {isLocked && (
          <span className="inline-flex items-center gap-1 text-xs font-medium uppercase tracking-[0.04em] text-[#191c1d] bg-[#e7e8e9] px-2.5 py-0.5 rounded-full">
            <Lock className="w-3 h-3" />
            <span>NFC Locked</span>
          </span>
        )}
      </div>

      <div
        className={`flex items-center justify-between rounded-full px-4 min-h-[44px] transition-all ${
          isLocked
            ? 'bg-[#e7e8e9] opacity-80'
            : hasError || status === 'unavailable'
              ? 'bg-[#ffdad6]/30 ring-1 ring-[#ba1a1a]'
              : status === 'available'
                ? 'bg-[#ffffff] ring-1 ring-[#166534]/40'
                : 'bg-[#ffffff] ring-1 ring-[#c7c6ca] focus-within:ring-2 focus-within:ring-[#000000]'
        }`}
      >
        <div className="flex items-center w-full min-w-0">
          <span className="text-[15px] text-[#4B4B4B] font-mono select-none shrink-0">
            taptch.com/
          </span>
          <input
            type="text"
            value={value}
            disabled={isLocked}
            required={required}
            maxLength={32}
            onChange={(e) => {
              const sanitized = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
              onChange(sanitized);
            }}
            placeholder={placeholder}
            aria-label="Profile Username"
            className="w-full px-1 py-2.5 text-[15px] font-medium text-[#191c1d] bg-transparent border-0 shadow-none focus:outline-none focus:ring-0 focus:shadow-none disabled:cursor-not-allowed"
          />
        </div>
        <div className="flex items-center shrink-0 ml-2">
          {status === 'checking' && <Loader2 className="w-4 h-4 text-[#4B4B4B] animate-spin" />}
          {status === 'available' && !isLocked && <CheckCircle2 className="w-4 h-4 text-[#166534]" />}
          {status === 'unavailable' && <AlertCircle className="w-4 h-4 text-[#ba1a1a]" />}
          {isLocked && <Lock className="w-4 h-4 text-[#4B4B4B]" />}
        </div>
      </div>

      {/* Live Public URL Preview & Availability */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <span className="font-mono text-[#4B4B4B] truncate">
          Public URL: <strong className="text-[#191c1d] font-medium">{publicUrl}</strong>
        </span>
        {feedback && (
          <span
            className={
              status === 'unavailable'
                ? 'text-[#ba1a1a] font-medium'
                : status === 'available'
                  ? 'text-[#166534] font-medium'
                  : 'text-[#4B4B4B]'
            }
          >
            {feedback}
          </span>
        )}
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, Link2 } from 'lucide-react';
import { ApiClient } from '../../services/api';

interface PersonalNfcUrlResponse {
  accountType: 'personal' | 'business';
  token: string | null;
  url: string | null;
}

export function PersonalNfcUrlBanner() {
  const [copied, setCopied] = useState(false);

  const { data, isLoading } = useQuery<PersonalNfcUrlResponse>({
    queryKey: ['personal-nfc-url'],
    queryFn: () => ApiClient.get<PersonalNfcUrlResponse>('/api/v1/profiles/personal-nfc-url'),
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 pt-5 sm:px-8" aria-label="Loading Taptch URL">
        <div className="flex flex-col gap-3 rounded-2xl border border-[#e1e3e4] bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="space-y-2 flex-1">
            <div className="h-3 w-28 animate-pulse rounded bg-[#ececef]" />
            <div className="h-4 w-56 animate-pulse rounded bg-[#ececef]" />
            <div className="h-3 w-72 animate-pulse rounded bg-[#f3f4f6]" />
          </div>
          <div className="h-9 w-20 animate-pulse rounded-full bg-[#ececef]" />
        </div>
      </div>
    );
  }

  if (!data || data.accountType !== 'personal' || !data.url) {
    return null;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(data.url!);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors in unsupported environments
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-5 sm:px-8">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#e1e3e4] bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5f5e61]">
            <Link2 className="h-3.5 w-3.5 text-[#111111]" />
            <span>Your Taptch URL</span>
          </div>
          <div className="mt-1 truncate font-mono text-sm font-medium text-[#111111]">
            {data.url}
          </div>
          <p className="mt-0.5 text-xs text-[#5f5e61]">
            One link for all your cards. Every tap opens your currently active profile.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#000000] px-4 text-xs font-medium text-white transition-colors hover:bg-[#1c1b1c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#000000]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

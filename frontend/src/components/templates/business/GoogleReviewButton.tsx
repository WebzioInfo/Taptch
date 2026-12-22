import React from 'react';
import { Star, ExternalLink } from 'lucide-react';

interface GoogleReviewButtonProps {
  url: string;
  className?: string;
}

export function GoogleReviewButton({ url, className = '' }: GoogleReviewButtonProps) {
  const cleanUrl = (url || '').trim();
  if (!cleanUrl) return null;

  let href = '';
  try {
    const parsed = new URL(cleanUrl.startsWith('http') ? cleanUrl : `https://${cleanUrl}`);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      href = parsed.toString();
    }
  } catch {
    return null;
  }
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`flex w-full items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-left shadow-sm hover:bg-[#F9FAFB] transition-colors ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
          <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[#111827] leading-tight">
            Review us on Google
          </p>
          <p className="text-[11px] text-[#6B7280] mt-0.5 truncate">
            Share your experience in 30 seconds
          </p>
        </div>
      </div>
      <ExternalLink className="w-4 h-4 text-[#6B7280] shrink-0" />
    </a>
  );
}

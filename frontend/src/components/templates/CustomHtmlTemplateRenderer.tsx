import { useUpiQrDataUrl } from './layouts/template-helpers';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  buildIsolatedPreviewSrcDoc,
  type CompiledTemplatePackage,
  type CustomTemplateProfileInput,
} from '@/lib/custom-template-renderer';

interface CustomHtmlTemplateRendererProps {
  compiledPackage: CompiledTemplatePackage;
  profile: CustomTemplateProfileInput;
  className?: string;
}

/**
 * Renders a compiled profile in an isolated iframe using the admin preview pipeline.
 */
export function CustomHtmlTemplateRenderer({
  compiledPackage,
  profile,
  className,
}: CustomHtmlTemplateRendererProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [frameHeight, setFrameHeight] = useState<number>(720);

  const isSampleUpi = Boolean((profile.customFields as { isSampleUpi?: boolean } | null)?.isSampleUpi);
  const upiId =
    (profile.customFields?.upiId || '').trim();
  const upiPayeeName =
    (profile.customFields?.upiPayeeName || '').trim() || profile.displayName || 'Payee';

  const upiQrDataUrl = useUpiQrDataUrl(isSampleUpi || profile.upiQrDataUrl ? '' : upiId, upiPayeeName);

  const enrichedProfile = useMemo(
    () => ({
      ...profile,
      upiQrDataUrl: profile.upiQrDataUrl || upiQrDataUrl || null,
    }),
    [profile, upiQrDataUrl],
  );

  const srcDoc = useMemo(
    () => buildIsolatedPreviewSrcDoc(compiledPackage, enrichedProfile),
    [compiledPackage, enrichedProfile],
  );

  const handleLoad = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    try {
      const doc = iframe.contentDocument;
      if (!doc) return;
      const exchangeHeading = /^(get in touch|exchange (?:contact )?details|contact exchange)[.!?]?$/i;
      doc.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading) => {
        if (!exchangeHeading.test(heading.textContent?.trim() || '')) return;
        (heading.closest('section, [role="region"]') || heading).remove();
      });
      doc.querySelectorAll('form').forEach((form) => form.remove());
      const measured = Math.max(
        doc.documentElement?.scrollHeight || 0,
        doc.body?.scrollHeight || 0,
        640,
      );
      setFrameHeight(measured);
    } catch {
      // keep default height if cross-origin
    }
  }, []);

  return (
    <iframe
      ref={iframeRef}
      title={profile.displayName ? `${profile.displayName} Profile` : 'Profile Template Preview'}
      srcDoc={srcDoc}
      onLoad={handleLoad}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      style={{ height: `${frameHeight}px` }}
      className={className || 'w-full border-0 block bg-transparent'}
      data-custom-template="iframe"
    />
  );
}

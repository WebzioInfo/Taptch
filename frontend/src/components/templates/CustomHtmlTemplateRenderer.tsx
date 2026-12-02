import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
 * Renders a compiled HTML+CSS profile template using the exact same isolated
 * iframe srcDoc pipeline as Admin Template Preview so typography, CSS rules,
 * media queries, and placeholders render identically everywhere.
 */
export function CustomHtmlTemplateRenderer({
  compiledPackage,
  profile,
  className,
}: CustomHtmlTemplateRendererProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [frameHeight, setFrameHeight] = useState<number>(720);
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string | null>(null);

  const isSampleUpi = Boolean((profile.customFields as { isSampleUpi?: boolean } | null)?.isSampleUpi);
  const upiId =
    profile.customFields?.showUpi === false ? '' : (profile.customFields?.upiId || '').trim();
  const upiPayeeName =
    (profile.customFields?.upiPayeeName || '').trim() || profile.displayName || 'Payee';

  useEffect(() => {
    if (!upiId || isSampleUpi) {
      setUpiQrDataUrl(null);
      return;
    }
    let cancelled = false;
    const uri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiPayeeName)}&cu=INR`;
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(uri, {
          width: 240,
          margin: 1,
          color: { dark: '#111111', light: '#FFFFFF' },
        }),
      )
      .then((url) => {
        if (!cancelled) setUpiQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setUpiQrDataUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [upiId, upiPayeeName, isSampleUpi]);

  const enrichedProfile = useMemo(
    () => ({
      ...profile,
      upiQrDataUrl: upiQrDataUrl || profile.upiQrDataUrl || null,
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

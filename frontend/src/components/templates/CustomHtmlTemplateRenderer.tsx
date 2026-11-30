import React, { useEffect, useMemo, useRef } from 'react';
import {
  renderCustomTemplateHtml,
  type CompiledTemplatePackage,
  type CustomTemplateProfileInput,
} from '@/lib/custom-template-renderer';

interface CustomHtmlTemplateRendererProps {
  compiledPackage: CompiledTemplatePackage;
  profile: CustomTemplateProfileInput;
  className?: string;
}

/**
 * Renders an uploaded HTML+CSS profile template using Shadow DOM isolation
 * so template CSS never leaks into the host Taptch application and the original
 * design is preserved faithfully.
 */
export function CustomHtmlTemplateRenderer({
  compiledPackage,
  profile,
  className,
}: CustomHtmlTemplateRendererProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  const renderedHtml = useMemo(
    () => renderCustomTemplateHtml(compiledPackage.sanitizedHtml, profile),
    [compiledPackage.sanitizedHtml, profile],
  );

  const rawCss = compiledPackage.rawCss || compiledPackage.scopedCss || '';

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // Use Shadow DOM when available for complete CSS isolation
    if (typeof host.attachShadow === 'function') {
      const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
      shadow.innerHTML = `<style>:host{display:block;width:100%;}*,*::before,*::after{box-sizing:border-box;}${rawCss}</style><div class="taptch-tpl-root">${renderedHtml}</div>`;
    }
  }, [rawCss, renderedHtml]);

  const supportsShadow =
    typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.attachShadow === 'function';

  if (supportsShadow) {
    return <div ref={hostRef} className={className || 'w-full min-h-full'} data-custom-template="shadow" />;
  }

  // Fallback for test environments without Shadow DOM
  return (
    <div className={`taptch-tpl-root w-full min-h-full ${className || ''}`} data-custom-template="scoped">
      <style>{compiledPackage.scopedCss || rawCss}</style>
      <div dangerouslySetInnerHTML={{ __html: renderedHtml }} />
    </div>
  );
}

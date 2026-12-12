// @vitest-environment jsdom
import React, { act } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import {
  PHONE_PREVIEW_PROFILE_PATH,
  PhoneProfilePreview,
} from '../components/landing/PhoneProfilePreview';

describe('PhoneProfilePreview', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  let observerCallback: ((entries: Array<{ isIntersecting: boolean }>) => void) | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    observerCallback = null;

    class MockIntersectionObserver {
      constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
        observerCallback = cb;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('uses /rikhash constant and lazy-mounts the sandboxed iframe when nearing viewport', () => {
    expect(PHONE_PREVIEW_PROFILE_PATH).toBe('/rikhash');

    act(() => {
      root.render(<PhoneProfilePreview />);
    });

    // Before intersection, iframe is not mounted yet
    expect(container.querySelector('iframe')).toBeNull();

    // Trigger IntersectionObserver
    act(() => {
      observerCallback?.([{ isIntersecting: true }]);
    });

    const iframe = container.querySelector('iframe');
    expect(iframe).toBeTruthy();
    expect(iframe?.getAttribute('src')).toBe('/rikhash?embed=1');
    expect(iframe?.getAttribute('title')).toBe('Live Taptch profile preview');
    expect(iframe?.getAttribute('loading')).toBe('lazy');
    expect(iframe?.getAttribute('tabindex')).toBe('0');
    expect(iframe?.getAttribute('referrerpolicy')).toBe('strict-origin-when-cross-origin');
    expect(iframe?.getAttribute('sandbox')).toBe(
      'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads',
    );
  });

  it('shows Preview unavailable + Retry after 10s timeout if iframe does not load', () => {
    vi.useFakeTimers();

    act(() => {
      root.render(<PhoneProfilePreview />);
    });
    act(() => {
      observerCallback?.([{ isIntersecting: true }]);
    });

    act(() => {
      vi.advanceTimersByTime(10_001);
    });

    expect(container.textContent).toContain('Preview unavailable');
    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Retry'),
    );
    expect(retryBtn).toBeTruthy();
  });
});

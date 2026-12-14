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

  it('uses /rikhash constant and eagerly mounts the sandboxed iframe immediately on page open', () => {
    expect(PHONE_PREVIEW_PROFILE_PATH).toBe('/rikhash');

    act(() => {
      root.render(<PhoneProfilePreview />);
    });

    const iframe = container.querySelector('iframe');
    expect(iframe).toBeTruthy();
    expect(iframe?.getAttribute('src')).toBe('/rikhash?embed=1');
    expect(iframe?.getAttribute('title')).toBe('Live Taptch profile preview');
    expect(iframe?.getAttribute('loading')).toBe('eager');
    expect(iframe?.getAttribute('tabindex')).toBe('0');
    expect(iframe?.getAttribute('referrerpolicy')).toBe('strict-origin-when-cross-origin');
    expect(iframe?.getAttribute('sandbox')).toBe(
      'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads',
    );
  });

  it('renders fallback interactive profile instead of an error screen when iframe times out or fails', () => {
    vi.useFakeTimers();

    act(() => {
      root.render(<PhoneProfilePreview />);
    });

    act(() => {
      vi.advanceTimersByTime(4_501);
    });

    expect(container.textContent).not.toContain('Preview unavailable');
    expect(container.textContent).not.toContain('Unable to connect');
    expect(container.querySelector('[data-testid="phone-preview-fallback"]')).toBeTruthy();
    expect(container.textContent).toContain('Alex Morgan');
  });

  it('switches to fallback profile when iframe posts taptch-embed-error', () => {
    act(() => {
      root.render(<PhoneProfilePreview />);
    });

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: { type: 'taptch-embed-error' },
        }),
      );
    });

    expect(container.querySelector('[data-testid="phone-preview-fallback"]')).toBeTruthy();
    expect(container.querySelector('iframe')).toBeNull();
  });
});

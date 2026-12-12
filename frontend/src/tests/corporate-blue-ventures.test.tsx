// @vitest-environment jsdom
import React, { act } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { CorporateBlueVenturesRow } from '../components/templates/business/CorporateBlueVenturesRow';

function makeVentures(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `v-${i + 1}`,
    name: `Venture ${i + 1}`,
    role: 'Partner',
  }));
}

describe('CorporateBlueVenturesRow', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('shows no dots for 1 venture or when all cards fit without scrolling', () => {
    act(() => {
      root.render(<CorporateBlueVenturesRow ventures={makeVentures(1)} />);
    });
    expect(container.querySelector('[role="tablist"]')).toBeNull();

    act(() => {
      root.render(<CorporateBlueVenturesRow ventures={makeVentures(2)} />);
    });
    // In jsdom, scrollWidth === clientWidth === 0 so !isScrollable -> no dots
    expect(container.querySelector('[role="tablist"]')).toBeNull();
  });

  it('shows 3 accessible dots for 3 overflowing ventures and caps at 5 sliding-window dots for 8 ventures', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(600);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);

    act(() => {
      root.render(<CorporateBlueVenturesRow ventures={makeVentures(3)} />);
    });

    const region = container.querySelector('[role="region"][aria-label="Ventures"]');
    expect(region?.getAttribute('tabindex')).toBe('0');

    const tabs3 = container.querySelectorAll('[role="tab"]');
    expect(tabs3.length).toBe(3);
    expect(tabs3[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs3[0].getAttribute('aria-label')).toBe('Show venture 1 of 3: Venture 1');

    act(() => {
      (tabs3[2] as HTMLButtonElement).click();
    });
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      inline: 'start',
      block: 'nearest',
    });

    act(() => {
      root.render(<CorporateBlueVenturesRow ventures={makeVentures(8)} />);
    });
    const tabs8 = container.querySelectorAll('[role="tab"]');
    expect(tabs8.length).toBe(5);
  });
});

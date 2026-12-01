// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Button } from '../components/ui/button';
import { ModalContentSkeleton, InlineLoader } from '../components/ui/loading';

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

describe('Global Button Loading & Shared Skeleton Components', () => {
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('Button disables, sets aria-busy, renders spinner and loadingText when loading=true', () => {
    act(() => {
      root.render(
        <Button loading={true} loadingText="Saving...">
          Save Changes
        </Button>,
      );
    });

    const btn = container.querySelector('button') as HTMLButtonElement;
    expect(btn).toBeTruthy();
    expect(btn.disabled).toBe(true);
    expect(btn.getAttribute('aria-busy')).toBe('true');
    expect(btn.textContent).toContain('Saving...');
    expect(btn.querySelector('svg')).toBeTruthy();
  });

  it('ModalContentSkeleton and InlineLoader render accessible loading indicators', () => {
    act(() => {
      root.render(
        <div>
          <InlineLoader label="Verifying..." />
          <ModalContentSkeleton rows={3} />
        </div>,
      );
    });

    expect(container.textContent).toContain('Verifying...');
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
  });
});

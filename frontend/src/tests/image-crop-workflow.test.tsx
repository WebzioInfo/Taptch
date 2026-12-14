// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getTemplateAvatarCropSpec } from '../components/builder/cropImage';
import { ImageUploadField } from '../components/builder/ImageUploadField';
import { ApiClient } from '../services/api';

describe('Instagram-Style Profile Image Cropping Workflow', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.restoreAllMocks();
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-crop-url');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-crop-url');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    }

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

  it('derives dynamic crop aspect ratio from the active profile template', () => {
    expect(getTemplateAvatarCropSpec('dark-premium').aspectRatio).toBe(1);
    expect(getTemplateAvatarCropSpec('indigo-banner').aspectRatio).toBe(1);
    expect(getTemplateAvatarCropSpec('teal-bento').aspectRatio).toBe(1);
    expect(getTemplateAvatarCropSpec('corporate-blue').aspectRatio).toBe(1);
    expect(getTemplateAvatarCropSpec('terracotta-hero').aspectRatio).toBeCloseTo(4 / 5, 4);
    expect(getTemplateAvatarCropSpec('cinematic-noir').aspectRatio).toBeCloseTo(3 / 4, 4);
  });

  it('opens ImageCropModal on file selection instead of uploading immediately, and restores state on Cancel', async () => {
    const postSpy = vi.spyOn(ApiClient, 'post');
    const onChange = vi.fn();

    await act(async () => {
      root.render(
        <ImageUploadField
          label="Profile Photo / Avatar"
          value="https://example.com/existing.jpg"
          onChange={onChange}
          category="avatar"
          enableCrop
          cropAspectRatio={1}
          cropAspectLabel="1:1 Square"
        />,
      );
    });

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).toBeTruthy();

    const file = new File(['fake-png-bytes'], 'avatar.png', { type: 'image/png' });
    await act(async () => {
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(postSpy).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Crop Profile Photo');
    expect(document.body.textContent).toContain('1:1 Square');
    expect(document.body.textContent).toContain('Apply Crop');
    expect(document.body.querySelector('input[type="range"]')).toBeTruthy();

    const cancelBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Cancel',
    ) as HTMLButtonElement;
    expect(cancelBtn).toBeTruthy();

    await act(async () => {
      cancelBtn.click();
    });

    expect(document.body.textContent).not.toContain('Crop Profile Photo');
    expect(onChange).not.toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-crop-url');
  });
});

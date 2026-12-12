import { describe, it, expect } from 'vitest';
import {
  extractOrderItemDesign,
  hasRealDesignSnapshotJson,
  sanitizeAssetUrl,
} from '../modules/admin/order-design-snapshot.util';

describe('Order Item Design Snapshot Extraction', () => {
  it('returns empty state (hasSavedDesign = false) when order item only has capturedAt stub', () => {
    const stubJson = JSON.stringify({ capturedAt: '2026-12-01T10:00:00.000Z' });
    expect(hasRealDesignSnapshotJson(stubJson)).toBe(false);

    const extracted = extractOrderItemDesign({
      orderItem: {
        designSnapshotJson: stubJson,
        designPreviewUrl: '/branding/cards/default-card-preview.png',
      },
      orderMaterial: 'pvc',
    });

    expect(extracted.hasSavedDesign).toBe(false);
    expect(extracted.designSnapshot).toBeNull();
    expect(extracted.enteredFields).toEqual([]);
    expect(extracted.assets).toEqual([]);
  });

  it('extracts SimpleCardStudio CardDesign snapshot, entered fields, and Cloudinary logo asset', () => {
    const frontJson = JSON.stringify({
      productId: 'prod_metal_black',
      variantId: 'var_metal_black',
      material: 'metal',
      surface: 'black',
      front: {
        template: 'executive-minimal',
        fontFamily: "'Inter', sans-serif",
        casing: 'uppercase',
        spacing: 'wide',
        foil: 'gold',
        name: 'Aarav Mehta',
        title: 'Founder & CEO',
        extra: '+91 98765 00000',
      },
      back: {
        qr: { enabled: true, data: 'https://taptch.com/aarav', position: 'center', size: 168 },
        logo: {
          url: 'https://res.cloudinary.com/taptch/image/upload/v1/logos/aarav.png',
          publicId: 'logos/aarav',
          position: 'top-left',
          scale: 1,
        },
      },
    });

    const snapJson = JSON.stringify({
      designId: 'design-123',
      name: 'Executive Metal Card',
      cardType: 'metal',
      frontCanvasJson: frontJson,
      capturedAt: '2026-12-10T09:00:00.000Z',
    });

    const extracted = extractOrderItemDesign({
      orderItem: { designId: 'design-123', designSnapshotJson: snapJson },
      product: { material: 'metal', colorName: 'Brushed Black', color: '#181B20', finish: 'brushed' },
      orderMaterial: 'metal',
    });

    expect(extracted.hasSavedDesign).toBe(true);
    expect(extracted.designSnapshot?.material).toBe('metal');
    expect(extracted.designSnapshot?.finish).toBe('gold');
    expect(extracted.designSnapshot?.hasBackSide).toBe(true);
    expect(extracted.enteredFields.map((f) => [f.key, f.value])).toContainEqual([
      'name',
      'Aarav Mehta',
    ]);
    expect(extracted.enteredFields.map((f) => [f.key, f.value])).toContainEqual([
      'qrUrl',
      'https://taptch.com/aarav',
    ]);
    expect(extracted.assets).toEqual([
      {
        kind: 'logo',
        label: 'Uploaded Logo',
        url: 'https://res.cloudinary.com/taptch/image/upload/v1/logos/aarav.png',
        publicId: 'logos/aarav',
      },
    ]);
  });

  it('rejects unsafe javascript: URLs during asset sanitization', () => {
    expect(sanitizeAssetUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeAssetUrl('https://res.cloudinary.com/demo/image/upload/sample.png')).toBe(
      'https://res.cloudinary.com/demo/image/upload/sample.png',
    );
  });
});

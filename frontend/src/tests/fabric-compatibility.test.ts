import { describe, expect, it } from 'vitest';
import { Rect } from '../utils/fabric';
import { safeSerializeCanvas } from '../utils/canvasJson';

describe('Saved card compatibility', () => {
  it('keeps top-left coordinates when cloning an existing design element', async () => {
    const rect = new Rect({ left: 45, top: 17, width: 30, height: 20 });
    const clone = await rect.clone();
    expect(clone).toMatchObject({ originX: 'left', originY: 'top', left: 45, top: 17 });
  });

  it('includes protected layer metadata in the serialized design', () => {
    const rect = new Rect({ width: 10, height: 15 });
    Object.assign(rect, { id: 'qr-layer', isProtected: true, isQRCode: true });
    // [MOCK] Use real Fabric object serialization without a browser canvas.
    const canvas = {
      getObjects: () => [rect],
      toObject: (fields: string[]) => ({ objects: [rect.toObject(fields as never[])] }),
    };
    expect(JSON.parse(safeSerializeCanvas(canvas)).objects[0]).toMatchObject({
      id: 'qr-layer', isProtected: true, isQRCode: true,
    });
  });
});

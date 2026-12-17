import { FabricObject } from 'fabric';

// Existing designs and placement calculations use top-left coordinates.
Object.assign(FabricObject.ownDefaults, { originX: 'left', originY: 'top' });
export * from 'fabric';

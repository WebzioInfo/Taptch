import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  type CardDesign,
  type VariantTheme,
  FOIL_ACCENT_HEX,
} from '../../types/cardDesign';
import { defaultBrandConfig } from '../../config/brand';
import {
  createProceduralSurfaceMaps,
  resolveProceduralMaterial,
  type ProceduralMaterialConfig,
} from '../../studio/materials/proceduralCardMaterials';

const CARD_WIDTH = 3.172;
const CARD_HEIGHT = 2.0;
const CARD_RADIUS = 0.14;
const CARD_DEPTH = 0.036;
const CARD_BEVEL = 0.008;

let cachedWebGLSupport: boolean | null = null;

export function isWebGLSupported(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
  ) {
    cachedWebGLSupport = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    cachedWebGLSupport = Boolean(gl);
  } catch {
    cachedWebGLSupport = false;
  }
  return cachedWebGLSupport;
}

function extractFontName(fontFamily: string): string {
  const match = fontFamily.match(/['"]([^'"]+)['"]/);
  return match ? match[1] : fontFamily.split(',')[0].trim();
}

function createRoundedCardGeometry(): THREE.ExtrudeGeometry {
  const w = CARD_WIDTH;
  const h = CARD_HEIGHT;
  const r = CARD_RADIUS;
  const x = -w / 2;
  const y = -h / 2;

  const shape = new THREE.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: CARD_DEPTH,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: CARD_BEVEL,
    bevelThickness: CARD_BEVEL,
    curveSegments: 24,
  });

  geo.center();

  // Normalize UVs to [0, 1] across the card face so procedural maps align cleanly
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const totalW = w + CARD_BEVEL * 2;
  const totalH = h + CARD_BEVEL * 2;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(i, (px + totalW / 2) / totalW, (py + totalH / 2) / totalH);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createRoundedFacePlaneGeometry(): THREE.ShapeGeometry {
  const w = CARD_WIDTH;
  const h = CARD_HEIGHT;
  const r = CARD_RADIUS;
  const x = -w / 2;
  const y = -h / 2;

  const shape = new THREE.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  const geo = new THREE.ShapeGeometry(shape, 24);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(i, (px + w / 2) / w, (py + h / 2) / h);
  }
  uv.needsUpdate = true;
  return geo;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawContactlessIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  engravedShadow: string,
) {
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 24;
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = engravedShadow;
  ctx.shadowBlur = 1.5;
  ctx.shadowOffsetY = 1;

  // 3 contactless arcs matching Lucide/SVG artwork
  ctx.beginPath();
  ctx.moveTo(12, 2);
  ctx.quadraticCurveTo(18, 12, 12, 22);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(8, 5);
  ctx.quadraticCurveTo(13, 12, 8, 19);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(4, 8);
  ctx.quadraticCurveTo(7.5, 12, 4, 16);
  ctx.stroke();
  ctx.restore();
}

function drawSpacedWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  letterSpacingPx: number,
  align: 'left' | 'center',
): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return y;

  const measureSpaced = (str: string) => {
    if (!letterSpacingPx) return ctx.measureText(str).width;
    let total = 0;
    for (let i = 0; i < str.length; i++) {
      total += ctx.measureText(str[i]).width + (i < str.length - 1 ? letterSpacingPx : 0);
    }
    return total;
  };

  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (measureSpaced(candidate) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);

  let curY = y;
  for (const line of lines) {
    const totalW = measureSpaced(line);
    let drawX = align === 'center' ? x - totalW / 2 : x;
    if (!letterSpacingPx) {
      ctx.fillText(line, drawX, curY);
    } else {
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        ctx.fillText(ch, drawX, curY);
        drawX += ctx.measureText(ch).width + letterSpacingPx;
      }
    }
    curY += lineHeight;
  }
  return curY;
}

function renderFrontTexture(
  design: CardDesign,
  theme: VariantTheme,
  matConfig: ProceduralMaterialConfig,
): THREE.CanvasTexture {
  const w = 1050;
  const h = 662;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  const accentColor =
    design.front.foil === theme.defaultFoil
      ? theme.accent
      : FOIL_ACCENT_HEX[design.front.foil] || theme.accent;

  const primaryText = design.front.textColor || theme.primaryText;
  const secondaryText = design.front.textColor || theme.secondaryText;
  const isSignature = design.front.template === 'signature-identity';
  const isUpper = design.front.casing === 'uppercase';

  const engravedShadow = matConfig.isLightSurface
    ? 'rgba(0, 0, 0, 0.16)'
    : 'rgba(0, 0, 0, 0.55)';

  if (isSignature) {
    ctx.save();
    ctx.strokeStyle = theme.borderColor;
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, 28, 28, w - 56, h - 56, 30);
    ctx.stroke();
    ctx.restore();
  }

  // Top-right contactless NFC symbol
  drawContactlessIcon(ctx, w - 106, 56, 48, accentColor, engravedShadow);

  const fontName = extractFontName(design.front.fontFamily);
  const rawName = (design.front.name || 'YOUR NAME').trim();
  const displayName = isUpper ? rawName.toUpperCase() : rawName;
  const nameLen = rawName.length;
  const nameFontSize = nameLen > 30 ? 32 : nameLen > 22 ? 38 : nameLen > 14 ? 44 : 50;

  const rawTitle = (design.front.title || '').trim();
  const displayTitle = isUpper ? rawTitle.toUpperCase() : rawTitle;
  const titleFontSize = rawTitle.length > 35 ? 20 : rawTitle.length > 24 ? 22 : 24;

  const extraText = (design.front.extra || '').trim();

  const spacingRatio =
    design.front.spacing === 'ultra'
      ? 0.22
      : design.front.spacing === 'wide'
        ? 0.14
        : 0.05;

  const align: 'left' | 'center' = isSignature ? 'center' : 'left';
  const anchorX = isSignature ? w / 2 : 74;
  const maxTextWidth = isSignature ? w - 180 : w - 160;

  // Vertical centering
  let cursorY = 268;
  if (isSignature) {
    ctx.save();
    ctx.fillStyle = accentColor;
    ctx.shadowColor = engravedShadow;
    ctx.shadowBlur = 2;
    ctx.shadowOffsetY = 1;
    ctx.fillRect(w / 2 - 42, cursorY - 40, 84, 4);
    ctx.restore();
  }

  ctx.save();
  ctx.textBaseline = 'top';
  ctx.fillStyle = primaryText;
  ctx.shadowColor = engravedShadow;
  ctx.shadowBlur = matConfig.material === 'metal' ? 2.5 : 1;
  ctx.shadowOffsetY = matConfig.material === 'metal' ? 1.5 : 0.8;
  ctx.font = `500 ${nameFontSize}px "${fontName}", sans-serif`;

  cursorY = drawSpacedWrappedText(
    ctx,
    displayName,
    anchorX,
    cursorY,
    maxTextWidth,
    nameFontSize * 1.18,
    nameFontSize * spacingRatio,
    align,
  );

  if (displayTitle) {
    cursorY += 12;
    ctx.fillStyle = secondaryText;
    ctx.font = `400 ${titleFontSize}px "${fontName}", sans-serif`;
    cursorY = drawSpacedWrappedText(
      ctx,
      displayTitle,
      anchorX,
      cursorY,
      maxTextWidth,
      titleFontSize * 1.25,
      titleFontSize * spacingRatio,
      align,
    );
  }

  if (extraText) {
    cursorY += 14;
    ctx.fillStyle = secondaryText;
    ctx.font = `300 21px "JetBrains Mono", "Geist Mono", monospace`;
    drawSpacedWrappedText(
      ctx,
      extraText,
      anchorX,
      cursorY,
      maxTextWidth,
      28,
      21 * 0.12,
      align,
    );
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function drawTintedLogo(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement,
  dx: number,
  dy: number,
  targetHeight: number,
  tintColor: string,
  shadowColor: string,
) {
  const aspect =
    logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0
      ? logoImg.naturalWidth / logoImg.naturalHeight
      : 1419 / 1254;
  const targetWidth = Math.round(targetHeight * aspect);

  const off = document.createElement('canvas');
  off.width = targetWidth * 2;
  off.height = targetHeight * 2;
  const octx = off.getContext('2d');
  if (!octx) return;

  octx.drawImage(logoImg, 0, 0, off.width, off.height);
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = tintColor;
  octx.fillRect(0, 0, off.width, off.height);

  ctx.save();
  ctx.shadowColor = shadowColor;
  ctx.shadowBlur = 1.5;
  ctx.shadowOffsetY = 1;
  ctx.drawImage(off, dx, dy, targetWidth, targetHeight);
  ctx.restore();
}

function renderBackTexture(
  design: CardDesign,
  theme: VariantTheme,
  matConfig: ProceduralMaterialConfig,
  qrImage: HTMLImageElement | null,
  brandLogoImg: HTMLImageElement | null,
): THREE.CanvasTexture {
  const w = 1050;
  const h = 662;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  const accentColor =
    design.front.foil === theme.defaultFoil
      ? theme.accent
      : FOIL_ACCENT_HEX[design.front.foil] || theme.accent;
  const engravedShadow = matConfig.isLightSurface
    ? 'rgba(0, 0, 0, 0.16)'
    : 'rgba(0, 0, 0, 0.55)';

  // Top-left: exact "taptch." wordmark matching physical reference
  const brandWord = `${defaultBrandConfig.name.toLowerCase()}.`;
  ctx.save();
  ctx.fillStyle = accentColor;
  ctx.shadowColor = engravedShadow;
  ctx.shadowBlur = 1.5;
  ctx.shadowOffsetY = 1;
  ctx.font = `600 32px "Inter", "Manrope", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(brandWord, 64, 54);
  ctx.restore();

  // Center QR code container
  if (design.back.qr.enabled) {
    const boxSize = 248;
    const bx = (w - boxSize) / 2;
    const by = (h - boxSize) / 2;

    ctx.save();
    ctx.fillStyle =
      theme.surface === 'white' || matConfig.isLightSurface
        ? 'rgba(17, 24, 39, 0.05)'
        : 'rgba(255, 255, 255, 0.08)';
    ctx.strokeStyle = theme.borderColor;
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, bx, by, boxSize, boxSize, 26);
    ctx.fill();
    ctx.stroke();

    if (qrImage) {
      ctx.drawImage(qrImage, bx + 16, by + 16, 216, 216);
    }
    ctx.restore();
  }

  // Bottom-right: actual Taptch NFC logo asset preserving original proportions
  if (brandLogoImg) {
    const logoH = 56;
    const aspect =
      brandLogoImg.naturalWidth > 0 && brandLogoImg.naturalHeight > 0
        ? brandLogoImg.naturalWidth / brandLogoImg.naturalHeight
        : 1419 / 1254;
    const logoW = Math.round(logoH * aspect);
    drawTintedLogo(
      ctx,
      brandLogoImg,
      w - 64 - logoW,
      h - 54 - logoH,
      logoH,
      accentColor,
      engravedShadow,
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

interface CardMeshProps {
  side: 'front' | 'back';
  design: CardDesign;
  theme: VariantTheme;
  qrDataUrl: string;
  tilt?: { x: number; y: number };
}

const CardMesh: React.FC<CardMeshProps> = ({
  side,
  design,
  theme,
  qrDataUrl,
  tilt,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const matConfig = useMemo(() => resolveProceduralMaterial(theme), [theme]);

  const cardGeo = useMemo(() => createRoundedCardGeometry(), []);
  const faceGeo = useMemo(() => createRoundedFacePlaneGeometry(), []);

  useEffect(() => {
    return () => {
      cardGeo.dispose();
      faceGeo.dispose();
    };
  }, [cardGeo, faceGeo]);

  const surfaceMaps = useMemo(
    () => createProceduralSurfaceMaps(matConfig),
    [matConfig],
  );

  useEffect(() => {
    return () => {
      surfaceMaps.dispose();
    };
  }, [surfaceMaps]);

  const frontTex = useMemo(
    () => renderFrontTexture(design, theme, matConfig),
    [design, theme, matConfig],
  );

  useEffect(() => {
    return () => {
      frontTex.dispose();
    };
  }, [frontTex]);

  const [qrImg, setQrImg] = React.useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!qrDataUrl) {
      setQrImg(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setQrImg(img);
    };
    img.src = qrDataUrl;
    return () => {
      cancelled = true;
    };
  }, [qrDataUrl]);

  const [brandLogoImg, setBrandLogoImg] = React.useState<HTMLImageElement | null>(null);
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) setBrandLogoImg(img);
    };
    img.src = defaultBrandConfig.assets.logoLightUrl || '/assets/brand/taptch-logo-white.png';
    return () => {
      cancelled = true;
    };
  }, []);

  const backTex = useMemo(
    () => renderBackTexture(design, theme, matConfig, qrImg, brandLogoImg),
    [design, theme, matConfig, qrImg, brandLogoImg],
  );

  useEffect(() => {
    return () => {
      backTex.dispose();
    };
  }, [backTex]);

  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const targetRotY =
      (side === 'back' ? Math.PI : 0) + ((tilt?.y ?? 0) * Math.PI) / 180;
    const targetRotX = ((tilt?.x ?? 0) * Math.PI) / 180;

    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, targetRotY, 1 - Math.exp(-10 * dt));
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, targetRotX, 1 - Math.exp(-10 * dt));
  });

  const faceOffsetZ = CARD_DEPTH / 2 + CARD_BEVEL + 0.002;

  return (
    <group ref={groupRef}>
      {/* Extruded 3D Card Body with Non-Reflective Satin/Matte Material */}
      <mesh geometry={cardGeo}>
        <meshStandardMaterial
          color="#FFFFFF"
          map={surfaceMaps.colorMap}
          roughnessMap={surfaceMaps.roughnessMap}
          bumpMap={surfaceMaps.bumpMap}
          bumpScale={matConfig.bumpScale}
          metalness={matConfig.metalness}
          roughness={matConfig.roughness}
          envMapIntensity={0}
        />
      </mesh>

      {/* Front Customization Layer */}
      <mesh geometry={faceGeo} position={[0, 0, faceOffsetZ]}>
        <meshStandardMaterial
          map={frontTex}
          transparent
          depthWrite={false}
          roughness={0.85}
          metalness={0}
          envMapIntensity={0}
        />
      </mesh>

      {/* Back Customization Layer */}
      <mesh
        geometry={faceGeo}
        position={[0, 0, -faceOffsetZ]}
        rotation={[0, Math.PI, 0]}
      >
        <meshStandardMaterial
          map={backTex}
          transparent
          depthWrite={false}
          roughness={0.85}
          metalness={0}
          envMapIntensity={0}
        />
      </mesh>
    </group>
  );
};

export interface ProceduralCard3DProps {
  side: 'front' | 'back';
  design: CardDesign;
  theme: VariantTheme;
  qrDataUrl: string;
  tilt?: { x: number; y: number };
}

export const ProceduralCard3D: React.FC<ProceduralCard3DProps> = ({
  side,
  design,
  theme,
  qrDataUrl,
  tilt,
}) => {
  return (
    <div
      className="w-full h-full relative"
      style={{
        filter: 'drop-shadow(0 18px 28px rgba(15, 23, 42, 0.16))',
      }}
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 3.65], fov: 35 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={2.45} />
        <hemisphereLight args={['#ffffff', '#e5e7eb', 0.45]} />

        <CardMesh
          side={side}
          design={design}
          theme={theme}
          qrDataUrl={qrDataUrl}
          tilt={tilt}
        />
      </Canvas>
    </div>
  );
};

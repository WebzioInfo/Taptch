import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import {
  type CardProduct,
  getCardFinish,
  getCardMaterial,
} from '../WalletShowcase/walletTypes';
import {
  createFallbackCardTexture,
  createLeatherPbrMaps,
} from './leatherPbrMaps';

export type WalletPouchMachineState =
  | 'CLOSED'
  | 'UNLOCKING'
  | 'OPENING'
  | 'CARDS_REVEALED'
  | 'CARD_SELECTED'
  | 'CLOSING';

interface Wallet3DPouchSceneProps {
  products: CardProduct[];
  machineState: WalletPouchMachineState;
  selectedCardId: string | null;
  openTriggerCount?: number;
  prefersReducedMotion: boolean;
  onPhaseChange: (next: WalletPouchMachineState) => void;
  onSelectCard: (product: CardProduct) => void;
}

function createRoundedBottomRectShape(w: number, h: number, rBottom: number, rTop = 0.04) {
  const hw = w / 2;
  const hh = h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, hh - rTop);
  shape.quadraticCurveTo(-hw, hh, -hw + rTop, hh);
  shape.lineTo(hw - rTop, hh);
  shape.quadraticCurveTo(hw, hh, hw, hh - rTop);
  shape.lineTo(hw, -hh + rBottom);
  shape.quadraticCurveTo(hw, -hh, hw - rBottom, -hh);
  shape.lineTo(-hw + rBottom, -hh);
  shape.quadraticCurveTo(-hw, -hh, -hw, -hh + rBottom);
  shape.closePath();
  return shape;
}

function createStrapShape(w: number, h: number) {
  const hw = w / 2;
  const r = hw;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, -(h - r));
  shape.absarc(0, -(h - r), r, 0, -Math.PI, true);
  shape.closePath();
  return shape;
}

interface PouchCardProps {
  product: CardProduct;
  index: number;
  total: number;
  isMobile: boolean;
  isInteractive: boolean;
  isRevealed: boolean;
  isSelected: boolean;
  anySelected: boolean;
  prefersReducedMotion: boolean;
  onSelect: (product: CardProduct) => void;
}

function PouchCard({
  product,
  index,
  total,
  isMobile,
  isInteractive,
  isRevealed,
  isSelected,
  anySelected,
  prefersReducedMotion,
  onSelect,
}: PouchCardProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const materialType = getCardMaterial(product);
  const finish = getCardFinish(product);
  const isMetal = materialType === 'Metal';

  const fallbackTex = useMemo(
    () => createFallbackCardTexture(product.name, materialType, finish),
    [product.name, materialType, finish],
  );
  const [cardTex, setCardTex] = useState<THREE.Texture>(fallbackTex);

  useEffect(() => {
    setCardTex(fallbackTex);
    if (!product.imageUrl) return;
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      product.imageUrl,
      (loaded) => {
        if (cancelled) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        setCardTex(loaded);
      },
      undefined,
      () => { },
    );
    return () => {
      cancelled = true;
    };
  }, [product.imageUrl, fallbackTex]);

  useEffect(() => {
    return () => {
      fallbackTex.dispose();
    };
  }, [fallbackTex]);

  // Front pocket top rim sits at y = +0.56.
  // Tucked closed: center y = -0.36 (top edge at +0.12, completely inside the taller sealed pouch).
  // Desktop: uniform stepped fan (0.125 step) preserving existing desktop appearance.
  // Mobile: wider stepped fan (0.245 step) giving ~32-36px of comfortable touch area per card.
  const closedY = -0.36;
  const cardStep = isMobile ? 0.265 : 0.125;
  const baseOpenY = isMobile ? 0.34 : 0.44;
  const openY = baseOpenY + index * cardStep;
  const restZ = 0.042 - index * 0.014;
  const restRotZ = 0;
  // Exact exposed strip height for non-overlapping mobile/desktop touch target
  const exposedStripHeight = isSelected ? 0.48 : index === 0 ? (isMobile ? 0.26 : 0.36) : cardStep;

  useEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;

    const dur = prefersReducedMotion ? 0.01 : isRevealed ? 0.65 : 0.45;
    gsap.killTweensOf(grp.position);
    gsap.killTweensOf(grp.rotation);

    if (!isRevealed) {
      gsap.to(grp.position, {
        x: 0,
        y: closedY,
        z: restZ,
        duration: dur,
        delay: prefersReducedMotion ? 0 : Math.max(0, total - 1 - index) * 0.03,
        ease: 'power3.inOut',
      });
      gsap.to(grp.rotation, {
        x: 0,
        y: 0,
        z: 0,
        duration: dur,
        ease: 'power3.inOut',
      });
      return;
    }

    if (isSelected) {
      // Selected card rises slightly higher (~45% exposed), nudges forward, keeps original orientation & stays in pocket
      gsap.to(grp.position, {
        x: 0,
        y: openY + 0.22,
        z: 0.055,
        duration: dur,
        ease: 'power3.out',
      });
      gsap.to(grp.rotation, {
        x: 0,
        y: 0,
        z: 0,
        duration: dur,
        ease: 'power3.out',
      });
    } else {
      const hoverLift = hovered && isInteractive ? 0.06 : 0;
      const dimDrop = anySelected ? -0.05 : 0;
      gsap.to(grp.position, {
        x: 0,
        y: openY + hoverLift + dimDrop,
        z: restZ,
        duration: dur,
        delay: isRevealed && !anySelected && !hovered && !prefersReducedMotion ? index * 0.07 : 0,
        ease: 'power3.out',
      });
      gsap.to(grp.rotation, {
        x: 0,
        y: 0,
        z: restRotZ,
        duration: dur,
        ease: 'power2.out',
      });
    }
  }, [
    isRevealed,
    isSelected,
    anySelected,
    hovered,
    isInteractive,
    closedY,
    openY,
    restZ,
    restRotZ,
    index,
    prefersReducedMotion,
  ]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (hovered && isInteractive) {
      document.body.style.cursor = 'pointer';
    } else if (!hovered) {
      document.body.style.cursor = 'auto';
    }
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered, isInteractive]);

  return (
    <group
      ref={groupRef}
      position={[0, closedY, restZ]}
      onClick={(e) => {
        if (!isInteractive) return;
        e.stopPropagation();
        onSelect(product);
      }}
      onPointerOver={(e) => {
        if (!isInteractive) return;
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <RoundedBox args={[1.52, 0.96, 0.014]} radius={0.045} smoothness={4} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={cardTex}
          metalness={isMetal ? 0.88 : 0.05}
          roughness={isMetal ? 0.22 : 0.46}
          clearcoat={isMetal ? 0.35 : 0.16}
          clearcoatRoughness={isMetal ? 0.2 : 0.35}
        />
      </RoundedBox>
      {/* Dedicated non-overlapping hit target over ONLY the visually exposed upper strip */}
      {isInteractive && (
        <mesh
          position={[0, 0.48 - exposedStripHeight / 2, 0.025]}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(product);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
          }}
          onPointerOut={() => setHovered(false)}
        >
          <planeGeometry args={[1.52, exposedStripHeight]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

function PouchRig({
  products,
  machineState,
  selectedCardId,
  openTriggerCount = 0,
  prefersReducedMotion,
  onPhaseChange,
  onSelectCard,
}: Wallet3DPouchSceneProps) {
  const { size } = useThree();
  const isMobile = size.width < 640;

  const strapPivotRef = useRef<THREE.Group>(null);
  const flapPivotRef = useRef<THREE.Group>(null);
  const rearUpperRef = useRef<THREE.Mesh>(null);
  const snapCapRef = useRef<THREE.Group>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hoveredClosed, setHoveredClosed] = useState(false);

  const pbrMaps = useMemo(() => createLeatherPbrMaps(512), []);

  const rearGeo = useMemo(() => {
    const shape = createRoundedBottomRectShape(1.76, 2.08, 0.36, 0.04);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 6,
      curveSegments: 24,
    });
    geo.center();
    return geo;
  }, []);

  const rearUpperGeo = useMemo(() => {
    const shape = createRoundedBottomRectShape(1.74, 1.5, 0.28, 0.14);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 6,
      curveSegments: 24,
    });
    geo.center();
    return geo;
  }, []);

  const frontPocketGeo = useMemo(() => {
    const shape = createRoundedBottomRectShape(1.76, 1.92, 0.36, 0.03);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.034,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.012,
      bevelSegments: 6,
      curveSegments: 24,
    });
    geo.center();
    return geo;
  }, []);

  const flapGeo = useMemo(() => {
    const shape = createRoundedBottomRectShape(1.76, 0.3, 0.06, 0.04);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 4,
    });
    geo.center();
    return geo;
  }, []);

  const strapGeo = useMemo(() => {
    const shape = createStrapShape(0.34, 0.9);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 3,
    });
    return geo;
  }, []);

  // Fine tonal navy perimeter stitches (subtle craftsmanship, not thick decorative dashes)
  const stitchPositions = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    for (let y = 0.48; y >= -1.08; y -= 0.085) {
      pts.push([-0.8, y, 0.104]);
      pts.push([0.8, y, 0.104]);
    }
    for (let x = -0.56; x <= 0.56; x += 0.09) {
      pts.push([x, -1.3, 0.104]);
    }
    return pts;
  }, []);

  useEffect(() => {
    return () => {
      pbrMaps.dispose();
      rearGeo.dispose();
      rearUpperGeo.dispose();
      frontPocketGeo.dispose();
      flapGeo.dispose();
      strapGeo.dispose();
      timelineRef.current?.kill();
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [pbrMaps, rearGeo, rearUpperGeo, frontPocketGeo, flapGeo, strapGeo]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (hoveredClosed && machineState === 'CLOSED') {
      document.body.style.cursor = 'pointer';
    } else if (!hoveredClosed) {
      document.body.style.cursor = 'auto';
    }
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredClosed, machineState]);

  const leatherMatProps = useMemo(
    () => ({
      map: pbrMaps.albedoMap,
      normalMap: pbrMaps.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: pbrMaps.roughnessMap,
      roughness: 0.56,
      metalness: 0.06,
      clearcoat: 0.16,
      clearcoatRoughness: 0.42,
    }),
    [pbrMaps],
  );

  const rearUpperOpenY = isMobile ? 1.38 : 0.88;
  const lastTriggerRef = useRef(openTriggerCount);

  useEffect(() => {
    if (openTriggerCount > lastTriggerRef.current) {
      lastTriggerRef.current = openTriggerCount;
      if (machineState === 'CLOSED') {
        handleOpenClick();
      }
    }
  });

  // Trigger GSAP opening sequence
  const handleOpenClick = () => {
    if (machineState !== 'CLOSED') return;

    const strap = strapPivotRef.current;
    const flap = flapPivotRef.current;
    const rearUpper = rearUpperRef.current;
    const snapCap = snapCapRef.current;

    if (prefersReducedMotion || !strap || !flap || !rearUpper || !snapCap) {
      if (snapCap) snapCap.position.z = 0.075;
      if (strap) {
        strap.rotation.set(-3.12, 0, 0);
        strap.position.z = -0.095;
      }
      if (flap) flap.rotation.x = -2.95;
      if (rearUpper) rearUpper.position.y = rearUpperOpenY;
      onPhaseChange('CARDS_REVEALED');
      return;
    }

    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    timelineRef.current?.kill();
    onPhaseChange('UNLOCKING');

    const tl = gsap.timeline({
      onComplete: () => {
        onPhaseChange('CARDS_REVEALED');
      },
      onReverseComplete: () => {
        onPhaseChange('CLOSED');
      },
    });
    timelineRef.current = tl;

    // Phase 2 (0.00s - 0.40s): Snap cap separates mechanically from socket & strap lifts vertically
    tl.to(snapCap.position, {
      z: 0.082,
      duration: 0.22,
      ease: 'back.out(1.6)',
    }, 0);
    tl.to(strap.rotation, {
      x: -0.35,
      duration: 0.28,
      ease: 'power2.out',
    }, 0.12);

    // Phase 3 (0.32s - 1.05s): Strap rotates strictly vertically upwards & slightly backwards to rest behind/above the card stack
    tl.add(() => onPhaseChange('OPENING'), 0.32);
    tl.to(strap.rotation, {
      x: -3.12,
      duration: 0.73,
      ease: 'power3.inOut',
    }, 0.32);
    tl.to(strap.position, {
      z: -0.095,
      duration: 0.73,
      ease: 'power3.inOut',
    }, 0.32);

    // Phase 4 (0.42s - 1.17s): Upper leather flap opens & continuous rear wall extends upward to support the full card stack
    tl.to(flap.rotation, {
      x: -2.95,
      duration: 0.75,
      ease: 'power3.inOut',
    }, 0.42);
    tl.to(rearUpper.position, {
      y: rearUpperOpenY,
      duration: 0.75,
      ease: 'power3.inOut',
    }, 0.42);
  };

  // Trigger reverse closing when machineState becomes CLOSING (cards tuck in first, then rear wall, flap & strap close)
  useEffect(() => {
    if (machineState !== 'CLOSING') return;
    if (prefersReducedMotion || !timelineRef.current) {
      if (strapPivotRef.current) {
        strapPivotRef.current.rotation.set(0, 0, 0);
        strapPivotRef.current.position.z = 0.105;
      }
      if (flapPivotRef.current) flapPivotRef.current.rotation.x = 0;
      if (rearUpperRef.current) rearUpperRef.current.position.y = -0.05;
      if (snapCapRef.current) snapCapRef.current.position.z = 0.038;
      onPhaseChange('CLOSED');
      return;
    }

    closeTimerRef.current = setTimeout(() => {
      timelineRef.current?.timeScale(1.05).reverse();
    }, 420);

    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [machineState, prefersReducedMotion, onPhaseChange]);

  const isRevealed =
    machineState === 'CARDS_REVEALED' || machineState === 'CARD_SELECTED';
  const isInteractive = isRevealed;
  const scale = isMobile ? 0.82 : 0.96;
  const rigY = isMobile ? -0.26 : -0.08;

  const blockLeatherRay = (e: { stopPropagation: () => void }) => {
    if (machineState !== 'CLOSED') {
      e.stopPropagation();
    }
  };

  return (
    <group
      scale={scale}
      position={[0, rigY, 0]}
      rotation={[0, 0, 0]}
      onClick={machineState === 'CLOSED' ? handleOpenClick : undefined}
      onPointerOver={() => {
        if (machineState === 'CLOSED') setHoveredClosed(true);
      }}
      onPointerOut={() => setHoveredClosed(false)}
    >
      {/* 1. Rear Continuous Leather Panel + Extending Upper Support Wall */}
      <mesh
        geometry={rearGeo}
        position={[0, -0.32, -0.06]}
        castShadow
        receiveShadow
        onClick={blockLeatherRay}
        onPointerOver={blockLeatherRay}
      >
        <meshPhysicalMaterial {...leatherMatProps} />
      </mesh>
      <mesh
        ref={rearUpperRef}
        geometry={rearUpperGeo}
        position={[0, -0.05, -0.061]}
        castShadow
        receiveShadow
        onClick={blockLeatherRay}
        onPointerOver={blockLeatherRay}
      >
        <meshPhysicalMaterial {...leatherMatProps} />
      </mesh>

      {/* Left, Right & Bottom Integrated Leather Gussets */}
      <RoundedBox args={[0.065, 1.56, 0.14]} radius={0.025} smoothness={3} position={[-0.84, -0.22, 0.01]} castShadow onClick={blockLeatherRay} onPointerOver={blockLeatherRay}>
        <meshPhysicalMaterial {...leatherMatProps} />
      </RoundedBox>
      <RoundedBox args={[0.065, 1.56, 0.14]} radius={0.025} smoothness={3} position={[0.84, -0.22, 0.01]} castShadow onClick={blockLeatherRay} onPointerOver={blockLeatherRay}>
        <meshPhysicalMaterial {...leatherMatProps} />
      </RoundedBox>
        <RoundedBox args={[1.04, 0.055, 0.11]} radius={0.022} smoothness={3} position={[0, -1.31, 0.01]} castShadow onClick={blockLeatherRay} onPointerOver={blockLeatherRay}>
          <meshPhysicalMaterial {...leatherMatProps} />
        </RoundedBox>

        {/* Dark Navy Inner Compartment Lining */}
        <mesh position={[0, -0.2, -0.02]} receiveShadow onClick={blockLeatherRay} onPointerOver={blockLeatherRay}>
          <boxGeometry args={[1.64, 1.6, 0.02]} />
          <meshStandardMaterial color="#070C16" roughness={0.9} />
        </mesh>

        {/* 2. Stacked Dynamic NFC Cards Inside Compartment */}
        {products.slice(0, 6).map((product, idx) => (
          <PouchCard
            key={product.id}
            product={product}
            index={idx}
            total={Math.min(products.length, 6)}
            isMobile={isMobile}
            isInteractive={isInteractive}
            isRevealed={isRevealed}
            isSelected={selectedCardId === product.id}
            anySelected={Boolean(selectedCardId)}
            prefersReducedMotion={prefersReducedMotion}
            onSelect={onSelectCard}
          />
        ))}

        {/* 3. Lowered Integrated Front Leather Pocket (exposes upper cards cleanly!) */}
        <mesh
          geometry={frontPocketGeo}
          position={[0, -0.4, 0.072]}
          castShadow
          receiveShadow
          onClick={blockLeatherRay}
          onPointerOver={blockLeatherRay}
        >
          <meshPhysicalMaterial {...leatherMatProps} />
        </mesh>

        {/* Fine Tonal Navy Perimeter Stitching on Front Pocket */}
        {stitchPositions.map((pos, idx) => (
          <mesh key={idx} position={pos} onClick={blockLeatherRay} onPointerOver={blockLeatherRay}>
            <boxGeometry args={[0.012, 0.026, 0.004]} />
            <meshStandardMaterial color="#1E2E47" roughness={0.65} />
          </mesh>
        ))}

        {/* Restrained Brushed Gunmetal Snap-Lock Socket (mounted on front pocket) */}
        <group position={[0, 0.14, 0.098]} onClick={blockLeatherRay} onPointerOver={blockLeatherRay}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.072, 0.018, 32]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.88} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0, 0.008]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.014, 24]} />
            <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.32} />
          </mesh>
        </group>

        {/* 4. Hinged Upper Leather Flap (seals top opening when closed, folds cleanly behind when open) */}
        <group ref={flapPivotRef} position={[0, 0.72, -0.04]} onClick={blockLeatherRay} onPointerOver={blockLeatherRay}>
          <RoundedBox args={[1.76, 0.055, 0.16]} radius={0.022} smoothness={3} position={[0, 0, 0.065]} castShadow>
            <meshPhysicalMaterial {...leatherMatProps} />
          </RoundedBox>
          <mesh geometry={flapGeo} position={[0, -0.14, 0.105]} castShadow receiveShadow>
            <meshPhysicalMaterial {...leatherMatProps} />
          </mesh>
        </group>

        {/* 5. Top-Center Hinged Vertical Navy Locking Strap + Restrained Snap Cap (lifts straight vertically upwards) */}
        <group ref={strapPivotRef} position={[0, 0.72, 0.105]}>
          <RoundedBox args={[0.34, 0.055, 0.14]} radius={0.02} smoothness={3} position={[0, 0.01, -0.045]} castShadow>
            <meshPhysicalMaterial {...leatherMatProps} />
          </RoundedBox>
          <mesh geometry={strapGeo} position={[0, 0.01, 0.008]} castShadow receiveShadow>
            <meshPhysicalMaterial {...leatherMatProps} />
          </mesh>

          {/* Brushed Gunmetal/Silver Snap Cap */}
          <group ref={snapCapRef} position={[0, -0.58, 0.038]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.07, 0.07, 0.02, 32]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0, 0.008]} scale={[1, 1, 0.38]}>
              <sphereGeometry args={[0.066, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#E2E8F0" metalness={0.92} roughness={0.2} />
            </mesh>
          </group>
        </group>
    </group>
  );
}

export default function Wallet3DPouchScene(props: Wallet3DPouchSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 0.08, 5.75], fov: 32 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      className="w-full h-full touch-pan-y"
    >
      <ambientLight intensity={0.42} />
      <directionalLight
        position={[3.5, 5.5, 4.5]}
        intensity={1.15}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <spotLight position={[-3.5, 3.2, 3.2]} intensity={0.6} angle={0.45} penumbra={0.85} />
      <directionalLight position={[0, 2, -4]} intensity={0.55} />

      <Suspense fallback={null}>
        <Environment preset="studio" environmentIntensity={0.45} />
        <PouchRig {...props} />
        <ContactShadows
          position={[0, -1.48, 0]}
          opacity={0.38}
          scale={6.5}
          blur={2.4}
          far={2.6}
        />
      </Suspense>
    </Canvas>
  );
}

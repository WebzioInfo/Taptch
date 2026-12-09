import { useCallback, useEffect, useRef, useState } from 'react';
import { WALLET_FRAMES } from '../components/taptch/WalletShowcase/walletTypes';

export type WalletState =
  | 'closed'
  | 'opening'
  | 'open'
  | 'selecting'
  | 'details'
  | 'returning'
  | 'closing';

const SEQUENCE_DURATION_MS = 1350;

export function useWalletAnimation() {
  const [walletState, setWalletState] = useState<WalletState>('closed');
  const [framesReady, setFramesReady] = useState(false);

  const frameElementsRef = useRef<Array<HTMLImageElement | null>>([]);
  const activeFrameRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  const showFrame = useCallback((nextIdx: number) => {
    const clamped = Math.max(0, Math.min(WALLET_FRAMES.length - 1, nextIdx));
    if (activeFrameRef.current === clamped && frameElementsRef.current[clamped]?.style.opacity === '1') {
      return;
    }
    frameElementsRef.current.forEach((el, idx) => {
      if (!el) return;
      el.style.opacity = idx === clamped ? '1' : '0';
    });
    activeFrameRef.current = clamped;
  }, []);

  // Preload & decode all 9 wallet frames on mount
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      WALLET_FRAMES.map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.src = src;
            if (img.decode) {
              img.decode().then(() => resolve()).catch(() => resolve());
            } else {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            }
          }),
      ),
    ).then(() => {
      if (!cancelled) setFramesReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const cancelPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => cancelPlayback, [cancelPlayback]);

  const playSequence = useCallback(
    (from: number, to: number, targetState: WalletState) => {
      cancelPlayback();
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        showFrame(to);
        setWalletState(targetState);
        return;
      }

      const startTime = performance.now();
      const totalSteps = WALLET_FRAMES.length - 1;

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / SEQUENCE_DURATION_MS);
        // Smooth ease-in-out cubic
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const idx = Math.round(from + (to - from) * eased);
        showFrame(idx);

        if (t < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          showFrame(to);
          rafRef.current = null;
          setWalletState(targetState);
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [cancelPlayback, showFrame],
  );

  const openWallet = useCallback(() => {
    if (walletState !== 'closed') return;
    setWalletState('opening');
    playSequence(0, WALLET_FRAMES.length - 1, 'open');
  }, [walletState, playSequence]);

  const closeWallet = useCallback(() => {
    if (walletState !== 'open') return;
    setWalletState('closing');
    playSequence(WALLET_FRAMES.length - 1, 0, 'closed');
  }, [walletState, playSequence]);

  const jumpToOpen = useCallback(() => {
    cancelPlayback();
    showFrame(WALLET_FRAMES.length - 1);
    setWalletState('details');
  }, [cancelPlayback, showFrame]);

  return {
    walletState,
    setWalletState,
    framesReady,
    frameElementsRef,
    showFrame,
    openWallet,
    closeWallet,
    jumpToOpen,
  };
}

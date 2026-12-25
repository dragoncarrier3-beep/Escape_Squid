import { useEffect, RefObject } from 'react';
import { useGameStore } from '../stores/gameStore';

const SWIPE_THRESHOLD = 40;

export function useTouchControls(containerRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let startX = 0;
    let startY = 0;
    let handled = false;

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      startX = touch.clientX;
      startY = touch.clientY;
      handled = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (handled) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      const { isRacing, lane, setLane, jump, slide } = useGameStore.getState();
      if (!isRacing) return;

      if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
        handled = true;
        if (dx > 0) setLane(lane + 1);
        else setLane(lane - 1);
      } else if (Math.abs(dy) > SWIPE_THRESHOLD && Math.abs(dy) > Math.abs(dx)) {
        handled = true;
        if (dy < 0) jump();
        else slide();
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, [containerRef]);
}

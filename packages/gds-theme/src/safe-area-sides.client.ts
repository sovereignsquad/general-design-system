'use client';

import { useEffect, useLayoutEffect } from 'react';

/**
 * Which side insets the `--gds-safe-area-inset-left` and `-right` tokens carry on a phone held
 * sideways: `both` as the browser reports them, `camera` on the side of the camera only.
 */
export type GdsSafeAreaSides = 'both' | 'camera';

const CAMERA_SIDE_ATTRIBUTE = 'data-gds-safe-area-camera';

/** A browser can report the new insets after its last rotation event. */
const LATE_INSETS_MS = 450;

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * `window.orientation` comes first: it is 90 with the top of the phone on the left in every
 * browser, while Safari 16.4 reports the opposite `screen.orientation.angle`.
 */
function readTurnAngle() {
  const angle = (window as { orientation?: number }).orientation ?? window.screen?.orientation?.angle ?? 0;
  return (angle + 360) % 360;
}

function markCameraSide(root: HTMLElement) {
  // The mark zeroes a token, so the insets are read without it.
  root.removeAttribute(CAMERA_SIDE_ATTRIBUTE);
  const angle = readTurnAngle();
  if (angle !== 90 && angle !== 270) return;
  const style = window.getComputedStyle(root);
  const left = parseFloat(style.getPropertyValue('--gds-safe-area-inset-left'));
  const right = parseFloat(style.getPropertyValue('--gds-safe-area-inset-right'));
  // Unequal insets already say which side is covered.
  if (!(left > 0) || left !== right) return;
  root.setAttribute(CAMERA_SIDE_ATTRIBUTE, angle === 90 ? 'left' : 'right');
}

/** Keeps the camera side marked on `<html>` while `enabled`; `styles.css` zeroes the other side. */
export function useGdsCameraSideInset(enabled: boolean) {
  useIsomorphicLayoutEffect(() => {
    if (!enabled) return undefined;
    const root = document.documentElement;
    let late: number | undefined;
    const update = () => {
      markCameraSide(root);
      window.clearTimeout(late);
      late = window.setTimeout(() => markCameraSide(root), LATE_INSETS_MS);
    };
    update();
    const screenOrientation = window.screen?.orientation;
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    screenOrientation?.addEventListener?.('change', update);
    return () => {
      window.clearTimeout(late);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      screenOrientation?.removeEventListener?.('change', update);
      root.removeAttribute(CAMERA_SIDE_ATTRIBUTE);
    };
  }, [enabled]);
}

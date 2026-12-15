/**
 * Virtual landscape viewport helpers.
 * When the browser viewport is portrait (height > width), the root `<main>` container is
 * rotated 90deg clockwise with `width: 100dvh; height: 100dvw` so the game always renders
 * and plays in an identical landscape layout.
 */

export function isVirtualLandscape(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth;
}

export function getLogicalViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 1280, height: 720 };
  if (isVirtualLandscape()) {
    return { width: window.innerHeight, height: window.innerWidth };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}

/**
 * Converts browser viewport (clientX, clientY) into logical landscape coordinates
 * matching the rotated `<main>` container (`translate(100vw, 0) rotate(90deg)`).
 */
export function toLogicalPoint(clientX: number, clientY: number): { x: number; y: number } {
  if (!isVirtualLandscape()) {
    return { x: clientX, y: clientY };
  }
  return {
    x: clientY,
    y: window.innerWidth - clientX,
  };
}

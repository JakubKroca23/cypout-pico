/**
 * Viewport helpers.
 * The game is strictly landscape-only (portrait shows the RotateLandscapeOverlay gate),
 * so logical coordinates map 1:1 to browser viewport coordinates.
 */

export function isVirtualLandscape(): boolean {
  return false;
}

export function getLogicalViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 1280, height: 720 };
  return { width: window.innerWidth, height: window.innerHeight };
}

export function toLogicalPoint(clientX: number, clientY: number): { x: number; y: number } {
  return { x: clientX, y: clientY };
}

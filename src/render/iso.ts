import type { Vec2 } from '../engine/types';

/** Default isometric projection scale for 2:1 diamond tiles. */
export const ISO_DEFAULT_ZOOM = 0.85;

/**
 * Projects a world-space 2D coordinate onto screen pixels using a 2:1
 * isometric transform centered on `camera`.
 */
export function worldToScreen(
  pos: Vec2,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number = ISO_DEFAULT_ZOOM,
): Vec2 {
  const dx = pos.x - camera.x;
  const dy = pos.y - camera.y;
  return {
    x: viewW * 0.5 + (dx - dy) * zoom,
    y: viewH * 0.5 + (dx + dy) * 0.5 * zoom,
  };
}

/**
 * Exact inverse of `worldToScreen`. Converts screen pixels back into
 * world-space coordinates so aiming, clicking, and building placement match
 * the rendered isometric ground plane.
 */
export function screenToWorld(
  screen: Vec2,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number = ISO_DEFAULT_ZOOM,
): Vec2 {
  const sx = (screen.x - viewW * 0.5) / zoom;
  const sy = (screen.y - viewH * 0.5) / zoom;
  return {
    x: camera.x + sy + sx * 0.5,
    y: camera.y + sy - sx * 0.5,
  };
}

/**
 * Computes the screen-space 4 corners of an isometric diamond tile starting at
 * world coordinates `(wx, wy)` with size `tileSize`.
 */
export function tileDiamond(
  wx: number,
  wy: number,
  tileSize: number,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number = ISO_DEFAULT_ZOOM,
): [Vec2, Vec2, Vec2, Vec2] {
  const top = worldToScreen({ x: wx, y: wy }, camera, viewW, viewH, zoom);
  const right = worldToScreen(
    { x: wx + tileSize, y: wy },
    camera,
    viewW,
    viewH,
    zoom,
  );
  const bottom = worldToScreen(
    { x: wx + tileSize, y: wy + tileSize },
    camera,
    viewW,
    viewH,
    zoom,
  );
  const left = worldToScreen(
    { x: wx, y: wy + tileSize },
    camera,
    viewW,
    viewH,
    zoom,
  );
  return [top, right, bottom, left];
}

/** Depth sort key for isometric painter's algorithm. */
export function isoDepth(pos: Vec2): number {
  return pos.x + pos.y;
}

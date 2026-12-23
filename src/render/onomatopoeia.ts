import type { FloatingEvent, Vec2 } from '../engine/types';
import { worldToScreen } from './iso';

const BIG_WORDS = /BOOM|SLASH|VOOOSH|ZAP|CLANG|PULL|BURACO|CRITICAL|CRÍTICO|MVP/i;

function hashAngle(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  return ((h % 13) - 6) * 0.012;
}

/** Map bright/cartoon colors into a restrained survival-horror graphic novel palette. */
function resolveMatureColor(ev: FloatingEvent): string {
  switch (ev.kind) {
    case 'damage':
      return '#a83232'; // muted dark crimson
    case 'heal':
      return '#739a40'; // muted moss/acid green
    case 'loot':
      return '#c88a32'; // oxidized amber
    case 'black_hole_friendly_pull':
      return '#8a73b8'; // dusky violet
    case 'levelup':
      return '#d9a441'; // warm brass amber
    case 'transfer':
      return '#5da2b8'; // cold slate cyan
    case 'system':
      return '#cfc6b8'; // bone grey
    case 'onomatopoeia': {
      const upper = ev.text.toUpperCase();
      if (upper.includes('BOOM') || upper.includes('CRIT') || upper.includes('CRÍT')) {
        return '#b83b32';
      }
      if (upper.includes('SLASH') || upper.includes('CLANG')) {
        return '#e2dcd0'; // bone white
      }
      if (upper.includes('ZAP') || upper.includes('BOOT') || upper.includes('MAG')) {
        return '#67a9bd'; // cold cyan
      }
      if (upper.includes('SPIT') || upper.includes('ÁCIDO') || upper.includes('ACID')) {
        return '#82a83c'; // acid green
      }
      return ev.color ? '#d4b475' : '#e2dcd0';
    }
    default:
      return ev.color || '#e2dcd0';
  }
}

/**
 * Renders restrained, adult graphic-novel floating events and gritty
 * survival-horror onomatopoeias (*The Walking Dead* aesthetic).
 */
export function drawOnomatopoeias(
  ctx: CanvasRenderingContext2D,
  events: FloatingEvent[],
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  for (const ev of events) {
    if (ev.ttl <= 0 || ev.maxTtl <= 0) continue;
    const progress = 1 - ev.ttl / ev.maxTtl;
    const screen = worldToScreen(ev.pos, camera, viewW, viewH, zoom);

    // Quick taut pop-in, steady hold, crisp fade out.
    let popScale = 1;
    if (progress < 0.1) {
      const t = progress / 0.1;
      popScale = 0.72 + Math.sin(t * Math.PI * 0.5) * 0.34;
    } else if (progress > 0.75) {
      const t = (progress - 0.75) / 0.25;
      popScale = Math.max(0.86, 1 - t * 0.14);
    }

    const alpha =
      progress < 0.62 ? 0.96 : Math.max(0, 0.96 * (1 - (progress - 0.62) / 0.38));
    const rise = progress * 38;
    const baseScale = ev.scale ?? 1;
    const finalScale = popScale * baseScale;
    const isBig =
      ev.kind === 'onomatopoeia' ||
      ev.kind === 'black_hole_friendly_pull' ||
      ev.kind === 'levelup' ||
      BIG_WORDS.test(ev.text);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(screen.x, screen.y - 38 - rise);
    ctx.rotate(hashAngle(ev.id));
    ctx.scale(finalScale, finalScale);

    const fontSize =
      ev.kind === 'onomatopoeia' || ev.kind === 'levelup'
        ? 18
        : ev.kind === 'black_hole_friendly_pull'
          ? 14
          : ev.kind === 'damage'
            ? 13
            : ev.kind === 'heal'
              ? 14
              : 12;

    if (isBig) {
      ctx.transform(1, -0.02, -0.09, 1, 0, 0);
      ctx.font = `800 ${fontSize}px "Oswald", "Impact", "Arial Narrow", "Segoe UI", sans-serif`;
      const metrics = ctx.measureText(ev.text);
      const padX = 7;
      const boxW = metrics.width + padX * 2;
      const boxH = fontSize + 6;

      // Subtle gritty dark ink backing bar (replaces cartoon starburst)
      ctx.fillStyle = 'rgba(12, 11, 13, 0.68)';
      ctx.fillRect(-boxW * 0.5, -boxH * 0.5, boxW, boxH);
      ctx.strokeStyle = 'rgba(226, 220, 208, 0.16)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-boxW * 0.5, -boxH * 0.5, boxW, boxH);
    } else {
      ctx.font = `700 ${fontSize}px "Oswald", "Arial Narrow", "Segoe UI", sans-serif`;
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Clean tight drop shadow
    ctx.fillStyle = 'rgba(6, 6, 8, 0.90)';
    ctx.fillText(ev.text, 1.4, 1.6);

    ctx.lineJoin = 'round';
    ctx.lineWidth = isBig ? 3.2 : 2.6;
    ctx.strokeStyle = '#0c0b0d';
    ctx.strokeText(ev.text, 0, 0);

    ctx.fillStyle = resolveMatureColor(ev);
    ctx.fillText(ev.text, 0, 0);

    ctx.restore();
  }
}

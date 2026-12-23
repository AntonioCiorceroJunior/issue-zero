import type { FloatingEvent, Vec2 } from '../engine/types';
import { worldToScreen } from './iso';

const BIG_WORDS = /BOOM|SLASH|VOOOSH|ZAP|CLANG|PULL|BURACO|CRITICAL|CRÍTICO|MVP/i;

function hashAngle(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  return ((h % 21) - 10) * 0.018;
}

function drawStarburst(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  spikes: number,
  fill: string,
): void {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (i * Math.PI) / spikes;
    const isOuter = i % 2 === 0;
    const rFactor = isOuter ? 1.08 : 0.72;
    const px = Math.cos(angle) * rx * rFactor;
    const py = Math.sin(angle) * ry * rFactor;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#111111';
  ctx.stroke();
}

/**
 * Renders comic-book floating events and punchy HQ onomatopoeias
 * (`BOOM!`, `SLASH!`, `ZAP!`, `VOOOSH!`, `HEAL!`, `CLANG!`, `PULL!`).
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

    // Pop-in elastic scale, hold, then shrink out.
    let popScale = 1;
    if (progress < 0.14) {
      const t = progress / 0.14;
      popScale = 0.35 + Math.sin(t * Math.PI * 0.65) * 0.92;
    } else if (progress > 0.72) {
      const t = (progress - 0.72) / 0.28;
      popScale = Math.max(0.1, 1 - t * 0.65);
    }

    const alpha =
      progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
    const rise = progress * 46;
    const baseScale = ev.scale ?? 1;
    const finalScale = popScale * baseScale;
    const isBig =
      ev.kind === 'onomatopoeia' ||
      ev.kind === 'black_hole_friendly_pull' ||
      ev.kind === 'levelup' ||
      BIG_WORDS.test(ev.text);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(screen.x, screen.y - 34 - rise);
    ctx.rotate(hashAngle(ev.id));
    ctx.scale(finalScale, finalScale);

    if (isBig) {
      ctx.transform(1, -0.06, -0.14, 1, 0, 0);
      const starFill =
        ev.kind === 'black_hole_friendly_pull'
          ? '#ffd43b'
          : ev.kind === 'levelup'
            ? '#ffe066'
            : '#fff3bf';
      const approxW = Math.max(38, ev.text.length * 8.5 + 14);
      drawStarburst(ctx, approxW, 22, 10, starFill);
    }

    const fontSize =
      ev.kind === 'onomatopoeia' || ev.kind === 'levelup'
        ? 22
        : ev.kind === 'black_hole_friendly_pull'
          ? 16
          : ev.kind === 'damage'
            ? 15
            : ev.kind === 'heal'
              ? 16
              : 13;

    ctx.font = `900 ${fontSize}px "Impact", "Arial Black", "Segoe UI Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Hard comic ink offset shadow
    ctx.fillStyle = '#111111';
    ctx.fillText(ev.text, 2.5, 2.5);

    ctx.lineJoin = 'round';
    ctx.lineWidth = isBig ? 5 : 3.5;
    ctx.strokeStyle = '#111111';
    ctx.strokeText(ev.text, 0, 0);

    ctx.fillStyle = ev.color || '#ffd43b';
    ctx.fillText(ev.text, 0, 0);

    ctx.restore();
  }
}

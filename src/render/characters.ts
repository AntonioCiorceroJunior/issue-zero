import {
  DEFAULT_ALLY_APPEARANCE,
  DEFAULT_PLAYER_APPEARANCE,
  type SurvivorState,
  type Vec2,
  type ZombieState,
} from '../engine/types';
import { worldToScreen } from './iso';

/** Adjust a #rrggbb hex color's brightness multiplicatively (factor > 1 lightens, < 1 darkens). */
function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return hex;
  const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((num & 0xff) * factor)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/** Deterministic integer hash from a string seed. */
function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic float in [0, 1) derived from a numeric hash and slot. */
function hashUnit(hash: number, slot: number): number {
  let h = hash ^ Math.imul(slot + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Convert a world-space direction vector into isometric screen angle. */
function worldDirToScreenAngle(dir: Vec2): number {
  const sdx = dir.x - dir.y;
  const sdy = (dir.x + dir.y) * 0.5;
  if (Math.abs(sdx) < 0.0001 && Math.abs(sdy) < 0.0001) return Math.PI * 0.5;
  return Math.atan2(sdy, sdx);
}

/** Darken or lighten a simple #rrggbb color slightly via overlay alpha helper. */
function drawGroundShadows(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  radiusX: number,
  radiusY: number,
  scale: number,
): void {
  // Projected directional shadow (low late-afternoon angle)
  ctx.save();
  ctx.translate(sx + 7 * scale, sy + 3 * scale);
  ctx.rotate(0.28);
  ctx.fillStyle = 'rgba(8, 10, 12, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 0, radiusX * 1.45 * scale, radiusY * 0.92 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tight contact shadow directly under feet
  ctx.fillStyle = 'rgba(6, 8, 10, 0.52)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 1 * scale, radiusX * scale, radiusY * 0.68 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawStealthRing(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  survivor: SurvivorState,
  time: number,
  zoom: number,
): void {
  if (survivor.stance !== 'stealth' && survivor.stance !== 'crouch') return;
  const isCrouch = survivor.stance === 'crouch';
  const baseRadius = Math.max(24, Math.min(survivor.noiseRadius || (isCrouch ? 58 : 88), 160));
  const rx = baseRadius * 0.62 * zoom;
  const ry = rx * 0.5;
  const pulse = 0.85 + Math.sin(time * (isCrouch ? 2.2 : 3.0)) * 0.15;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.setLineDash(isCrouch ? [4 * zoom, 5 * zoom] : [6 * zoom, 6 * zoom]);
  ctx.lineDashOffset = -time * 10 * zoom;
  ctx.lineWidth = Math.max(1, 1.15 * zoom);
  ctx.strokeStyle = isCrouch
    ? `rgba(148, 163, 184, ${(0.34 * pulse).toFixed(3)})`
    : `rgba(194, 146, 74, ${(0.38 * pulse).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle inner anchor ring when crouched
  if (isCrouch) {
    ctx.setLineDash([]);
    ctx.lineWidth = Math.max(0.8, 0.9 * zoom);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function hasItem(survivor: SurvivorState, itemId: string): boolean {
  if (
    survivor.equipped.weapon?.id === itemId ||
    survivor.equipped.cloak?.id === itemId ||
    survivor.equipped.ring?.id === itemId ||
    survivor.equipped.boots?.id === itemId
  ) {
    return true;
  }
  return survivor.inventory.some((item) => item.id === itemId);
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  strideX: number,
  strideY: number,
  crouchOffset: number,
  pantsColor: string,
  pantsShadow: string,
  hasMagBoots: boolean,
  magActive: boolean,
  time: number,
  s: number,
): void {
  const kneeX = hipX + strideX * 0.45 + crouchOffset * 0.25;
  const kneeY = hipY + 7.2 * s - crouchOffset * 0.4 + strideY * 0.25;
  const footX = hipX + strideX;
  const footY = hipY + 14.5 * s - crouchOffset * 0.55 + strideY;

  // Thigh
  ctx.lineCap = 'round';
  ctx.lineWidth = 4.6 * s;
  ctx.strokeStyle = pantsShadow;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(kneeX, kneeY);
  ctx.stroke();

  ctx.lineWidth = 3.8 * s;
  ctx.strokeStyle = pantsColor;
  ctx.beginPath();
  ctx.moveTo(hipX - 0.3 * s, hipY);
  ctx.lineTo(kneeX - 0.3 * s, kneeY);
  ctx.stroke();

  // Shin
  ctx.lineWidth = 4.0 * s;
  ctx.strokeStyle = pantsShadow;
  ctx.beginPath();
  ctx.moveTo(kneeX, kneeY);
  ctx.lineTo(footX, footY);
  ctx.stroke();

  ctx.lineWidth = 3.2 * s;
  ctx.strokeStyle = pantsColor;
  ctx.beginPath();
  ctx.moveTo(kneeX - 0.2 * s, kneeY);
  ctx.lineTo(footX - 0.2 * s, footY);
  ctx.stroke();

  // Subtle knee seam & upper leg rim highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.lineWidth = 1.0 * s;
  ctx.beginPath();
  ctx.moveTo(hipX - 0.9 * s, hipY + 1.0 * s);
  ctx.lineTo(kneeX - 0.9 * s, kneeY - 0.5 * s);
  ctx.stroke();

  // Boot / foot
  if (hasMagBoots) {
    const pulse = magActive ? 0.65 + Math.sin(time * 7.5) * 0.35 : 0.38;
    // Heavy metallic boot body
    ctx.fillStyle = '#2d3742';
    ctx.strokeStyle = '#14191f';
    ctx.lineWidth = 1.0 * s;
    ctx.beginPath();
    ctx.ellipse(footX + 0.8 * s, footY + 0.8 * s, 3.6 * s, 2.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cold cyan magnetic sole rim
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(3)})`;
    ctx.lineWidth = (magActive ? 1.5 : 1.0) * s;
    ctx.beginPath();
    ctx.ellipse(footX + 0.8 * s, footY + 1.4 * s, 3.4 * s, 1.5 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (magActive) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.22 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.ellipse(footX + 0.8 * s, footY + 1.6 * s, 5.2 * s, 2.5 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#261e18';
    ctx.strokeStyle = '#120e0b';
    ctx.lineWidth = 0.8 * s;
    ctx.beginPath();
    ctx.ellipse(footX + 0.6 * s, footY + 0.8 * s, 3.0 * s, 1.7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawMageCloak(
  ctx: CanvasRenderingContext2D,
  sx: number,
  shoulderY: number,
  facingX: number,
  time: number,
  speedNorm: number,
  s: number,
): void {
  const sway = Math.sin(time * (2.6 + speedNorm * 4.5)) * (2.2 + speedNorm * 2.5) * s;
  const trailX = -facingX * (5.5 + speedNorm * 4.0) * s;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(sx - 6.8 * s, shoulderY + 0.5 * s);
  ctx.lineTo(sx + 6.8 * s, shoulderY + 0.5 * s);
  ctx.quadraticCurveTo(
    sx + 8.5 * s + trailX * 0.5,
    shoulderY + 13 * s,
    sx + 7.2 * s + trailX + sway * 0.6,
    shoulderY + 21.5 * s,
  );
  ctx.quadraticCurveTo(
    sx + trailX * 1.05 + sway,
    shoulderY + 23.2 * s,
    sx - 7.4 * s + trailX + sway * 0.4,
    shoulderY + 21.0 * s,
  );
  ctx.quadraticCurveTo(
    sx - 8.5 * s + trailX * 0.4,
    shoulderY + 12.5 * s,
    sx - 6.8 * s,
    shoulderY + 0.5 * s,
  );
  ctx.closePath();

  const grad = ctx.createLinearGradient(sx, shoulderY, sx, shoulderY + 23 * s);
  grad.addColorStop(0, '#44335e');
  grad.addColorStop(0.55, '#3b2d52');
  grad.addColorStop(1, '#241a33');
  ctx.fillStyle = grad;
  ctx.fill();

  // Worn silver trim along bottom hem
  ctx.strokeStyle = 'rgba(158, 164, 176, 0.55)';
  ctx.lineWidth = 1.0 * s;
  ctx.beginPath();
  ctx.moveTo(sx + 7.0 * s + trailX + sway * 0.6, shoulderY + 21.1 * s);
  ctx.quadraticCurveTo(
    sx + trailX * 1.05 + sway,
    shoulderY + 22.8 * s,
    sx - 7.2 * s + trailX + sway * 0.4,
    shoulderY + 20.6 * s,
  );
  ctx.stroke();

  // Dark outline
  ctx.strokeStyle = '#181122';
  ctx.lineWidth = 0.9 * s;
  ctx.stroke();
  ctx.restore();
}

function drawWeaponAndArms(
  ctx: CanvasRenderingContext2D,
  shoulderX: number,
  shoulderY: number,
  aimAngle: number,
  weaponMode: 'm4a4' | 'espada_longa' | 'anel_magia' | 'unarmed',
  jacketColor: string,
  jacketShadow: string,
  skinColor: string,
  time: number,
  s: number,
): void {
  const cos = Math.cos(aimAngle);
  const sin = Math.sin(aimAngle);
  const perpX = -sin;
  const perpY = cos;

  if (weaponMode === 'm4a4') {
    const gunBaseX = shoulderX + cos * 3.5 * s;
    const gunBaseY = shoulderY + sin * 2.5 * s;

    // Back arm (supporting handguard)
    const hand2X = gunBaseX + cos * 11.5 * s;
    const hand2Y = gunBaseY + sin * 11.5 * s;
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.6 * s;
    ctx.strokeStyle = jacketShadow;
    ctx.beginPath();
    ctx.moveTo(shoulderX + perpX * 5.2 * s, shoulderY + perpY * 4.2 * s);
    ctx.lineTo(hand2X, hand2Y);
    ctx.stroke();

    // Rifle body in aim-local space
    ctx.save();
    ctx.translate(gunBaseX, gunBaseY);
    ctx.rotate(aimAngle);

    // Stock
    ctx.fillStyle = '#232629';
    ctx.fillRect(-5.5 * s, -1.6 * s, 5.5 * s, 3.2 * s);
    // Receiver
    ctx.fillStyle = '#2c3136';
    ctx.fillRect(-0.5 * s, -1.8 * s, 9.2 * s, 3.3 * s);
    // Top rail & optic sight
    ctx.fillStyle = '#1b1e21';
    ctx.fillRect(1.5 * s, -3.1 * s, 4.2 * s, 1.5 * s);
    // Curved magazine
    ctx.fillStyle = '#1f2326';
    ctx.beginPath();
    ctx.moveTo(5.2 * s, 1.4 * s);
    ctx.lineTo(7.4 * s, 1.4 * s);
    ctx.lineTo(8.3 * s, 5.1 * s);
    ctx.lineTo(6.1 * s, 5.1 * s);
    ctx.closePath();
    ctx.fill();
    // Handguard
    ctx.fillStyle = '#363b40';
    ctx.fillRect(8.4 * s, -1.4 * s, 6.2 * s, 2.7 * s);
    // Long barrel
    ctx.fillStyle = '#1a1d20';
    ctx.fillRect(14.5 * s, -0.75 * s, 6.8 * s, 1.5 * s);
    // Muzzle brake
    ctx.fillStyle = '#111315';
    ctx.fillRect(20.8 * s, -1.0 * s, 1.8 * s, 2.0 * s);
    // Subtle metallic top highlight
    ctx.fillStyle = 'rgba(203, 213, 225, 0.25)';
    ctx.fillRect(0.2 * s, -1.4 * s, 13.5 * s, 0.65 * s);

    ctx.restore();

    // Front trigger arm
    const hand1X = gunBaseX + cos * 3.8 * s;
    const hand1Y = gunBaseY + sin * 3.8 * s;
    ctx.lineWidth = 3.8 * s;
    ctx.strokeStyle = jacketColor;
    ctx.beginPath();
    ctx.moveTo(shoulderX - perpX * 5.0 * s, shoulderY - perpY * 4.0 * s);
    ctx.lineTo(hand1X, hand1Y);
    ctx.stroke();

    // Hands
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(hand1X, hand1Y, 1.7 * s, 0, Math.PI * 2);
    ctx.arc(hand2X, hand2Y, 1.6 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (weaponMode === 'espada_longa') {
    const handX = shoulderX + cos * 8.5 * s;
    const handY = shoulderY + sin * 6.5 * s;

    // Off-hand guard arm
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.4 * s;
    ctx.strokeStyle = jacketShadow;
    ctx.beginPath();
    ctx.moveTo(shoulderX + perpX * 5.0 * s, shoulderY + perpY * 3.5 * s);
    ctx.lineTo(shoulderX + perpX * 6.5 * s + cos * 4.5 * s, shoulderY + perpY * 4.5 * s + sin * 4.0 * s);
    ctx.stroke();

    // Sword arm
    ctx.lineWidth = 3.8 * s;
    ctx.strokeStyle = jacketColor;
    ctx.beginPath();
    ctx.moveTo(shoulderX - perpX * 4.5 * s, shoulderY - perpY * 3.5 * s);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(aimAngle - 0.12);

    // Pommel & leather grip
    ctx.fillStyle = '#5c4b34';
    ctx.fillRect(-5.2 * s, -0.9 * s, 5.2 * s, 1.8 * s);
    ctx.fillStyle = '#8b8f94';
    ctx.beginPath();
    ctx.arc(-5.6 * s, 0, 1.35 * s, 0, Math.PI * 2);
    ctx.fill();

    // Crossguard
    ctx.fillStyle = '#6c685c';
    ctx.strokeStyle = '#1f1e1b';
    ctx.lineWidth = 0.7 * s;
    ctx.fillRect(-0.5 * s, -4.6 * s, 1.9 * s, 9.2 * s);
    ctx.strokeRect(-0.5 * s, -4.6 * s, 1.9 * s, 9.2 * s);

    // Long steel blade
    ctx.beginPath();
    ctx.moveTo(1.3 * s, -1.65 * s);
    ctx.lineTo(19.5 * s, -0.9 * s);
    ctx.lineTo(23.2 * s, 0);
    ctx.lineTo(19.5 * s, 0.9 * s);
    ctx.lineTo(1.3 * s, 1.65 * s);
    ctx.closePath();
    ctx.fillStyle = '#b6c0c9';
    ctx.fill();
    ctx.strokeStyle = '#333b42';
    ctx.lineWidth = 0.8 * s;
    ctx.stroke();

    // Cold gleam highlight along upper edge & fuller
    ctx.strokeStyle = 'rgba(232, 244, 255, 0.72)';
    ctx.lineWidth = 0.85 * s;
    ctx.beginPath();
    ctx.moveTo(2.0 * s, -0.8 * s);
    ctx.lineTo(20.5 * s, -0.25 * s);
    ctx.stroke();

    ctx.restore();

    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(handX, handY, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (weaponMode === 'anel_magia') {
    const pulse = 0.72 + Math.sin(time * 4.5) * 0.28;
    const castHandX = shoulderX + cos * 9.5 * s;
    const castHandY = shoulderY + sin * 6.5 * s - 2.6 * s;

    // Secondary steadying arm
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.4 * s;
    ctx.strokeStyle = jacketShadow;
    ctx.beginPath();
    ctx.moveTo(shoulderX + perpX * 5.0 * s, shoulderY + perpY * 3.5 * s);
    ctx.lineTo(shoulderX + perpX * 6.0 * s + cos * 4.5 * s, shoulderY + 3.0 * s);
    ctx.stroke();

    // Casting arm raised slightly
    ctx.lineWidth = 3.8 * s;
    ctx.strokeStyle = jacketColor;
    ctx.beginPath();
    ctx.moveTo(shoulderX - perpX * 4.8 * s, shoulderY - perpY * 3.5 * s);
    ctx.lineTo(castHandX, castHandY);
    ctx.stroke();

    // Hand
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(castHandX, castHandY, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();

    // Subtle restrained purple-emerald arcane focus ring
    ctx.save();
    ctx.translate(castHandX + cos * 3.5 * s, castHandY + sin * 2.5 * s - 1.5 * s);
    const halo = ctx.createRadialGradient(0, 0, 0.5 * s, 0, 0, 7.5 * s);
    halo.addColorStop(0, `rgba(126, 91, 239, ${(0.42 * pulse).toFixed(3)})`);
    halo.addColorStop(0.55, `rgba(45, 212, 191, ${(0.24 * pulse).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(45, 212, 191, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 7.5 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(167, 139, 250, ${(0.72 * pulse).toFixed(3)})`;
    ctx.lineWidth = 1.15 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 3.8 * s, time * 2, time * 2 + Math.PI * 1.45);
    ctx.stroke();

    ctx.strokeStyle = `rgba(45, 212, 191, ${(0.6 * pulse).toFixed(3)})`;
    ctx.lineWidth = 0.9 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 2.3 * s, -time * 2.8, -time * 2.8 + Math.PI * 1.3);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Unarmed / defensive posture with short tactical combat knife
  const leadHandX = shoulderX + cos * 8.2 * s - perpX * 2.8 * s;
  const leadHandY = shoulderY + sin * 5.8 * s - perpY * 2.0 * s;
  const offHandX = shoulderX + cos * 6.0 * s + perpX * 4.5 * s;
  const offHandY = shoulderY + sin * 4.2 * s + perpY * 3.0 * s;

  ctx.lineCap = 'round';
  ctx.lineWidth = 3.5 * s;
  ctx.strokeStyle = jacketShadow;
  ctx.beginPath();
  ctx.moveTo(shoulderX + perpX * 5.0 * s, shoulderY + perpY * 3.5 * s);
  ctx.lineTo(offHandX, offHandY);
  ctx.stroke();

  ctx.lineWidth = 3.7 * s;
  ctx.strokeStyle = jacketColor;
  ctx.beginPath();
  ctx.moveTo(shoulderX - perpX * 4.8 * s, shoulderY - perpY * 3.2 * s);
  ctx.lineTo(leadHandX, leadHandY);
  ctx.stroke();

  // Short tactical knife
  ctx.save();
  ctx.translate(leadHandX, leadHandY);
  ctx.rotate(aimAngle);
  ctx.fillStyle = '#26292c';
  ctx.fillRect(-1.8 * s, -0.9 * s, 3.0 * s, 1.8 * s);
  ctx.fillStyle = '#9aa4ad';
  ctx.beginPath();
  ctx.moveTo(1.2 * s, -1.0 * s);
  ctx.lineTo(7.2 * s, -0.35 * s);
  ctx.lineTo(8.5 * s, 0);
  ctx.lineTo(1.2 * s, 1.0 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.arc(leadHandX, leadHandY, 1.7 * s, 0, Math.PI * 2);
  ctx.arc(offHandX, offHandY, 1.65 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawUnitLabel(
  ctx: CanvasRenderingContext2D,
  sx: number,
  topY: number,
  name: string,
  hp: number,
  maxHp: number,
  isPlayer: boolean,
  s: number,
): void {
  const ratio = Math.max(0, Math.min(1, maxHp > 0 ? hp / maxHp : 0));
  const barW = 30 * s;
  const barH = 3.4 * s;
  const barX = sx - barW * 0.5;
  const barY = topY - 7 * s;

  // Compact dark HP bar (mature survival-horror palette, zero neon glow)
  ctx.fillStyle = 'rgba(10, 12, 15, 0.80)';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);

  let fillColor = '#5b8f5e'; // muted survival olive-green
  if (ratio <= 0.3) fillColor = '#a62c2c';
  else if (ratio <= 0.6) fillColor = '#b8862d';

  ctx.fillStyle = fillColor;
  ctx.fillRect(barX, barY, barW * ratio, barH);

  ctx.strokeStyle = 'rgba(160, 170, 180, 0.35)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(barX - 1, barY - 1, barW + 2, barH + 2);

  // Subtle name tag
  const fontSize = Math.max(8, Math.round(10 * s));
  ctx.font = `600 ${fontSize}px "Segoe UI", "Inter", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(8, 10, 12, 0.85)';
  ctx.fillText(name, sx + 0.8, barY - 2.2 + 0.8);
  ctx.fillStyle = isPlayer ? '#dce4ec' : '#c7bfb0';
  ctx.fillText(name, sx, barY - 2.2);
}

/**
 * Draws an articulated 2.5D isometric Project Zomboid-style survivor.
 * Target standing height at zoom = 1.0 is ~42px (realistic ~1:2.3 proportion).
 */
export function drawDetailedSurvivor(
  ctx: CanvasRenderingContext2D,
  survivor: SurvivorState,
  time: number,
  aimWorld: Vec2 | null | undefined,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
  isPlayer: boolean,
): void {
  const screen = worldToScreen(survivor.pos, camera, viewW, viewH, zoom);
  const s = zoom;

  const defaultAppearance = survivor.isBot
    ? DEFAULT_ALLY_APPEARANCE
    : DEFAULT_PLAYER_APPEARANCE;
  const appearance = {
    skinColor: survivor.appearance?.skinColor || defaultAppearance.skinColor,
    hairColor: survivor.appearance?.hairColor || defaultAppearance.hairColor,
    jacketColor: survivor.appearance?.jacketColor || defaultAppearance.jacketColor,
    pantsColor: survivor.appearance?.pantsColor || defaultAppearance.pantsColor,
    packColor: survivor.appearance?.packColor || defaultAppearance.packColor,
  };

  if (!survivor.alive) {
    // Fallen silhouette
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.fillStyle = 'rgba(8, 10, 12, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 14 * s, 6 * s, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(0.32);
    ctx.fillStyle = shadeHex(appearance.jacketColor, 0.78);
    ctx.fillRect(-10 * s, -4 * s, 18 * s, 8 * s);
    ctx.fillStyle = shadeHex(appearance.skinColor, 0.85);
    ctx.beginPath();
    ctx.arc(10 * s, 0, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Direction to aim/look
  let dir: Vec2 = survivor.facing;
  if (aimWorld) {
    const dx = aimWorld.x - survivor.pos.x;
    const dy = aimWorld.y - survivor.pos.y;
    if (dx * dx + dy * dy > 4) {
      dir = { x: dx, y: dy };
    }
  }
  const aimAngle = worldDirToScreenAngle(dir);
  const facingX = Math.cos(aimAngle);
  const facingY = Math.sin(aimAngle);
  const facingAway = facingY < -0.25;

  // Movement & stance animation
  const speed = Math.hypot(survivor.vel.x, survivor.vel.y);
  const speedNorm = Math.min(1, speed / Math.max(80, survivor.baseSpeed));
  const walkCycle = (survivor.stepDistanceAcc || 0) * 0.19;
  const isMoving = speedNorm > 0.08;
  const strideAmp = isMoving ? (survivor.stance === 'crouch' ? 3.2 : 5.0) * speedNorm * s : 0;
  const strideL = Math.sin(walkCycle) * strideAmp;
  const strideR = -strideL;
  const liftL = isMoving ? Math.max(0, Math.cos(walkCycle)) * 2.2 * speedNorm * s : 0;
  const liftR = isMoving ? Math.max(0, -Math.cos(walkCycle)) * 2.2 * speedNorm * s : 0;

  const isCrouch = survivor.stance === 'crouch';
  const isStealth = survivor.stance === 'stealth';
  const crouchDrop = isCrouch ? 6.5 * s : isStealth ? 2.5 * s : 0;
  const leanX = (isStealth ? 2.6 : isCrouch ? 1.8 : 0) * Math.sign(facingX || 1) * s;
  const bobY = isMoving ? Math.abs(Math.sin(walkCycle)) * 1.4 * speedNorm * s : Math.sin(time * 2.2) * 0.4 * s;

  // Palette from survivor.appearance with safe fallback & derived 2-tone shades
  const jacketColor = appearance.jacketColor;
  const jacketHighlight = shadeHex(jacketColor, 1.24);
  const jacketShadow = shadeHex(jacketColor, 0.68);
  const pantsColor = appearance.pantsColor;
  const pantsShadow = shadeHex(pantsColor, 0.66);
  const packColor = appearance.packColor;
  const packShadow = shadeHex(packColor, 0.68);
  const skinColor = appearance.skinColor;
  const neckColor = shadeHex(skinColor, 0.78);
  const hairColor = appearance.hairColor;

  const hasMagBoots =
    hasItem(survivor, 'bota_magnetica') || survivor.abilities.magnetic_boots.active;
  const magActive = survivor.abilities.magnetic_boots.active;
  const hasCloak = hasItem(survivor, 'capa_mago');

  // Determine weapon mode
  let weaponMode: 'm4a4' | 'espada_longa' | 'anel_magia' | 'unarmed' = 'unarmed';
  const equippedWeaponId = survivor.equipped.weapon?.id;
  if (equippedWeaponId === 'm4a4') {
    weaponMode = 'm4a4';
  } else if (equippedWeaponId === 'espada_longa') {
    weaponMode = 'espada_longa';
  } else if (
    survivor.equipped.ring?.id === 'anel_magia' ||
    survivor.abilities.druid_heal_thorns.unlocked
  ) {
    weaponMode = 'anel_magia';
  }

  // 1. Stealth/Crouch noise ring
  drawStealthRing(ctx, screen.x, screen.y, survivor, time, zoom);

  // 2. Contact + directional shadow
  drawGroundShadows(ctx, screen.x, screen.y, 10.5, 5.2, s);

  const hipY = screen.y - 14.5 * s + crouchDrop - bobY;
  const shoulderY = hipY - 12.5 * s;
  const torsoX = screen.x + leanX * 0.55;
  const headX = screen.x + leanX * 0.85 + facingX * 0.8 * s;
  const headY = shoulderY - 6.8 * s;

  // 3. Cloak behind torso when facing toward viewer
  if (hasCloak && !facingAway) {
    drawMageCloak(ctx, torsoX, shoulderY, facingX, time, speedNorm, s);
  }

  // 4. Backpack behind torso when facing toward viewer
  if (!facingAway) {
    const bpX = torsoX - facingX * 3.8 * s;
    ctx.fillStyle = packShadow;
    ctx.strokeStyle = '#181a17';
    ctx.lineWidth = 0.8 * s;
    ctx.beginPath();
    ctx.roundRect(bpX - 5.2 * s, shoulderY + 0.8 * s, 10.4 * s, 11.2 * s, 2.2 * s);
    ctx.fill();
    ctx.stroke();

    // Subtle side pocket & metallic strap buckle peeking out
    ctx.fillStyle = packColor;
    ctx.fillRect(bpX - 4.6 * s, shoulderY + 4.4 * s, 9.2 * s, 5.2 * s);
    ctx.fillStyle = '#9aa4ad';
    ctx.fillRect(bpX + (facingX >= 0 ? -4.2 : 3.0) * s, shoulderY + 5.6 * s, 1.3 * s, 1.3 * s);
  }

  // 5. Articulated legs
  const hipSpread = 3.2 * s;
  const backLegFirst = strideL < strideR;
  if (backLegFirst) {
    drawLeg(ctx, screen.x - hipSpread, hipY, strideL, liftL * -0.5, crouchDrop, pantsColor, pantsShadow, hasMagBoots, magActive, time, s);
    drawLeg(ctx, screen.x + hipSpread, hipY, strideR, liftR * -0.5, crouchDrop, pantsColor, pantsShadow, hasMagBoots, magActive, time, s);
  } else {
    drawLeg(ctx, screen.x + hipSpread, hipY, strideR, liftR * -0.5, crouchDrop, pantsColor, pantsShadow, hasMagBoots, magActive, time, s);
    drawLeg(ctx, screen.x - hipSpread, hipY, strideL, liftL * -0.5, crouchDrop, pantsColor, pantsShadow, hasMagBoots, magActive, time, s);
  }

  // 6. Weapon behind torso when facing upward/away
  if (facingAway) {
    drawWeaponAndArms(ctx, torsoX, shoulderY + 2.2 * s, aimAngle, weaponMode, jacketColor, jacketShadow, skinColor, time, s);
  }

  // 7. Tactical Jacket Torso (distinct shoulders > waist trapezoid)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(torsoX - 7.8 * s, shoulderY + 0.2 * s); // left shoulder
  ctx.lineTo(torsoX + 7.8 * s, shoulderY + 0.2 * s); // right shoulder
  ctx.lineTo(torsoX + 5.7 * s, hipY + 1.4 * s); // right waist
  ctx.lineTo(torsoX - 5.7 * s, hipY + 1.4 * s); // left waist
  ctx.closePath();

  const torsoGrad = ctx.createLinearGradient(torsoX - 7 * s, shoulderY, torsoX + 7 * s, hipY);
  torsoGrad.addColorStop(0, jacketHighlight);
  torsoGrad.addColorStop(0.55, jacketColor);
  torsoGrad.addColorStop(1, jacketShadow);
  ctx.fillStyle = torsoGrad;
  ctx.fill();
  ctx.strokeStyle = '#14191e';
  ctx.lineWidth = 1.0 * s;
  ctx.stroke();

  // Subtle shoulder rim light for crisp 2.5D separation
  ctx.strokeStyle = 'rgba(226, 236, 245, 0.24)';
  ctx.lineWidth = 1.15 * s;
  ctx.beginPath();
  ctx.moveTo(torsoX - 7.3 * s, shoulderY + 0.55 * s);
  ctx.lineTo(torsoX + 7.3 * s, shoulderY + 0.55 * s);
  ctx.stroke();

  // Jacket collar
  ctx.fillStyle = jacketShadow;
  ctx.beginPath();
  ctx.moveTo(torsoX - 4.0 * s, shoulderY - 0.8 * s);
  ctx.lineTo(torsoX, shoulderY + 2.0 * s);
  ctx.lineTo(torsoX + 4.0 * s, shoulderY - 0.8 * s);
  ctx.closePath();
  ctx.fill();

  // Tactical belt
  ctx.fillStyle = '#241f1a';
  ctx.fillRect(torsoX - 5.8 * s, hipY - 0.8 * s, 11.6 * s, 2.2 * s);
  ctx.fillStyle = '#7b7467';
  ctx.fillRect(torsoX - 1.2 * s, hipY - 0.6 * s, 2.4 * s, 1.8 * s);

  if (!facingAway) {
    // Zipper seam & chest pockets
    ctx.strokeStyle = 'rgba(18, 22, 26, 0.72)';
    ctx.lineWidth = 0.9 * s;
    ctx.beginPath();
    ctx.moveTo(torsoX + facingX * 0.6 * s, shoulderY + 1.5 * s);
    ctx.lineTo(torsoX + facingX * 0.4 * s, hipY - 0.8 * s);
    ctx.stroke();

    ctx.fillStyle = jacketShadow;
    ctx.fillRect(torsoX - 4.6 * s, shoulderY + 4.0 * s, 2.8 * s, 2.4 * s);
    ctx.fillRect(torsoX + 2.0 * s, shoulderY + 4.0 * s, 2.8 * s, 2.4 * s);
  }
  ctx.restore();

  // 8. Backpack & Cloak when facing away
  if (facingAway) {
    if (hasCloak) {
      drawMageCloak(ctx, torsoX, shoulderY, facingX, time, speedNorm, s);
    }
    ctx.fillStyle = packColor;
    ctx.strokeStyle = '#181a17';
    ctx.lineWidth = 0.9 * s;
    ctx.beginPath();
    ctx.roundRect(torsoX - 5.4 * s, shoulderY + 1.2 * s, 10.8 * s, 11.0 * s, 2.0 * s);
    ctx.fill();
    ctx.stroke();

    // Top bedroll flap, lower pocket & buckle straps
    ctx.fillStyle = packShadow;
    ctx.fillRect(torsoX - 5.2 * s, shoulderY + 1.6 * s, 10.4 * s, 3.0 * s);
    ctx.fillStyle = shadeHex(packColor, 0.88);
    ctx.beginPath();
    ctx.roundRect(torsoX - 4.0 * s, shoulderY + 6.4 * s, 8.0 * s, 4.4 * s, 1.1 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 22, 18, 0.65)';
    ctx.lineWidth = 0.65 * s;
    ctx.stroke();
    ctx.fillStyle = '#242420';
    ctx.fillRect(torsoX - 3.0 * s, shoulderY + 4.5 * s, 1.2 * s, 6.5 * s);
    ctx.fillRect(torsoX + 1.8 * s, shoulderY + 4.5 * s, 1.2 * s, 6.5 * s);
    // Metallic buckles
    ctx.fillStyle = '#b6c0c9';
    ctx.fillRect(torsoX - 3.1 * s, shoulderY + 4.2 * s, 1.4 * s, 1.1 * s);
    ctx.fillRect(torsoX + 1.7 * s, shoulderY + 4.2 * s, 1.4 * s, 1.1 * s);
  }

  // 9. Head & Hair (realistic human proportion, not oversized)
  ctx.save();
  // Neck
  ctx.fillStyle = neckColor;
  ctx.fillRect(headX - 2.0 * s, shoulderY - 2.4 * s, 4.0 * s, 3.2 * s);

  // Cranium / face
  ctx.fillStyle = skinColor;
  ctx.strokeStyle = '#2b2019';
  ctx.lineWidth = 0.85 * s;
  ctx.beginPath();
  ctx.ellipse(headX, headY, 4.6 * s, 5.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = hairColor;
  if (facingAway) {
    ctx.beginPath();
    ctx.ellipse(headX, headY - 0.8 * s, 4.8 * s, 4.7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(headX - facingX * 0.6 * s, headY - 1.3 * s, 4.7 * s, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(headX + 4.2 * s, headY - 0.4 * s);
    ctx.quadraticCurveTo(headX + facingX * 1.4 * s, headY - 2.8 * s, headX - 4.2 * s, headY - 0.4 * s);
    ctx.closePath();
    ctx.fill();

    // Subtle brow/eye shadow toward facing
    const eyeCenterX = headX + facingX * 1.8 * s;
    ctx.fillStyle = 'rgba(28, 22, 18, 0.72)';
    ctx.fillRect(eyeCenterX - 1.9 * s, headY + 0.1 * s, 1.3 * s, 0.9 * s);
    ctx.fillRect(eyeCenterX + 0.7 * s, headY + 0.1 * s, 1.3 * s, 0.9 * s);
  }
  ctx.restore();

  // 10. Weapon & Arms in front when facing viewer/side
  if (!facingAway) {
    drawWeaponAndArms(ctx, torsoX, shoulderY + 2.2 * s, aimAngle, weaponMode, jacketColor, jacketShadow, skinColor, time, s);
  }

  // 11. Subtle player ground indicator tick (clean non-neon slate ring)
  if (isPlayer) {
    ctx.strokeStyle = 'rgba(220, 228, 236, 0.34)';
    ctx.lineWidth = Math.max(0.9, 1.1 * s);
    ctx.beginPath();
    ctx.ellipse(screen.x, screen.y + 0.5 * s, 12.5 * s, 6.2 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 12. Compact label & HP bar
  drawUnitLabel(ctx, screen.x, headY - 5.5 * s, survivor.name, survivor.hp, survivor.maxHp, isPlayer, s);
}

/**
 * Draws an articulated 2.5D isometric zombie with archetype silhouettes and
 * deterministic ragged clothing variations.
 */
export function drawDetailedZombie(
  ctx: CanvasRenderingContext2D,
  zombie: ZombieState & { hitFlash?: number },
  time: number,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const screen = worldToScreen(zombie.pos, camera, viewW, viewH, zoom);
  const h = hashString(zombie.id);
  const isBrute = zombie.kind === 'brute' || zombie.kind === 'anchored_mutant';
  const isAnchored = zombie.kind === 'anchored_mutant';
  const isRunner = zombie.kind === 'runner';
  const isSpitter = zombie.kind === 'spitter';

  const archetypeScale = isBrute ? 1.24 : isRunner ? 0.94 : isSpitter ? 0.98 : 1.0;
  const s = zoom * archetypeScale;

  // Deterministic clothing colors
  const walkerShirts = ['#525954', '#4d4a44', '#43505c', '#5e4b45', '#4f543d'];
  const runnerShirts = ['#333136', '#3d2f2f', '#2c3438'];
  const pantsPalette = ['#2d3033', '#36322b', '#272c30'];

  const shirtColor = isBrute
    ? '#3a3b38'
    : isSpitter
      ? '#495239'
      : isRunner
        ? runnerShirts[h % runnerShirts.length]
        : walkerShirts[h % walkerShirts.length];
  const shirtShadow = '#222422';
  const pantsColor = pantsPalette[(h >>> 3) % pantsPalette.length];

  const skinTones = ['#788572', '#6e7a69', '#828775', '#687061'];
  const skinColor = isSpitter ? '#798e59' : skinTones[(h >>> 5) % skinTones.length];
  const skinDark = '#4a5245';

  // Facing direction from velocity
  const speed = Math.hypot(zombie.vel.x, zombie.vel.y);
  const facingAngle =
    speed > 2
      ? worldDirToScreenAngle(zombie.vel)
      : hashUnit(h, 2) * Math.PI * 2;
  const facingX = Math.cos(facingAngle);
  const facingY = Math.sin(facingAngle);

  // Cycle rate by archetype
  const phaseOffset = hashUnit(h, 1) * Math.PI * 2;
  const rate = isRunner ? 12.5 : isBrute ? 4.8 : isSpitter ? 5.6 : 6.2;
  const phase = time * rate + phaseOffset;
  const strideAmp = (isRunner ? 6.2 : isBrute ? 3.8 : 4.2) * Math.min(1, 0.35 + speed / 65) * s;
  const strideL = Math.sin(phase) * strideAmp;
  const strideR = -strideL;

  const hunchDrop = isSpitter ? 5.2 * s : isRunner ? 4.5 * s : isBrute ? 1.5 * s : 2.2 * s;
  const shambleSway = Math.sin(phase * 0.5) * (isBrute ? 1.2 : 2.0) * s;
  const leanX = (isRunner ? 4.6 : isSpitter ? 3.8 : 2.0) * Math.sign(facingX || 1) * s;

  // 1. Slow/thorns feedback at feet
  if (zombie.slowTimer > 0) {
    ctx.save();
    ctx.translate(screen.x, screen.y + 1 * s);
    ctx.strokeStyle = 'rgba(74, 150, 92, 0.65)';
    ctx.lineWidth = Math.max(1.2, 1.4 * s);
    ctx.setLineDash([4 * s, 3 * s]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12.5 * s, 6.2 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Small dark thorns around ring
    ctx.fillStyle = '#365e3f';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + time * 0.8;
      const tx = Math.cos(a) * 12.5 * s;
      const ty = Math.sin(a) * 6.2 * s;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(a) * 3.5 * s, ty - 4.5 * s);
      ctx.lineTo(tx + Math.cos(a + 0.25) * 1.5 * s, ty);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Contact + directional shadow
  drawGroundShadows(ctx, screen.x, screen.y, isBrute ? 12.5 : 9.8, 4.9, s);

  const hipY = screen.y - 13.8 * s + hunchDrop * 0.45;
  const shoulderY = hipY - (isBrute ? 13.2 : 11.8) * s + hunchDrop * 0.55;
  const torsoX = screen.x + leanX * 0.55 + shambleSway * 0.45;
  const headX = torsoX + leanX * 0.45 + facingX * 1.4 * s;
  const headY = shoulderY - (isSpitter ? 4.8 : 6.0) * s;

  // 3. Legs
  const hipSpread = (isBrute ? 4.4 : 2.9) * s;
  drawLeg(ctx, screen.x - hipSpread, hipY, strideL, Math.max(0, Math.cos(phase)) * -1.4 * s, hunchDrop * 0.25, pantsColor, '#1a1c1e', false, false, time, s);
  drawLeg(ctx, screen.x + hipSpread, hipY, strideR, Math.max(0, -Math.cos(phase)) * -1.4 * s, hunchDrop * 0.25, pantsColor, '#1a1c1e', false, false, time, s);

  // 4. Torso (ragged shirt / heavy vest for brute)
  const shoulderW = isBrute ? 10.6 * s : isRunner ? 6.4 * s : 7.3 * s;
  const waistW = isBrute ? 7.8 * s : isRunner ? 4.6 * s : 5.4 * s;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(torsoX - shoulderW, shoulderY);
  ctx.lineTo(torsoX + shoulderW, shoulderY);
  ctx.lineTo(torsoX + waistW, hipY + 1.8 * s);
  // Tattered hem
  ctx.lineTo(torsoX + waistW * 0.25, hipY + 0.5 * s);
  ctx.lineTo(torsoX - waistW * 0.35, hipY + 2.4 * s);
  ctx.lineTo(torsoX - waistW, hipY + 1.2 * s);
  ctx.closePath();

  ctx.fillStyle = shirtColor;
  ctx.fill();
  ctx.strokeStyle = '#151715';
  ctx.lineWidth = 0.9 * s;
  ctx.stroke();

  // Dark bloodstain patch on chest/hem
  const stainX = torsoX + (hashUnit(h, 4) - 0.5) * 6 * s;
  const stainY = shoulderY + (4 + hashUnit(h, 5) * 5) * s;
  ctx.fillStyle = 'rgba(74, 18, 18, 0.72)';
  ctx.beginPath();
  ctx.ellipse(stainX, stainY, (isBrute ? 4.2 : 2.6) * s, 2.2 * s, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Brute torn tactical vest straps
  if (isBrute) {
    ctx.strokeStyle = '#252623';
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath();
    ctx.moveTo(torsoX - 5.2 * s, shoulderY + 0.5 * s);
    ctx.lineTo(torsoX - 4.0 * s, hipY);
    ctx.moveTo(torsoX + 5.2 * s, shoulderY + 0.5 * s);
    ctx.lineTo(torsoX + 4.0 * s, hipY);
    ctx.stroke();
  }

  // Anchored mutant metal shoulder plates
  if (isAnchored) {
    ctx.fillStyle = '#3b4652';
    ctx.strokeStyle = '#1a2026';
    ctx.lineWidth = 1.0 * s;
    ctx.beginPath();
    ctx.roundRect(torsoX - shoulderW - 1.5 * s, shoulderY - 1.8 * s, 6.2 * s, 5.2 * s, 1.4 * s);
    ctx.roundRect(torsoX + shoulderW - 4.7 * s, shoulderY - 1.8 * s, 6.2 * s, 5.2 * s, 1.4 * s);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 5. Spitter acid vesicles on hunched shoulder/back
  if (isSpitter) {
    const acidPulse = 0.7 + Math.sin(time * 5.2 + phaseOffset) * 0.3;
    ctx.fillStyle = `rgba(132, 204, 22, ${(0.55 * acidPulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(torsoX - 3.6 * s, shoulderY + 0.6 * s, 2.4 * s, 0, Math.PI * 2);
    ctx.arc(torsoX + 1.8 * s, shoulderY - 0.5 * s, 1.9 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Extended shambling arms
  const reachX = facingX * (isRunner ? 11.5 : 9.8) * s;
  const reachY = facingY * 5.5 * s + Math.sin(phase) * 1.4 * s;
  ctx.lineCap = 'round';
  ctx.lineWidth = (isBrute ? 4.4 : 3.0) * s;
  ctx.strokeStyle = skinDark;
  ctx.beginPath();
  ctx.moveTo(torsoX - shoulderW * 0.85, shoulderY + 2.0 * s);
  ctx.lineTo(torsoX - shoulderW * 0.55 + reachX, shoulderY + 4.5 * s + reachY);
  ctx.stroke();

  ctx.strokeStyle = skinColor;
  ctx.lineWidth = (isBrute ? 4.0 : 2.7) * s;
  ctx.beginPath();
  ctx.moveTo(torsoX + shoulderW * 0.85, shoulderY + 2.0 * s);
  ctx.lineTo(torsoX + shoulderW * 0.55 + reachX, shoulderY + 3.8 * s - reachY * 0.45);
  ctx.stroke();

  // 7. Head
  ctx.fillStyle = skinColor;
  ctx.strokeStyle = '#1b1f1a';
  ctx.lineWidth = 0.85 * s;
  ctx.beginPath();
  ctx.ellipse(headX, headY, (isBrute ? 4.8 : 4.2) * s, (isBrute ? 5.2 : 4.8) * s, 0.1 * Math.sign(facingX || 1), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sparse dark hair / recessed shadow
  if (h % 3 !== 0) {
    ctx.fillStyle = '#252622';
    ctx.beginPath();
    ctx.arc(headX, headY - 1.5 * s, (isBrute ? 4.6 : 4.0) * s, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
  }

  // Hollow dark eyes with pale necrotic glint / spitter acid mouth glow
  if (facingY > -0.35) {
    const ex = headX + facingX * 1.6 * s;
    ctx.fillStyle = '#141713';
    ctx.fillRect(ex - 1.7 * s, headY - 0.3 * s, 1.25 * s, 1.15 * s);
    ctx.fillRect(ex + 0.6 * s, headY - 0.3 * s, 1.25 * s, 1.15 * s);
    // Pale dead eyes
    ctx.fillStyle = isSpitter
      ? 'rgba(186, 238, 102, 0.85)'
      : isAnchored
        ? 'rgba(125, 211, 252, 0.82)'
        : 'rgba(218, 224, 210, 0.72)';
    ctx.fillRect(ex - 1.35 * s, headY - 0.05 * s, 0.6 * s, 0.6 * s);
    ctx.fillRect(ex + 0.9 * s, headY - 0.05 * s, 0.6 * s, 0.6 * s);
    if (isSpitter) {
      ctx.fillStyle = 'rgba(132, 204, 22, 0.82)';
      ctx.beginPath();
      ctx.arc(ex, headY + 2.2 * s, 1.2 * s, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Dark bruised jaw line / dried blood detail
      ctx.fillStyle = 'rgba(74, 18, 18, 0.55)';
      ctx.fillRect(ex - 0.9 * s, headY + 2.1 * s, 1.9 * s, 0.85 * s);
    }
  }

  // 8. Hit flash overlay
  const hitFlash = zombie.hitFlash ?? 0;
  if (hitFlash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.68, hitFlash * 0.65);
    ctx.fillStyle = '#f1ece2';
    ctx.beginPath();
    ctx.ellipse(torsoX, (headY + hipY) * 0.5, shoulderW * 1.05, (hipY - headY) * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 9. Discreet HP bar only when damaged
  if (zombie.hp < zombie.maxHp && zombie.hp > 0) {
    const ratio = Math.max(0, Math.min(1, zombie.hp / zombie.maxHp));
    const barW = (isBrute ? 28 : 22) * zoom;
    const barH = 2.6 * zoom;
    const barX = screen.x - barW * 0.5;
    const barY = headY - 8.5 * s;

    ctx.fillStyle = 'rgba(10, 10, 12, 0.72)';
    ctx.fillRect(barX - 0.5, barY - 0.5, barW + 1, barH + 1);
    ctx.fillStyle = '#992828';
    ctx.fillRect(barX, barY, barW * ratio, barH);
  }
}

/**
 * Draws an organic dried/fresh blood splatter decal on the isometric ground plane.
 */
export function drawBloodDecal(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  seed: number | string,
  scale: number,
  alpha: number,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  if (alpha <= 0.01) return;
  const screen = worldToScreen(pos, camera, viewW, viewH, zoom);
  const h = typeof seed === 'string' ? hashString(seed) : hashString(String(seed));
  const s = zoom * scale;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(screen.x, screen.y);

  // Outer dark crimson pool (#4a1212) flattened to 2:1 iso plane
  const blobs = 3 + (h % 3);
  ctx.fillStyle = '#4a1212';
  for (let i = 0; i < blobs; i++) {
    const ox = (hashUnit(h, i * 3 + 1) - 0.5) * 14 * s;
    const oy = (hashUnit(h, i * 3 + 2) - 0.5) * 7 * s;
    const rx = (5.5 + hashUnit(h, i * 3 + 3) * 6.5) * s;
    const ry = rx * 0.5;
    ctx.beginPath();
    ctx.ellipse(ox, oy, rx, ry, (hashUnit(h, i + 11) - 0.5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Coagulated dark core (#2e0a0a)
  ctx.fillStyle = '#2e0a0a';
  const coreRx = (4.2 + hashUnit(h, 21) * 4.0) * s;
  ctx.beginPath();
  ctx.ellipse(0, 0, coreRx, coreRx * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  // Satellite droplets
  ctx.fillStyle = '#4a1212';
  for (let i = 0; i < 4; i++) {
    const ang = hashUnit(h, 30 + i) * Math.PI * 2;
    const dist = (9 + hashUnit(h, 40 + i) * 9) * s;
    const dr = (1.1 + hashUnit(h, 50 + i) * 1.8) * s;
    ctx.beginPath();
    ctx.ellipse(Math.cos(ang) * dist, Math.sin(ang) * dist * 0.5, dr, dr * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

import { ROW_Y } from "../data/balance.ts";
import type { BattleEnemy, RunState, UnitDefId } from "../core/types.ts";
import { squadPos } from "../core/army.ts";
import { laneX, PAL, yFrac } from "./palette.ts";

let specks: { x: number; y: number }[] | null = null;

function paperSpecks(): { x: number; y: number }[] {
  if (specks) return specks;
  const baked: { x: number; y: number }[] = [];
  let seed = 0x5eed;
  for (let i = 0; i < 70; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const x = (seed % 1000) / 1000;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const y = (seed % 1000) / 1000;
    baked.push({ x, y });
  }
  specks = baked;
  return baked;
}

function blot(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PAL.ink;
  ctx.stroke();
}

function puppet(ctx: CanvasRenderingContext2D, id: UnitDefId | BattleEnemy["defId"], flash: boolean) {
  const body = flash ? PAL.gold : PAL.ink;
  if (id === "hero_ivan") {
    blot(ctx, 0, 8, 12, 14, PAL.cinnabar);
    blot(ctx, 0, -12, 9, 9, PAL.parchment);
    ctx.fillStyle = PAL.cinnabar;
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.lineTo(8, -28);
    ctx.lineTo(12, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, 4);
    ctx.lineTo(24, -16);
    ctx.stroke();
    return;
  }
  if (id === "unit_goat") {
    blot(ctx, 0, 6, 13, 11, PAL.parchment);
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.quadraticCurveTo(-14, -24, -2, -16);
    ctx.moveTo(6, -6);
    ctx.quadraticCurveTo(14, -24, 2, -16);
    ctx.stroke();
    ctx.strokeStyle = PAL.cinnabar;
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.lineTo(-18, 12);
    ctx.moveTo(12, 4);
    ctx.lineTo(18, 12);
    ctx.stroke();
    return;
  }
  if (id === "unit_cat") {
    blot(ctx, 0, 6, 12, 12, body === PAL.gold ? PAL.gold : PAL.ink);
    ctx.fillStyle = PAL.gold;
    ctx.fillRect(-8, 6, 16, 3);
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(-14, -16);
    ctx.lineTo(-2, -8);
    ctx.moveTo(8, -4);
    ctx.lineTo(14, -16);
    ctx.lineTo(2, -8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PAL.ink;
    ctx.stroke();
    return;
  }
  if (id === "unit_bear") {
    blot(ctx, 0, 8, 16, 16, body === PAL.gold ? PAL.gold : PAL.ink);
    blot(ctx, -10, -10, 5, 5, PAL.ink);
    blot(ctx, 10, -10, 5, 5, PAL.ink);
    ctx.fillStyle = PAL.cinnabar;
    ctx.fillRect(-14, 6, 28, 4);
    return;
  }
  if (id === "enemy_raven") {
    ctx.fillStyle = PAL.ink;
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.lineTo(0, -4);
    ctx.lineTo(16, 4);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PAL.gold;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(8, 2);
    ctx.lineTo(0, 6);
    ctx.fill();
    return;
  }
  if (id === "enemy_werewolf") {
    blot(ctx, 0, 6, 12, 10, PAL.ink);
    ctx.beginPath();
    ctx.moveTo(8, 2);
    ctx.lineTo(20, 6);
    ctx.lineTo(8, 10);
    ctx.closePath();
    ctx.fillStyle = PAL.parchment;
    ctx.fill();
    ctx.stroke();
    return;
  }
  blot(ctx, 0, 8, 12, 14, PAL.gzhel);
  blot(ctx, 4, -2, 3, 3, PAL.cinnabar);
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, pct: number) {
  const width = 30;
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(x - width / 2, y, width, 5);
  ctx.fillStyle = pct < 0.35 ? PAL.cinnabar : PAL.fir;
  ctx.fillRect(x - width / 2, y, Math.max(0, width * pct), 5);
}

function drawActor(
  ctx: CanvasRenderingContext2D,
  id: UnitDefId | BattleEnemy["defId"],
  x: number,
  y: number,
  frame: number,
  flash: number,
  hp: number,
  maxHp: number,
  stars: number,
  reduceMotion: boolean,
) {
  const squash = reduceMotion ? 1 : 1 + ((frame + Math.floor(x)) % 2 === 0 ? 0.06 : -0.04);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, squash);
  puppet(ctx, id, flash > 0);
  ctx.restore();
  if (maxHp > 0) bar(ctx, x, y - 34, hp / maxHp);
  if (stars > 1) {
    const gap = 9;
    const start = x - ((stars - 1) * gap) / 2;
    for (let i = 0; i < stars; i++) {
      ctx.beginPath();
      ctx.arc(start + i * gap, y + 28, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = PAL.gold;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = PAL.ink;
      ctx.stroke();
    }
  }
}

function drawIzba(ctx: CanvasRenderingContext2D, x: number, y: number, hp: number, maxHp: number) {
  ctx.fillStyle = PAL.cinnabar;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 28, y);
  ctx.lineTo(x, y - 26);
  ctx.lineTo(x + 28, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PAL.parchment;
  ctx.fillRect(x - 22, y, 44, 28);
  ctx.strokeRect(x - 22, y, 44, 28);
  ctx.fillStyle = PAL.gold;
  ctx.fillRect(x - 6, y + 8, 12, 12);
  ctx.strokeRect(x - 6, y + 8, 12, 12);
  ctx.beginPath();
  ctx.moveTo(x - 16, y + 28);
  ctx.lineTo(x - 22, y + 42);
  ctx.moveTo(x + 16, y + 28);
  ctx.lineTo(x + 22, y + 42);
  ctx.stroke();
  bar(ctx, x, y - 32, maxHp === 0 ? 0 : hp / maxHp);
}

export function drawField(
  canvas: HTMLCanvasElement,
  state: RunState,
  timeMs: number,
  reduceMotion: boolean,
) {
  const cssW = canvas.clientWidth;
  const cssH = canvas.clientHeight;
  if (cssW < 2 || cssH < 2) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const pxW = Math.floor(cssW * dpr);
  const pxH = Math.floor(cssH * dpr);
  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = PAL.parchment;
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.fillStyle = "rgba(59, 42, 30, 0.06)";
  for (const speck of paperSpecks()) ctx.fillRect(speck.x * cssW, speck.y * cssH, 2, 2);

  const frame = Math.floor((timeMs / 1000) * 12);
  const battle = state.battle;
  const shake = !reduceMotion && battle && battle.tick < battle.shakeUntil;
  ctx.save();
  if (shake) ctx.translate(frame % 2 === 0 ? 4 : -4, 0);

  ctx.lineWidth = 16;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(59, 42, 30, 0.12)";
  for (let lane = 0; lane < 3; lane++) {
    const x = laneX(lane, cssW);
    ctx.beginPath();
    ctx.moveTo(x, yFrac(0) * cssH);
    ctx.lineTo(x, cssH);
    ctx.stroke();
  }

  const actors: {
    id: UnitDefId | BattleEnemy["defId"];
    x: number;
    y: number;
    flash: number;
    hp: number;
    maxHp: number;
    stars: number;
  }[] = [];

  if (battle && (state.phase === "battle" || state.phase === "wave_clear" || state.phase === "summary")) {
    for (const unit of battle.units) {
      if (!unit.alive && unit.flash <= 0) continue;
      actors.push({
        id: unit.defId,
        x: laneX(unit.x, cssW),
        y: yFrac(unit.y) * cssH,
        flash: unit.flash,
        hp: unit.hp,
        maxHp: unit.maxHp,
        stars: 0,
      });
    }
    for (const enemy of battle.enemies) {
      if (!enemy.alive && enemy.flash <= 0) continue;
      actors.push({
        id: enemy.defId,
        x: laneX(enemy.x, cssW),
        y: yFrac(enemy.y) * cssH,
        flash: enemy.flash,
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        stars: 0,
      });
    }
  } else {
    for (let index = 0; index < state.squad.length; index++) {
      const unit = state.squad[index];
      if (!unit) continue;
      const pos = squadPos(index);
      const y = ROW_Y[pos.row] ?? 7;
      actors.push({
        id: unit.defId,
        x: laneX(pos.lane, cssW),
        y: yFrac(y) * cssH,
        flash: 0,
        hp: 1,
        maxHp: 1,
        stars: unit.stars,
      });
    }
  }

  for (const actor of actors) {
    drawActor(ctx, actor.id, actor.x, actor.y, frame, actor.flash, actor.hp, actor.maxHp, actor.stars, reduceMotion);
  }

  drawIzba(ctx, cssW / 2, yFrac(10) * cssH - 8, state.izbaHp, state.izbaMax);
  ctx.restore();
}

export function squadAnchor(lane: number, row: number): { left: string; top: string } {
  const y = ROW_Y[row] ?? 7;
  return {
    left: `${(lane / 3) * 100}%`,
    top: `${(yFrac(y) - 0.06) * 100}%`,
  };
}

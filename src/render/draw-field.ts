import { ROW_Y } from "../data/balance.ts";
import type { BattleEnemy, RunState, UnitDefId } from "../core/types.ts";
import { squadPos } from "../core/army.ts";
import { laneX, PAL, yFrac } from "./palette.ts";
import { spriteOf } from "./art.ts";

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

function coverImage(ctx: CanvasRenderingContext2D, image: HTMLImageElement, width: number, height: number) {
  const ratio = image.naturalWidth / image.naturalHeight;
  const frame = width / height;
  let dw = width;
  let dh = height;
  let dx = 0;
  let dy = 0;
  if (ratio > frame) {
    dh = height;
    dw = height * ratio;
    dx = (width - dw) / 2;
  } else {
    dw = width;
    dh = width / ratio;
    dy = (height - dh) / 2;
  }
  ctx.drawImage(image, dx, dy, dw, dh);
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
  const painted = spriteOf(id);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, squash);
  if (painted) {
    const height = id === "unit_bear" ? 96 : id === "hero_ivan" ? 88 : 78;
    const width = height * (painted.naturalWidth / painted.naturalHeight);
    ctx.drawImage(painted, -width / 2, -height * 0.78, width, height);
  } else {
    puppet(ctx, id, flash > 0);
  }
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

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTree(ctx: CanvasRenderingContext2D, x: number, ground: number, scale: number) {
  ctx.fillStyle = PAL.fir;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, ground - 34 * scale);
  ctx.lineTo(x + 11 * scale, ground - 12 * scale);
  ctx.lineTo(x - 11 * scale, ground - 12 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, ground - 22 * scale);
  ctx.lineTo(x + 14 * scale, ground);
  ctx.lineTo(x - 14 * scale, ground);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#6A4A32";
  ctx.fillRect(x - 2 * scale, ground, 4 * scale, 7 * scale);
}

function drawKalina(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = PAL.fir;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 10, y - 18, x + 1, y - 30);
  ctx.stroke();
  ctx.fillStyle = PAL.cinnabar;
  for (const [dx, dy] of [
    [0, -32],
    [7, -26],
    [-5, -24],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = PAL.ink;
    ctx.stroke();
  }
}

function drawScenery(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeMs: number,
  reduceMotion: boolean,
) {
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.46);
  sky.addColorStop(0, "#E6D3A6");
  sky.addColorStop(1, PAL.parchment);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height * 0.5);

  ctx.fillStyle = "#D9C49A";
  ctx.beginPath();
  ctx.moveTo(0, height * 0.2);
  ctx.quadraticCurveTo(width * 0.5, height * 0.13, width, height * 0.21);
  ctx.lineTo(width, height * 0.34);
  ctx.lineTo(0, height * 0.32);
  ctx.closePath();
  ctx.fill();

  [0.08, 0.2, 0.31, 0.69, 0.82, 0.93].forEach((fx, index) => {
    drawTree(ctx, fx * width, height * 0.2, 0.62 + (index % 3) * 0.16);
  });

  const drift = reduceMotion ? 0 : Math.sin(timeMs / 780);
  ctx.fillStyle = "#74846C";
  ctx.beginPath();
  ctx.moveTo(0, height * 0.3);
  for (let x = 0; x <= width; x += 18) {
    ctx.lineTo(x, height * 0.3 + Math.sin(x / 36 + drift) * 3);
  }
  ctx.lineTo(width, height * 0.47);
  ctx.lineTo(0, height * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(53, 37, 28, 0.28)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const wave = height * 0.37 + drift * 2;
  ctx.moveTo(0, wave);
  for (let x = 0; x <= width; x += 14) ctx.lineTo(x, wave + Math.sin(x / 16 + drift) * 2);
  ctx.stroke();

  ctx.fillStyle = "#E8D6AE";
  ctx.fillRect(0, height * 0.6, width, height * 0.4);

  for (let lane = 0; lane < 3; lane++) {
    const x = laneX(lane, width);
    const plankW = Math.max(16, width * 0.15);
    ctx.fillStyle = lane === 1 ? "#C9A56A" : "#D7B57A";
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 2;
    roundRect(ctx, x - plankW / 2, height * 0.15, plankW, height * 0.74, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(53, 37, 28, 0.32)";
    ctx.lineWidth = 1;
    for (let y = height * 0.19; y < height * 0.86; y += 13) {
      ctx.beginPath();
      ctx.moveTo(x - plankW / 2 + 3, y);
      ctx.lineTo(x + plankW / 2 - 3, y);
      ctx.stroke();
    }
  }

  ctx.fillStyle = "#7A5230";
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2;
  ctx.fillRect(width * 0.05, height * 0.33, width * 0.9, 7);
  ctx.strokeRect(width * 0.05, height * 0.33, width * 0.9, 7);

  drawKalina(ctx, 16, height * 0.74);
  drawKalina(ctx, width - 16, height * 0.74);

  if (!reduceMotion) {
    const bird = ((timeMs / 38) % (width + 36)) - 18;
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bird - 9, height * 0.07);
    ctx.quadraticCurveTo(bird - 4, height * 0.045, bird, height * 0.07);
    ctx.quadraticCurveTo(bird + 4, height * 0.045, bird + 9, height * 0.07);
    ctx.stroke();
  }
}

function drawIzba(ctx: CanvasRenderingContext2D, x: number, y: number, hp: number, maxHp: number) {
  ctx.fillStyle = "rgba(53, 37, 28, 0.12)";
  ctx.beginPath();
  ctx.ellipse(x, y + 44, 36, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 20);
  ctx.lineTo(x - 24, y + 40);
  ctx.moveTo(x + 18, y + 20);
  ctx.lineTo(x + 24, y + 40);
  ctx.stroke();

  ctx.fillStyle = PAL.paper;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.4;
  roundRect(ctx, x - 26, y - 4, 52, 28, 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(53, 37, 28, 0.28)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const line = y + 2 + i * 6;
    ctx.beginPath();
    ctx.moveTo(x - 24, line);
    ctx.lineTo(x + 24, line);
    ctx.stroke();
  }

  ctx.fillStyle = "#6B4226";
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2;
  roundRect(ctx, x - 7, y + 6, 14, 18, 7);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PAL.paper;
  ctx.strokeStyle = PAL.fir;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x + 10, y + 2, 10, 8);
  ctx.fillRect(x + 10, y + 2, 10, 8);
  ctx.beginPath();
  ctx.moveTo(x + 15, y + 2);
  ctx.lineTo(x + 15, y + 10);
  ctx.moveTo(x + 10, y + 6);
  ctx.lineTo(x + 20, y + 6);
  ctx.stroke();

  ctx.fillStyle = PAL.cinnabar;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 34, y - 2);
  ctx.lineTo(x, y - 30);
  ctx.lineTo(x + 34, y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#6B4226";
  ctx.fillRect(x + 12, y - 26, 8, 12);
  ctx.strokeRect(x + 12, y - 26, 8, 12);

  ctx.strokeStyle = PAL.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 16);
  ctx.lineTo(x + 8, y - 16);
  ctx.stroke();

  bar(ctx, x, y - 38, maxHp === 0 ? 0 : hp / maxHp);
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
  const bridge = spriteOf("bridge");
  if (bridge) {
    coverImage(ctx, bridge, cssW, cssH);
    ctx.fillStyle = "rgba(36, 28, 24, 0.12)";
    ctx.fillRect(0, 0, cssW, cssH);
    for (let lane = 0; lane < 3; lane++) {
      const x = laneX(lane, cssW);
      const plankW = Math.max(18, cssW * 0.16);
      ctx.fillStyle = lane === 1 ? "rgba(245, 197, 103, 0.16)" : "rgba(243, 229, 195, 0.1)";
      ctx.strokeStyle = "rgba(53, 37, 28, 0.35)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, x - plankW / 2, cssH * 0.16, plankW, cssH * 0.7, 4);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = PAL.parchment;
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.fillStyle = "rgba(53, 37, 28, 0.045)";
    for (const speck of paperSpecks()) ctx.fillRect(speck.x * cssW, speck.y * cssH, 2, 2);
    drawScenery(ctx, cssW, cssH, timeMs, reduceMotion);
  }

  const frame = Math.floor((timeMs / 1000) * 12);
  const battle = state.battle;
  const shake = !reduceMotion && battle && battle.tick < battle.shakeUntil;
  ctx.save();
  if (shake) ctx.translate(frame % 2 === 0 ? 3 : -3, 0);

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

  const izbaY = Math.min(yFrac(10) * cssH - 8, cssH - 48);
  drawIzba(ctx, cssW / 2, izbaY, state.izbaHp, state.izbaMax);
  ctx.restore();
}

export function squadAnchor(lane: number, row: number): { left: string; top: string } {
  const y = ROW_Y[row] ?? 7;
  return {
    left: `${(lane / 3) * 100}%`,
    top: `${(yFrac(y) - 0.06) * 100}%`,
  };
}

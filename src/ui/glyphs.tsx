import type { SymbolId, UnitDefId } from "../core/types.ts";
import { ART_URL } from "../render/art.ts";

const box = "0 0 64 64";

export function UnitMark({ id }: { id: UnitDefId }) {
  const url = ART_URL[id];
  if (url) return <img className="symbol-glyph unit-portrait" src={url} alt="" />;
  const symbol: SymbolId = id === "unit_goat" ? "goat" : id === "unit_cat" ? "cat" : id === "unit_bear" ? "bear" : "coin";
  return <SymbolGlyph id={symbol} />;
}

export function SymbolGlyph({ id }: { id: SymbolId }) {
  if (id === "goat") {
    return (
      <svg viewBox={box} className="symbol-glyph" aria-hidden="true">
        <ellipse cx="32" cy="40" rx="14" ry="12" fill="var(--color-parchment)" stroke="var(--color-ink)" strokeWidth="3" />
        <path d="M24 30 Q16 12 30 20 M40 30 Q48 12 34 20" fill="none" stroke="var(--color-gold)" strokeWidth="3" />
        <path d="M20 40 H12 M44 40 H52" stroke="var(--color-cinnabar)" strokeWidth="3" />
      </svg>
    );
  }
  if (id === "cat") {
    return (
      <svg viewBox={box} className="symbol-glyph" aria-hidden="true">
        <circle cx="32" cy="36" r="14" fill="var(--color-ink)" />
        <path d="M20 28 L14 12 L28 24 Z M44 28 L50 12 L36 24 Z" fill="var(--color-ink)" stroke="var(--color-gold)" strokeWidth="2" />
        <path d="M22 40 H42" stroke="var(--color-gold)" strokeWidth="3" />
        <circle cx="26" cy="34" r="2" fill="var(--color-gold)" />
        <circle cx="38" cy="34" r="2" fill="var(--color-gold)" />
      </svg>
    );
  }
  if (id === "bear") {
    return (
      <svg viewBox={box} className="symbol-glyph" aria-hidden="true">
        <circle cx="18" cy="20" r="7" fill="var(--color-ink)" />
        <circle cx="46" cy="20" r="7" fill="var(--color-ink)" />
        <circle cx="32" cy="38" r="16" fill="var(--color-ink)" />
        <rect x="22" y="36" width="20" height="5" fill="var(--color-cinnabar)" />
        <circle cx="32" cy="42" r="4" fill="var(--color-parchment)" />
      </svg>
    );
  }
  if (id === "coin") {
    return (
      <svg viewBox={box} className="symbol-glyph" aria-hidden="true">
        <circle cx="32" cy="32" r="16" fill="var(--color-gold)" stroke="var(--color-ink)" strokeWidth="3" />
        <circle cx="32" cy="32" r="8" fill="none" stroke="var(--color-ink)" strokeWidth="3" />
      </svg>
    );
  }
  return (
    <svg viewBox={box} className="symbol-glyph" aria-hidden="true">
      <path d="M12 18 H52 L32 28 Z" fill="var(--color-ink)" />
      <circle cx="32" cy="40" r="14" fill="var(--color-parchment)" stroke="var(--color-ink)" strokeWidth="3" />
      <circle cx="32" cy="40" r="5" fill="var(--color-cinnabar)" />
    </svg>
  );
}

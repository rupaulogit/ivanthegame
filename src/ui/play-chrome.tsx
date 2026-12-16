import { ChevronLeft, Coins, Heart, Settings, Star } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "../locales/i18n.ts";

export function DecorativeDivider() {
  return (
    <div className="folk-divider" aria-hidden="true">
      <span />
      <svg viewBox="0 0 72 16" className="folk-divider-mark">
        <path d="M4 8 H28 M44 8 H68" stroke="currentColor" strokeWidth="1.4" />
        <path d="M36 1.5 L41 8 L36 14.5 L31 8 Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M36 5.2 L38.2 8 L36 10.8 L33.8 8 Z" fill="currentColor" />
      </svg>
      <span />
    </div>
  );
}

export function GameHeader({ onBack, onSettings }: { onBack: () => void; onSettings: () => void }) {
  return (
    <header className="game-header">
      <button type="button" className="icon-btn" onClick={onBack} aria-label={t("nav.back")}>
        <ChevronLeft aria-hidden="true" />
      </button>
      <div className="location-block">
        <p className="location-kicker">{t("hud.actShort")}</p>
        <h1 className="location-title">{t("hud.place")}</h1>
        <DecorativeDivider />
      </div>
      <button type="button" className="icon-btn" onClick={onSettings} aria-label={t("menu.settings")}>
        <Settings aria-hidden="true" />
      </button>
    </header>
  );
}

function ResourceIndicator({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="resource">
      <span className="resource-icon" aria-hidden="true">
        {children}
      </span>
      <span className="resource-copy">
        <span className="resource-label">{label}</span>
        <span className="resource-value" key={value}>
          {value}
        </span>
      </span>
    </div>
  );
}

export function PlayerHUD({
  title,
  wave,
  home,
  gold,
  luck,
}: {
  title: string;
  wave: string;
  home: string;
  gold: string;
  luck: string;
}) {
  return (
    <section className="player-hud" aria-label={t("hud.hero")}>
      <div className="player-line">
        <span className="resource-label">{t("hud.hero")}</span>
        <span className="player-name" data-testid="ivan-title">
          {title}
        </span>
      </div>
      <div className="hud-stats">
        <ResourceIndicator label={t("hud.waveLabel")} value={wave}>
          <WaveMark />
        </ResourceIndicator>
        <ResourceIndicator label={t("hud.homeLabel")} value={home}>
          <Heart />
        </ResourceIndicator>
        <ResourceIndicator label={t("hud.goldLabel")} value={gold}>
          <Coins />
        </ResourceIndicator>
        <ResourceIndicator label={t("hud.luckLabel")} value={luck}>
          <Star />
        </ResourceIndicator>
      </div>
    </section>
  );
}

export function InstructionPlate({ text }: { text: string }) {
  return (
    <p className="instruction" data-testid="lesson">
      <span className="instruction-mark" aria-hidden="true" />
      {text}
    </p>
  );
}

function WaveMark() {
  return (
    <svg viewBox="0 0 24 24" className="resource-svg">
      <path
        d="M3 16c2 0 2-3 4-3s2 3 4 3 2-3 4-3 2 3 4 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M4 8h10l-2 3h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

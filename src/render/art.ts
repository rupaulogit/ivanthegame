import bearUrl from "../assets/art/bear.png";
import bridgeUrl from "../assets/art/bridge.webp";
import casketUrl from "../assets/art/casket.png";
import catUrl from "../assets/art/cat.png";
import ghoulUrl from "../assets/art/ghoul.png";
import goatUrl from "../assets/art/goat.png";
import ivanUrl from "../assets/art/ivan.png";
import menuUrl from "../assets/art/menu.webp";
import ravenUrl from "../assets/art/raven.png";
import wolfUrl from "../assets/art/wolf.png";

/** Public urls for DOM. Canvas uses the decoded elements from ensureSprites. */
export const ART_URL = {
  hero_ivan: ivanUrl,
  unit_goat: goatUrl,
  unit_cat: catUrl,
  unit_bear: bearUrl,
  enemy_ghoul: ghoulUrl,
  enemy_werewolf: wolfUrl,
  enemy_raven: ravenUrl,
  bridge: bridgeUrl,
  casket: casketUrl,
  menu: menuUrl,
} as const;

const cache = new Map<string, HTMLImageElement>();

export function ensureSprites(): void {
  if (typeof window === "undefined" || cache.size > 0) return;
  for (const [id, url] of Object.entries(ART_URL)) {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    cache.set(id, image);
  }
}

export function spriteOf(id: string): HTMLImageElement | null {
  ensureSprites();
  const image = cache.get(id);
  if (!image || !image.complete || image.naturalWidth < 2) return null;
  return image;
}

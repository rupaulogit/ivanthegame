import { BookOpen, Pin, Settings, Star, Swords, Trophy } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { isSquadOpen, makeUnit, squadIndex, unitStats } from "../core/army.ts";
import { absorbTargets, activeBonds, pctMods } from "../core/brotherhood.ts";
import { dispatch, present } from "../core/dispatch.ts";
import type { Command, GameEvent, RunState, SlotRef, SymbolId, Unit, UnitDefId } from "../core/types.ts";
import { symbolChances } from "../core/weights.ts";
import { bondsOf, TRAITS } from "../data/brotherhood.ts";
import { UNIT_DEFS } from "../data/units.ts";
import { SYMBOLS } from "../data/symbols.ts";
import { t } from "../locales/i18n.ts";
import { primeGusli, setGusliMuted, setGusliPace } from "../platform/gusli.ts";
import { DEFAULT_META, encodeRun, META_KEY, parseMeta, parseRun, RUN_KEY, webPlatform, type Meta } from "../platform/storage.ts";
import { drawField, squadAnchor } from "../render/draw-field.ts";
import { ART_URL } from "../render/art.ts";
import { SymbolGlyph, UnitMark } from "./glyphs.tsx";
import { advanceLesson, clampLesson, lessonCaption, type Lesson } from "./lesson.ts";
import { GameHeader, InstructionPlate, PlayerHUD } from "./play-chrome.tsx";

type Screen = "menu" | "book" | "records" | "settings" | "play";

const BOOK: UnitDefId[] = ["hero_ivan", "unit_goat", "unit_cat", "unit_bear"];
const REEL: SymbolId[] = SYMBOLS.map((symbol) => symbol.id);

function freshSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] || 1;
}

export function GameApp() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [run, setRun] = useState<RunState | null>(null);
  const [resume, setResume] = useState<RunState | null>(null);
  const [meta, setMeta] = useState<Meta>(DEFAULT_META);
  const [toast, setToast] = useState<string | null>(null);
  const [chosen, setChosen] = useState<number[]>([]);
  const [held, setHeld] = useState<{ area: "squad" | "bench"; index: number } | null>(null);
  const [chancesOpen, setChancesOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [spinning, setSpinning] = useState(false);
  const [stopped, setStopped] = useState(3);
  const [flick, setFlick] = useState(0);
  const [settingsFrom, setSettingsFrom] = useState<"menu" | "play">("menu");
  const [confirm, setConfirm] = useState<null | "new" | "reset">(null);
  const [prepView, setPrepView] = useState<"casket" | "squad">("casket");
  const metaRef = useRef(meta);
  metaRef.current = meta;
  const runRef = useRef(run);
  runRef.current = run;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const saveRev = useRef(0);
  const scoredRun = useRef("");

  useEffect(() => {
    let cancel = false;
    void (async () => {
      const [metaRaw, runRaw] = await Promise.all([webPlatform.load(META_KEY), webPlatform.load(RUN_KEY)]);
      if (cancel) return;
      const loadedMeta = parseMeta(metaRaw);
      metaRef.current = loadedMeta;
      setMeta(loadedMeta);
      setResume(parseRun(runRaw));
    })();
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!run || run.phase === "summary") return;
    const tick = run.battle?.tick ?? 0;
    if (run.phase === "battle" && tick !== 0 && tick % 30 !== 0) return;
    saveRev.current += 1;
    setResume(run);
    void webPlatform.save(RUN_KEY, encodeRun(run, saveRev.current));
  }, [run]);

  useEffect(() => {
    if (run?.phase !== "summary") return;
    const key = `${run.seed}:${run.victory ? "w" : "l"}`;
    if (scoredRun.current === key) return;
    scoredRun.current = key;
    const current = metaRef.current;
    const next: Meta = {
      ...current,
      bestWave: Math.max(current.bestWave, run.wave),
      victories: current.victories + (run.victory ? 1 : 0),
    };
    metaRef.current = next;
    setMeta(next);
    setResume(null);
    void webPlatform.save(META_KEY, JSON.stringify(next));
    void webPlatform.clear(RUN_KEY);
  }, [run]);

  useEffect(() => {
    const onHide = () => {
      if (!document.hidden) return;
      const current = runRef.current;
      if (current?.phase === "battle") setPaused(true);
      if (current && current.phase !== "summary") {
        saveRev.current += 1;
        void webPlatform.save(RUN_KEY, encodeRun(current, saveRev.current));
      }
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
    };
  }, []);

  useEffect(() => {
    setGusliMuted(meta.muted);
    setGusliPace(screen === "play" && run?.phase === "battle" ? "battle" : "walk");
  }, [meta.muted, screen, run?.phase]);

  useEffect(() => {
    const unlock = () => {
      if (!metaRef.current.muted) primeGusli();
    };
    window.addEventListener("pointerdown", unlock);
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    if (screen !== "play" || run?.phase !== "battle") return;
    let frame = 0;
    let acc = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!pausedRef.current) {
        acc += dt * speedRef.current;
        const step = 1 / 30;
        let ticks = 0;
        const cap = 8;
        while (acc >= step && ticks < cap) {
          acc -= step;
          ticks += 1;
        }
        if (acc > step) acc = step;
        if (ticks > 0) {
          setRun((current) => {
            if (!current || current.phase !== "battle") return current;
            let next = current;
            for (let i = 0; i < ticks; i++) {
              if (next.phase !== "battle") break;
              next = dispatch(next, { type: "STEP_BATTLE" }).state ?? next;
            }
            return next;
          });
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [screen, run?.phase]);

  useEffect(() => {
    if (!spinning) return;
    const reel = window.setInterval(() => setFlick((value) => value + 1), 80);
    const columns = window.setInterval(() => {
      setStopped((value) => {
        if (value >= 2) {
          window.clearInterval(columns);
          setSpinning(false);
          return 3;
        }
        return value + 1;
      });
    }, 320);
    return () => {
      window.clearInterval(reel);
      window.clearInterval(columns);
    };
  }, [spinning]);

  function remember(defId: string) {
    const current = metaRef.current;
    if (current.discovered.includes(defId)) return;
    const next = { ...current, discovered: [...current.discovered, defId] };
    metaRef.current = next;
    setMeta(next);
    void webPlatform.save(META_KEY, JSON.stringify(next));
  }

  function note(events: GameEvent[]) {
    const bits: string[] = [];
    for (const event of events) {
      let message: string | null = null;
      if (event.type === "unit_gained") {
        remember(event.defId);
        message = t("toast.pick", { name: t(`unit.${event.defId}.name`) });
      } else if (event.type === "unit_absorbed") {
        message =
          event.kind === "merge"
            ? t("toast.absorbed", { name: t(`unit.${event.guestDef}.name`) })
            : t("toast.sworn", { name: t(`unit.${event.guestDef}.name`) });
      } else if (event.type === "triple_scored") message = t("toast.triple");
      else if (event.type === "elite_queued") message = t("toast.likho");
      else if (event.type === "gold_gained") message = t("toast.coin", { n: event.amount });
      else if (event.type === "pin_changed") message = event.pinned ? t("toast.pin") : t("toast.unpin");
      else if (event.type === "spin_bought") message = t("toast.buy");
      else if (event.type === "cell_unlocked") message = t("toast.cell");
      else if (event.type === "reward_taken") message = t("toast.reward", { name: t(`reward.${event.id}.name`) });
      else if (event.type === "hero_skill") message = t("toast.skill");
      else if (event.type === "rejected" && event.reason === "charges") message = t("toast.noreel");
      else if (event.type === "rejected" && event.command === "UNLOCK_CELL" && event.reason === "gold") message = t("toast.nogold");
      if (message && !bits.includes(message)) bits.push(message);
    }
    if (bits.length === 0) return;
    setToast(bits.slice(0, 3).join(" · "));
    window.setTimeout(() => setToast(null), 1600);
  }

  function syncLesson(state: RunState | null, events: GameEvent[]) {
    if (!state) return;
    const step = advanceLesson(clampLesson(metaRef.current.lesson), state, events);
    if (step !== metaRef.current.lesson) updateMeta({ lesson: step });
  }

  function send(command: Command) {
    const result = dispatch(runRef.current, command);
    runRef.current = result.state;
    setRun(result.state);
    note(result.events);
    syncLesson(result.state, result.events);
    if (command.type === "SPIN" && result.events.some((event) => event.type === "spin_started")) {
      setChosen([]);
      if (metaRef.current.reduceMotion) {
        setSpinning(false);
        setStopped(3);
      } else {
        setStopped(0);
        setSpinning(true);
      }
    }
  }

  function playNew() {
    scoredRun.current = "";
    setHeld(null);
    setChosen([]);
    setPaused(false);
    setChancesOpen(false);
    setConfirm(null);
    setPrepView("casket");
    send({ type: "START_RUN", seed: freshSeed() });
    setScreen("play");
  }

  function requestNew() {
    if ((runRef.current && runRef.current.phase !== "summary") || resume) setConfirm("new");
    else playNew();
  }

  function resetProgress() {
    const fresh = { ...DEFAULT_META };
    metaRef.current = fresh;
    setMeta(fresh);
    setRun(null);
    setResume(null);
    runRef.current = null;
    setConfirm(null);
    setSettingsFrom("menu");
    void webPlatform.save(META_KEY, JSON.stringify(fresh));
    void webPlatform.clear(RUN_KEY);
    setScreen("menu");
  }

  function openSettings(from: "menu" | "play") {
    if (from === "play" && runRef.current?.phase === "battle") setPaused(true);
    setSettingsFrom(from);
    setScreen("settings");
  }

  function updateMeta(patch: Partial<Meta>) {
    const next = { ...metaRef.current, ...patch };
    metaRef.current = next;
    setMeta(next);
    void webPlatform.save(META_KEY, JSON.stringify(next));
  }

  return (
    <div className={meta.reduceMotion ? "letterbox reduce-motion" : "letterbox"}>
      <div className="stage">
        {screen === "menu" ? (
          <Menu
            canContinue={Boolean((run && run.phase !== "summary") || (!run && resume))}
            onPlay={requestNew}
            onContinue={() => {
              const current = run ?? resume;
              if (!run && resume) {
                runRef.current = resume;
                setRun(resume);
              }
              syncLesson(current, []);
              setPrepView("casket");
              setScreen("play");
            }}
            onBook={() => setScreen("book")}
            onRecords={() => setScreen("records")}
            onSettings={() => openSettings("menu")}
          />
        ) : null}
        {screen === "book" ? <Book meta={meta} onBack={() => setScreen("menu")} /> : null}
        {screen === "records" ? <Records meta={meta} onBack={() => setScreen("menu")} /> : null}
        {screen === "settings" ? (
          <SettingsScreen
            meta={meta}
            onToggleMotion={() => updateMeta({ reduceMotion: !meta.reduceMotion })}
            onToggleSound={() => {
              const next = !metaRef.current.muted;
              setGusliMuted(next);
              if (!next) primeGusli();
              updateMeta({ muted: next });
            }}
            onReset={() => setConfirm("reset")}
            onBack={() => setScreen(settingsFrom)}
          />
        ) : null}
        {screen === "play" && run ? (
          <Play
            run={run}
            meta={meta}
            toast={toast}
            chosen={chosen}
            held={held}
            chancesOpen={chancesOpen}
            paused={paused}
            speed={speed}
            spinning={spinning}
            stopped={stopped}
            flick={flick}
            prepView={prepView}
            onPrepView={setPrepView}
            onMenu={() => setScreen("menu")}
            onSettings={() => openSettings("play")}
            onSend={send}
            onChoose={setChosen}
            onHold={setHeld}
            onChances={setChancesOpen}
            onPause={setPaused}
            onSpeed={() => setSpeed((value) => (value === 1 ? 2 : 1))}
            onAgain={playNew}
            onSkipLesson={() => updateMeta({ lesson: 5 })}
          />
        ) : null}
        {confirm ? (
          <Dialog
            title={confirm === "new" ? t("confirm.newTitle") : t("confirm.resetTitle")}
            onClose={() => setConfirm(null)}
          >
            <p className="text-lg leading-snug">{confirm === "new" ? t("confirm.newBody") : t("confirm.resetBody")}</p>
            <button type="button" className="btn-primary min-h-12" onClick={confirm === "new" ? playNew : resetProgress}>
              {t("confirm.yes")}
            </button>
            <button type="button" className="btn-ghost min-h-12" onClick={() => setConfirm(null)}>
              {t("confirm.no")}
            </button>
          </Dialog>
        ) : null}
      </div>
    </div>
  );
}

function Menu({
  canContinue,
  onPlay,
  onContinue,
  onBook,
  onRecords,
  onSettings,
}: {
  canContinue: boolean;
  onPlay: () => void;
  onContinue: () => void;
  onBook: () => void;
  onRecords: () => void;
  onSettings: () => void;
}) {
  return (
    <div className="sheet flex h-full flex-col gap-3">
      <div className="menu-art" style={{ backgroundImage: `url(${ART_URL.menu})` }}>
        <h1 className="menu-title">{t("app.title")}</h1>
        <p className="menu-blurb">{t("menu.blurb")}</p>
      </div>
      <button
        type="button"
        data-testid={canContinue ? "continue" : "play"}
        className="btn-primary min-h-14"
        onClick={canContinue ? onContinue : onPlay}
      >
        <Swords aria-hidden="true" />
        {canContinue ? t("menu.continue") : t("menu.start")}
      </button>
      {canContinue ? (
        <button type="button" data-testid="play" className="btn-ghost min-h-12" onClick={onPlay}>
          {t("menu.new")}
        </button>
      ) : null}
      <div className="flex flex-col gap-2">
        <button type="button" className="btn-ghost min-h-12" onClick={onBook}>
          <BookOpen aria-hidden="true" />
          {t("menu.book")}
        </button>
        <button type="button" className="btn-ghost min-h-12" onClick={onRecords}>
          <Trophy aria-hidden="true" />
          {t("menu.records")}
        </button>
        <button type="button" className="btn-ghost min-h-12" onClick={onSettings}>
          <Settings aria-hidden="true" />
          {t("menu.settings")}
        </button>
      </div>
    </div>
  );
}

function Book({ meta, onBack }: { meta: Meta; onBack: () => void }) {
  return (
    <div className="sheet flex h-full flex-col gap-3">
      <h1 className="font-display text-3xl text-cinnabar">{t("book.title")}</h1>
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto">
        {BOOK.map((id) => {
          const known = meta.discovered.includes(id);
          const stats = unitStats(makeUnit(0, id, 1));
          const trait = TRAITS[id];
          const bonds = bondsOf(id)
            .map((bond) => t(`bond.${bond.id}.name`))
            .join(", ");
          return (
            <article key={id} className="ornament p-3">
              {known ? (
                <>
                  <h2 className="text-lg font-bold">{t(`unit.${id}.name`)}</h2>
                  <img className="book-portrait" src={ART_URL[id]} alt="" />
                  <p className="text-lg leading-snug">{t(`unit.${id}.blurb`)}</p>
                  <p className="text-lg text-gzhel">{t("book.stats", { hp: stats.maxHp, atk: stats.atk })}</p>
                  <p className="text-lg">{t("book.role", { name: t(`role.${UNIT_DEFS[id].role}`) })}</p>
                  <p className="text-lg">{t("book.trait", { name: t(`trait.${trait.id}.name`) })}</p>
                  <p className="text-lg leading-snug">{t(`trait.${trait.id}.blurb`)}</p>
                  <p className="text-lg leading-snug">{t("book.bonds", { names: bonds })}</p>
                </>
              ) : (
                <p className="text-lg">{t("book.locked")}</p>
              )}
            </article>
          );
        })}
      </div>
      <button type="button" className="btn-ghost min-h-12" onClick={onBack}>
        {t("book.back")}
      </button>
    </div>
  );
}

function Records({ meta, onBack }: { meta: Meta; onBack: () => void }) {
  return (
    <div className="sheet flex h-full flex-col gap-4">
      <h1 className="font-display text-3xl text-cinnabar">{t("records.title")}</h1>
      {meta.bestWave === 0 && meta.victories === 0 ? <p className="text-lg">{t("records.empty")}</p> : null}
      <p className="text-lg">{t("records.best", { n: meta.bestWave })}</p>
      <p className="text-lg">{t("records.wins", { n: meta.victories })}</p>
      <div className="flex-1" />
      <button type="button" className="btn-ghost min-h-12" onClick={onBack}>
        {t("records.back")}
      </button>
    </div>
  );
}

function SettingsScreen({
  meta,
  onToggleMotion,
  onToggleSound,
  onReset,
  onBack,
}: {
  meta: Meta;
  onToggleMotion: () => void;
  onToggleSound: () => void;
  onReset: () => void;
  onBack: () => void;
}) {
  return (
    <div className="sheet flex h-full flex-col gap-3">
      <h1 className="font-display text-3xl text-cinnabar">{t("menu.settings")}</h1>
      <button type="button" className="btn-ghost min-h-12 justify-between" onClick={onToggleMotion}>
        <span>{t("settings.motion")}</span>
        <span>{meta.reduceMotion ? "✓" : "—"}</span>
      </button>
      <button type="button" className="btn-ghost min-h-12 justify-between" onClick={onToggleSound}>
        <span>{t("settings.sound")}</span>
        <span>{meta.muted ? "—" : "✓"}</span>
      </button>
      <p className="text-lg leading-snug">{meta.muted ? t("settings.soundOff") : t("settings.soundOn")}</p>
      <button type="button" className="btn-primary min-h-12" onClick={onReset}>
        {t("settings.reset")}
      </button>
      <div className="flex-1" />
      <button type="button" className="btn-ghost min-h-12" onClick={onBack}>
        {t("settings.back")}
      </button>
    </div>
  );
}

function Play({
  run,
  meta,
  toast,
  chosen,
  held,
  chancesOpen,
  paused,
  speed,
  spinning,
  stopped,
  flick,
  prepView,
  onPrepView,
  onMenu,
  onSettings,
  onSend,
  onChoose,
  onHold,
  onChances,
  onPause,
  onSpeed,
  onAgain,
  onSkipLesson,
}: {
  run: RunState;
  meta: Meta;
  toast: string | null;
  chosen: number[];
  held: { area: "squad" | "bench"; index: number } | null;
  chancesOpen: boolean;
  paused: boolean;
  speed: 1 | 2;
  spinning: boolean;
  stopped: number;
  flick: number;
  prepView: "casket" | "squad";
  onPrepView: (view: "casket" | "squad") => void;
  onMenu: () => void;
  onSettings: () => void;
  onSend: (command: Command) => void;
  onChoose: (cells: number[]) => void;
  onHold: (slot: { area: "squad" | "bench"; index: number } | null) => void;
  onChances: (open: boolean) => void;
  onPause: (paused: boolean) => void;
  onSpeed: () => void;
  onAgain: () => void;
  onSkipLesson: () => void;
}) {
  const hud = present(run);
  const prep = run.phase === "prep";
  const narratorKey = `narrator.${run.wave}`;
  const showHint = prep && run.picksLeft === 0 && run.grid.every((cell) => cell === null);
  const lesson = clampLesson(meta.lesson);
  const teaching = lesson < 5;
  const captionKey = teaching ? lessonCaption(lesson, run.phase) : "";
  const mark = (step: Lesson) => (teaching && prep && lesson === step ? "lesson-mark" : "");
  const [inspect, setInspect] = useState(false);
  const [swearOpen, setSwearOpen] = useState(false);
  const heldUnit = held ? (held.area === "bench" ? run.bench[held.index] : run.squad[held.index]) : null;
  const benchCount = run.bench.filter((unit) => unit !== null).length;
  const swearTargets = heldUnit ? absorbTargets(run, heldUnit).filter((target) => target.kind === "cross") : [];
  const canSkill = run.phase === "battle" && Boolean(run.battle) && !run.battle?.skillUsed && !run.battle?.finished;

  useEffect(() => {
    if (!held) {
      setInspect(false);
      setSwearOpen(false);
    }
  }, [held]);

  useEffect(() => {
    if (run.phase !== "prep") onChoose([]);
  }, [run.phase, onChoose]);

  function face(index: number): SymbolId | null {
    const symbol = run.grid[index] ?? null;
    if (!spinning || index % 3 < stopped) return symbol;
    return REEL[(flick + index) % REEL.length] ?? "coin";
  }

  function toggleCell(index: number) {
    if (!hud.canPick || spinning) return;
    const symbol = run.grid[index];
    if (!symbol || symbol === "likho" || run.pins[index]) return;
    if (chosen.includes(index)) onChoose(chosen.filter((cell) => cell !== index));
    else if (chosen.length < run.picksLeft) onChoose([...chosen, index]);
  }

  function pinCell(index: number) {
    if (spinning || run.phase !== "prep") return;
    onChoose(chosen.filter((cell) => cell !== index));
    onSend({ type: "TOGGLE_PIN", cell: index });
  }

  function place(area: "squad" | "bench", index: number) {
    if (!prep || spinning) return;
    if (!held) {
      const unit = area === "bench" ? run.bench[index] : run.squad[index];
      if (unit) onHold({ area, index });
      return;
    }
    if (held.area === area && held.index === index) {
      setInspect(true);
      return;
    }
    onSend({ type: "MOVE_UNIT", from: held, to: { area, index } });
    onHold(null);
  }

  const instruction = captionKey ? t(captionKey) : showHint ? t("hint.prep") : t(narratorKey);

  const takeReady = hud.canPick && chosen.length > 0 && !spinning;
  const showCasket = prep && prepView === "casket";
  const showSquad = prep && prepView === "squad";

  return (
    <div className="play-shell">
      <GameHeader onBack={() => (run.phase === "battle" ? onPause(true) : onMenu())} onSettings={onSettings} />
      <PlayerHUD
        title={t(`title.${hud.title}`)}
        wave={`${run.wave}/${hud.maxWaves}`}
        home={`${hud.izbaHp}/${hud.izbaMax}`}
        gold={String(hud.gold)}
        luck={String(hud.luck)}
      />
      <div className="play-fit">
        <InstructionPlate text={instruction} />
        {run.items.length > 0 ? (
          <div className="relic-row">
            {run.items.map((id) => (
              <span key={id} className="chip">
                {t(`reward.${id}.name`)}
              </span>
            ))}
          </div>
        ) : null}
        <section className={`scene-card panel ${showCasket ? "is-casket" : "is-squad"}`}>
          <Field run={run} reduceMotion={meta.reduceMotion}>
            {prep ? (
              <div className="scene-overlay">
                <LanePreview plan={run.plan} />
              </div>
            ) : null}
            {showSquad ? (
              <FieldHits
                run={run}
                held={held}
                cellCost={hud.cellCost}
                onPlace={place}
                onUnlock={(index) => onSend({ type: "UNLOCK_CELL", index })}
              />
            ) : null}
          </Field>
          {showSquad ? <Bench run={run} held={held} marked={mark(2) === "lesson-mark"} onPlace={place} /> : null}
        </section>
        {showCasket ? (
          <Casket
            run={run}
            chosen={chosen}
            spinning={spinning}
            stopped={stopped}
            marked={mark(1) === "lesson-mark"}
            face={face}
            onToggle={toggleCell}
            onPin={pinCell}
          />
        ) : null}
      </div>
      <footer className="action-dock">
        {prep && showCasket ? (
          <>
            {takeReady ? (
              <button
                type="button"
                data-testid="pick"
                className={`btn-primary is-hero ${mark(1)}`}
                onClick={() => {
                  onSend({ type: "PICK_CELLS", cells: chosen });
                  onChoose([]);
                  onPrepView("squad");
                }}
              >
                {t("pick", { k: chosen.length, max: hud.pickLimit })}
              </button>
            ) : (
              <button
                type="button"
                data-testid="spin"
                className={`btn-primary is-hero ${mark(0)}`}
                disabled={!hud.canSpin || spinning}
                onClick={() => onSend({ type: "SPIN" })}
              >
                <SpinMark />
                {t("spin", { n: hud.charges })}
              </button>
            )}
            <div className="action-grid">
              <button type="button" className="btn-ghost" onClick={() => onPrepView("squad")}>
                {t("prep.squad")}
                {benchCount > 0 ? ` ${benchCount}` : ""}
              </button>
              <button
                type="button"
                data-testid="battle"
                className={`btn-fir ${teaching && prep && lesson >= 3 ? "lesson-mark" : ""}`}
                disabled={!hud.canBattle || spinning}
                onClick={() => onSend({ type: "START_BATTLE" })}
              >
                {t("battle")}
              </button>
              <button type="button" className="btn-ghost" onClick={() => onChances(true)}>
                {t("chances")}
              </button>
              <button
                type="button"
                className="btn-ghost"
                disabled={!hud.canBuy || spinning}
                onClick={() => onSend({ type: "BUY_SPIN" })}
              >
                {t("buy", { cost: hud.spinPrice })}
              </button>
            </div>
            {chosen.length === 1 ? (
              <button type="button" className="btn-ghost" disabled={spinning} onClick={() => pinCell(chosen[0] ?? -1)}>
                {t("pin.action")}
              </button>
            ) : null}
            {takeReady ? (
              <button
                type="button"
                data-testid="spin"
                className="btn-ghost"
                disabled={!hud.canSpin || spinning}
                onClick={() => onSend({ type: "SPIN" })}
              >
                {t("spin", { n: hud.charges })}
              </button>
            ) : null}
          </>
        ) : null}
        {showSquad ? (
          <>
            <button
              type="button"
              data-testid="battle"
              className={`btn-primary is-hero ${teaching && lesson >= 3 ? "lesson-mark" : ""}`}
              disabled={!hud.canBattle}
              onClick={() => onSend({ type: "START_BATTLE" })}
            >
              {t("battle")}
            </button>
            <div className="action-grid">
              <button type="button" className="btn-ghost" onClick={() => onPrepView("casket")}>
                {t("prep.casket")}
              </button>
              <button
                type="button"
                className="btn-ghost"
                disabled={!held || swearTargets.length === 0}
                onClick={() => setSwearOpen(true)}
              >
                {t("swear.action")}
              </button>
            </div>
          </>
        ) : null}
        {run.phase === "battle" ? (
          <div className="action-grid is-battle">
            <button type="button" className="btn-ghost" onClick={onSpeed}>
              {t("battle.speed", { n: speed })}
            </button>
            <button
              type="button"
              data-testid="hero-skill"
              className="btn-primary"
              disabled={!canSkill}
              onClick={() => onSend({ type: "USE_HERO_SKILL" })}
            >
              {canSkill ? t("battle.skill") : t("battle.skillUsed")}
            </button>
            <button type="button" className="btn-ghost" onClick={() => onPause(true)}>
              {t("battle.pause")}
            </button>
          </div>
        ) : null}
        <p className="dock-hint">
          {teaching ? (
            <button type="button" data-testid="lesson-skip" className="underline" onClick={onSkipLesson}>
              {t("lesson.skip")}
            </button>
          ) : held ? (
            t("held.hint")
          ) : showCasket ? (
            t("pin.hint")
          ) : (
            ""
          )}
        </p>
      </footer>
      {toast ? <p className="toast">{toast}</p> : null}
      {chancesOpen ? (
        <Dialog title={t("chances.title")} onClose={() => onChances(false)}>
          <ul className="flex flex-col gap-2">
            {symbolChances(run).map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 text-lg">
                <span className="inline-flex items-center gap-2">
                  <SymbolGlyph id={row.id} />
                  {t(`symbol.${row.id}`)}
                </span>
                <span>{row.pct.toFixed(1)}%</span>
              </li>
            ))}
          </ul>
        </Dialog>
      ) : null}
      {swearOpen && held ? (
        <Dialog title={t("swear.action")} onClose={() => setSwearOpen(false)}>
          {swearTargets.map((target) => (
            <button
              key={`${target.slot.area}-${target.slot.index}`}
              type="button"
              className="btn-ghost min-h-12 justify-start text-left"
              onClick={() => {
                onSend({ type: "SWEAR_UNIT", host: target.slot, guest: held });
                onHold(null);
                setSwearOpen(false);
              }}
            >
              {t(`unit.${target.host.defId}.name`)}
            </button>
          ))}
        </Dialog>
      ) : null}
      {run.overflow[0] ? (
        <Dialog title={t("overflow.title")}>
          <p className="text-lg leading-snug">{t("overflow.body", { gold: hud.releaseGold })}</p>
          <p className="text-lg font-bold">{t(`unit.${run.overflow[0].defId}.name`)}</p>
          {run.overflow.length > 1 ? <p className="text-lg">{t("overflow.more", { n: run.overflow.length - 1 })}</p> : null}
          {absorbTargets(run, run.overflow[0]).map((target) => {
            const before = placedStats(run, target.slot, target.host);
            const after = placedStats(run, target.slot, target.next);
            const detail =
              target.kind === "merge"
                ? t("overflow.stars", { from: target.host.stars, to: target.next.stars })
                : t("overflow.cross");
            return (
              <button
                key={`${target.slot.area}-${target.slot.index}`}
                type="button"
                data-testid={`absorb-${target.slot.area}-${target.slot.index}`}
                className="btn-ghost min-h-12 justify-start text-left"
                onClick={() => onSend({ type: "RESOLVE_OVERFLOW", into: target.slot })}
              >
                <span className="flex flex-col items-start">
                  <span>
                    {t(`unit.${target.host.defId}.name`)} · {detail}
                  </span>
                  <span>{t("overflow.stats", { fromHp: before.maxHp, hp: after.maxHp, fromAtk: before.atk, atk: after.atk })}</span>
                </span>
              </button>
            );
          })}
          <button type="button" className="btn-primary min-h-12" onClick={() => onSend({ type: "RESOLVE_OVERFLOW" })}>
            {t("overflow.release")}
          </button>
        </Dialog>
      ) : null}
      {inspect && heldUnit ? (
        <Dialog
          title={heldUnit.defId === "hero_ivan" ? t(`title.${hud.title}`) : t(`unit.${heldUnit.defId}.name`)}
          onClose={() => {
            setInspect(false);
            onHold(null);
          }}
        >
          <UnitCard run={run} unit={heldUnit} />
        </Dialog>
      ) : null}
      {run.phase === "wave_clear" ? (
        <Dialog title={t("clear.title")}>
          <p className="text-lg leading-snug">{t("clear.body", { n: run.waveClearGold })}</p>
          {run.offers.length > 0 ? <p className="text-lg leading-snug">{teaching ? t("lesson.gift") : t("clear.pick")}</p> : null}
          {run.offers.map((id) => (
            <button
              key={id}
              type="button"
              data-testid={`reward-${id}`}
              className={`btn-ghost min-h-12 justify-start text-left ${teaching ? "lesson-mark" : ""}`}
              onClick={() => onSend({ type: "TAKE_REWARD", id })}
            >
              <span className="flex flex-col items-start">
                <span>{t(`reward.${id}.name`)}</span>
                <span>{t(`reward.${id}.blurb`)}</span>
              </span>
            </button>
          ))}
          {run.offers.length === 0 ? (
            <button type="button" data-testid="next-wave" className="btn-primary min-h-12" onClick={() => onSend({ type: "CONTINUE" })}>
              {run.wave >= run.maxWaves ? t("clear.finish") : t("clear.next")}
            </button>
          ) : null}
        </Dialog>
      ) : null}
      {run.phase === "summary" ? (
        <Dialog title={run.victory ? t("summary.win") : t("summary.lose")}>
          <p className="text-lg leading-snug">{run.victory ? t("summary.winBody") : t("summary.loseBody")}</p>
          <button type="button" className="btn-primary min-h-12" onClick={onAgain}>
            {t("summary.again")}
          </button>
          <button type="button" className="btn-ghost min-h-12" onClick={onMenu}>
            {t("summary.menu")}
          </button>
        </Dialog>
      ) : null}
      {paused && run.phase === "battle" ? (
        <Dialog title={t("pause.title")}>
          <button type="button" className="btn-primary min-h-12" onClick={() => onPause(false)}>
            {t("battle.resume")}
          </button>
          <button type="button" className="btn-ghost min-h-12" onClick={onMenu}>
            {t("battle.menu")}
          </button>
        </Dialog>
      ) : null}
    </div>
  );
}

function LanePreview({ plan }: { plan: RunState["plan"] }) {
  return (
    <div className="chip-row">
      {[0, 1, 2].map((lane) => {
        const rows = plan.filter((entry) => entry.lane === lane);
        const elite = rows.some((entry) => entry.elite);
        const counts = new Map<string, number>();
        for (const entry of rows) counts.set(entry.enemyId, (counts.get(entry.enemyId) ?? 0) + 1);
        let foe = "";
        let best = 0;
        for (const [id, count] of counts) {
          if (count > best) {
            best = count;
            foe = id;
          }
        }
        return (
          <span key={lane} className="chip" data-testid={`lane-${lane}`}>
            {rows.length === 0
              ? t("lane.foe", { n: lane + 1, foe: t("lane.empty"), count: 0 })
              : t("lane.foe", { n: lane + 1, foe: t(`enemy.${foe}`), count: rows.length })}
            {elite ? ` · ${t("preview.elite")}` : ""}
          </span>
        );
      })}
    </div>
  );
}

function Field({
  run,
  reduceMotion,
  children,
}: {
  run: RunState;
  reduceMotion: boolean;
  children?: ReactNode;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef(run);
  runRef.current = run;
  const motionRef = useRef(reduceMotion);
  motionRef.current = reduceMotion;

  useEffect(() => {
    let frame = 0;
    const loop = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) drawField(canvas, runRef.current, now, motionRef.current);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="scene-frame">
      <canvas ref={canvasRef} />
      {children}
    </div>
  );
}

function FieldHits({
  run,
  held,
  cellCost,
  onPlace,
  onUnlock,
}: {
  run: RunState;
  held: { area: "squad" | "bench"; index: number } | null;
  cellCost: number;
  onPlace: (area: "squad" | "bench", index: number) => void;
  onUnlock: (index: number) => void;
}) {
  return (
    <div className="field-hits">
      {Array.from({ length: 3 }, (_, row) =>
        Array.from({ length: 3 }, (_, lane) => {
          const squadAt = squadIndex(lane, row);
          const open = isSquadOpen(run.unlocked, squadAt);
          const unit = run.squad[squadAt] ?? null;
          const selected = held?.area === "squad" && held.index === squadAt;
          const afford = run.gold >= cellCost;
          const anchor = squadAnchor(lane, row);
          const tone = !open ? (afford ? "is-afford" : "is-locked") : selected ? "is-selected" : "";
          return (
            <button
              key={squadAt}
              type="button"
              data-testid={`squad-${squadAt}`}
              aria-label={open ? (unit ? t(`unit.${unit.defId}.name`) : t("squad.title")) : t("locked.buy", { cost: cellCost })}
              disabled={!open && !afford}
              onClick={() => (open ? onPlace("squad", squadAt) : onUnlock(squadAt))}
              className={`field-hit ${tone}`}
              style={{ left: anchor.left, top: anchor.top }}
            >
              {!open ? <span>{cellCost}</span> : null}
            </button>
          );
        }),
      )}
    </div>
  );
}

function Bench({
  run,
  held,
  marked,
  onPlace,
}: {
  run: RunState;
  held: { area: "squad" | "bench"; index: number } | null;
  marked: boolean;
  onPlace: (area: "squad" | "bench", index: number) => void;
}) {
  return (
    <div className={`bench-strip ${marked ? "lesson-mark" : ""}`}>
      <span className="bench-label">{t("bench")}</span>
      <div className="bench-slots">
        {run.bench.map((unit, index) => (
          <UnitToken
            key={index}
            unit={unit}
            selected={held?.area === "bench" && held.index === index}
            testId={`bench-${index}`}
            onClick={() => onPlace("bench", index)}
          />
        ))}
      </div>
    </div>
  );
}

function UnitToken({
  unit,
  selected,
  testId,
  onClick,
}: {
  unit: Unit | null;
  selected: boolean;
  testId: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className={`token ${selected ? "is-selected" : ""}`}
      aria-label={unit ? t(`unit.${unit.defId}.name`) : t("bench")}
    >
      {unit ? <UnitMark id={unit.defId} /> : null}
      {unit && (unit.stars > 1 || unit.bonusHp > 0 || unit.bonusAtk > 0 || unit.sworn.length > 0) ? (
        <span>
          {unit.stars > 1 ? unit.stars : ""}
          {unit.bonusHp > 0 || unit.bonusAtk > 0 || unit.sworn.length > 0 ? "+" : ""}
        </span>
      ) : null}
    </button>
  );
}

function placedStats(run: RunState, slot: SlotRef, unit: Unit) {
  const squad = run.squad.slice();
  const bench = run.bench.slice();
  if (slot.area === "squad") squad[slot.index] = unit;
  else bench[slot.index] = unit;
  const next = { ...run, squad, bench };
  return unitStats(unit, pctMods(next, unit));
}

function UnitCard({ run, unit }: { run: RunState; unit: Unit }) {
  const onField = run.squad.some((other) => other?.id === unit.id);
  const stats = unitStats(unit, pctMods(run, unit));
  const trait = TRAITS[unit.defId];
  const bonds = activeBonds(run).filter((bond) => bond.a === unit.defId || bond.b === unit.defId);
  const bondNames = bonds.length > 0 ? bonds.map((bond) => t(`bond.${bond.id}.name`)).join(", ") : t("card.none");
  const swornNames =
    unit.sworn.length > 0 ? unit.sworn.map((id) => t(`unit.${id}.name`)).join(", ") : t("card.none");
  return (
    <div data-testid="unit-card" className="flex flex-col gap-2">
      <p className="inline-flex items-center gap-1 text-lg text-gold">
        {Array.from({ length: unit.stars }, (_, index) => (
          <Star key={index} className="size-5 fill-gold text-ink" aria-hidden="true" />
        ))}
      </p>
      <p className="text-lg">{t(`unit.${unit.defId}.blurb`)}</p>
      <p className="text-lg text-gzhel">{t("card.field", { hp: stats.maxHp, atk: stats.atk })}</p>
      {unit.defId === "hero_ivan" ? <p className="text-lg leading-snug">{t(`title.${present(run).title}.blurb`)}</p> : null}
      <p className="text-lg leading-snug">{t("card.trait", { name: t(`trait.${trait.id}.name`) })}</p>
      <p className="text-lg leading-snug">{t(`trait.${trait.id}.blurb`)}</p>
      <p className="text-lg leading-snug">{t("card.bonds", { names: bondNames })}</p>
      {bonds.map((bond) => (
        <p key={bond.id} className="text-lg leading-snug text-gzhel">
          {t(`bond.${bond.id}.blurb`)}
        </p>
      ))}
      <p className="text-lg leading-snug">{t("card.sworn", { names: swornNames })}</p>
      {onField ? null : <p className="text-lg leading-snug">{t("card.bench")}</p>}
    </div>
  );
}

function Casket({
  run,
  chosen,
  spinning,
  stopped,
  marked,
  face,
  onToggle,
  onPin,
}: {
  run: RunState;
  chosen: number[];
  spinning: boolean;
  stopped: number;
  marked: boolean;
  face: (index: number) => SymbolId | null;
  onToggle: (index: number) => void;
  onPin: (index: number) => void;
}) {
  return (
    <section className={`casket panel ${marked ? "lesson-mark" : ""}`}>
      <div className="casket-head">
        <img className="casket-art" src={ART_URL.casket} alt="" />
        <h2 className="casket-title">{t("casket.title")}</h2>
      </div>
      <div className="reel-row">
        {[0, 1, 2].map((col) => {
          const live = spinning && col >= stopped;
          return (
            <div key={col} className={`reel ${live ? "is-live" : "is-settled"}`}>
              {[0, 1, 2].map((row) => {
                const index = row * 3 + col;
                const symbol = face(index);
                return (
                  <ReelCell
                    key={index}
                    symbol={symbol}
                    pinned={Boolean(run.pins[index])}
                    selected={chosen.includes(index)}
                    likho={run.grid[index] === "likho"}
                    live={live}
                    testId={`cell-${index}`}
                    onPress={() => onToggle(index)}
                    onLong={() => {
                      if (!spinning) onPin(index);
                    }}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ReelCell({
  symbol,
  pinned,
  selected,
  likho,
  live,
  testId,
  onPress,
  onLong,
}: {
  symbol: SymbolId | null;
  pinned: boolean;
  selected: boolean;
  likho: boolean;
  live: boolean;
  testId: string;
  onPress: () => void;
  onLong: () => void;
}) {
  const timer = useRef<number | null>(null);
  const fired = useRef(false);
  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={symbol ? t(`symbol.${symbol}`) : t("casket.title")}
      className={`reel-cell ${selected ? "is-selected" : ""} ${likho ? "is-likho" : ""} ${live ? "is-live" : ""}`}
      onPointerDown={(event) => {
        fired.current = false;
        const originX = event.clientX;
        const originY = event.clientY;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        timer.current = window.setTimeout(() => {
          fired.current = true;
          onLong();
        }, 450);
        event.currentTarget.dataset.originX = String(originX);
        event.currentTarget.dataset.originY = String(originY);
      }}
      onPointerMove={(event) => {
        const originX = Number(event.currentTarget.dataset.originX ?? event.clientX);
        const originY = Number(event.currentTarget.dataset.originY ?? event.clientY);
        if (Math.hypot(event.clientX - originX, event.clientY - originY) > 10 && timer.current) {
          window.clearTimeout(timer.current);
          timer.current = null;
        }
      }}
      onPointerUp={() => {
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = null;
        if (!fired.current) onPress();
      }}
      onPointerCancel={() => {
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = null;
        fired.current = true;
      }}
      onPointerLeave={() => {
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = null;
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = null;
        if (fired.current) return;
        fired.current = true;
        onLong();
      }}
    >
      {symbol ? <SymbolGlyph id={symbol} /> : null}
      {pinned ? <Pin className="absolute top-0.5 right-0.5 size-3.5 text-cinnabar" aria-hidden="true" /> : null}
    </button>
  );
}

function SpinMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M9 4 V20 M15 4 V20" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose?: () => void }) {
  return (
    <div className="dialog-scrim" role="dialog" aria-modal="true">
      <div className="ornament dialog-card">
        <h2 className="font-display text-3xl leading-none text-cinnabar">{title}</h2>
        {children}
        {onClose ? (
          <button type="button" className="btn-ghost min-h-12" onClick={onClose}>
            {t("chances.close")}
          </button>
        ) : null}
      </div>
    </div>
  );
}

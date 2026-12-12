"use client";

import { useMemo, useState } from "react";
import { BREADS, SHAPES, type Config } from "@/lib/data";
import type { Recipe } from "@/lib/engine";
import {
  buildIcs, buildPlan, defaultAt, fmtClock, fmtDay, fmtDur, fmtFull, newRun, MIN,
  type Run,
} from "@/lib/schedule";
import { askNotifications, unlockAudio } from "@/lib/runtime";
import { Btn, Card, H, Impact, Label, Segmented } from "./ui";
import { GestureCard } from "./Gestures";

export default function RecipeView({
  cfg, up, recipe, onLaunch, onPanic,
}: {
  cfg: Config;
  up: (p: Partial<Config>) => void;
  recipe: Recipe;
  onLaunch: (run: Run) => void;
  onPanic: () => void;
}) {
  const [now] = useState(() => Date.now());
  const plan = useMemo(() => buildPlan(recipe, cfg.schedule, now), [recipe, cfg.schedule, now]);
  const [open, setOpen] = useState<string | null>(null);
  const [saved, setSaved] = useState("");
  const defaultName = `${BREADS[cfg.bread].name} · ${SHAPES[cfg.shape].name.toLowerCase()}`;
  const [name, setName] = useState(defaultName);

  const mix = plan.steps.find((s) => s.id === "mix")!;
  const first = plan.steps[0];
  const past = plan.firstMs < now - 60 * MIN;
  const groups = useMemo(() => {
    const m = new Map<string, Recipe["ingredients"]>();
    for (const i of recipe.ingredients) m.set(i.group, [...(m.get(i.group) ?? []), i]);
    return [...m.entries()];
  }, [recipe]);

  const events = useMemo(() => {
    const list = [
      ...plan.steps.map((s) => ({ kind: "step" as const, at: s.startMs, s })),
      ...plan.alerts.map((a) => ({ kind: "alert" as const, at: a.atMs, a })),
    ];
    return list.sort((x, y) => x.at - y.at || (x.kind === "alert" ? -1 : 1));
  }, [plan]);

  const launch = async () => {
    unlockAudio();
    await askNotifications();
    onLaunch(newRun(name || defaultName, plan, recipe, cfg));
  };
  const save = async () => {
    const r = await fetch("/api/recipes", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name || defaultName, config: cfg }),
    });
    setSaved(r.ok ? "Recette sauvegardée ✓" : "Échec de la sauvegarde");
    setTimeout(() => setSaved(""), 2500);
  };
  const exportIcs = () => {
    const blob = new Blob([buildIcs(name || defaultName, plan.steps, plan.alerts)], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "painlab-planning.ics";
    a.click();
  };

  const setMode = (mode: Config["schedule"]["mode"]) => up({ schedule: { mode, at: defaultAt(mode) } });

  let lastDay = "";
  return (
    <div className="space-y-3">
      {/* Rétroplanning */}
      <Card className="bg-gradient-to-br from-chrome-blue-tint to-chrome-surface">
        <H sub="L'appli remonte le temps pour vous">📅 Rétroplanning</H>
        <Segmented
          value={cfg.schedule.mode}
          onChange={setMode}
          options={[
            { v: "eat", label: "Je mange à" },
            { v: "bake", label: "Je cuis à" },
            { v: "start", label: "Je commence à" },
          ]}
        />
        <input
          type="datetime-local"
          value={cfg.schedule.at}
          onChange={(e) => up({ schedule: { ...cfg.schedule, at: e.target.value } })}
          className="mt-3 w-full rounded-xl bg-chrome-surface px-3 py-3 text-base font-semibold ring-1 ring-chrome-line focus:ring-2 focus:ring-chrome-blue"
        />
        <div className="mt-3 rounded-xl bg-chrome-blue-strong p-3 text-white shadow">
          <div className="text-xs uppercase tracking-wide text-chrome-blue-soft">Vous devez commencer</div>
          <div className="text-lg font-bold capitalize">
            {first.id === "mix" ? "le pétrissage" : first.title.toLowerCase()} {fmtFull(first.startMs)}
          </div>
          {first.id !== "mix" && <div className="text-sm text-chrome-blue-soft">Pétrissage : {fmtFull(mix.startMs)}</div>}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-chrome-surface p-2 ring-1 ring-chrome-line">🔥 Enfournement<div className="font-bold capitalize">{fmtFull(plan.bakeMs)}</div></div>
          <div className="rounded-xl bg-chrome-surface p-2 ring-1 ring-chrome-line">🍽 Dégustation<div className="font-bold capitalize">{fmtFull(plan.eatMs)}</div></div>
        </div>
        <div className="mt-2 text-xs text-chrome-muted">Durée totale : {fmtDur(recipe.totalMin)} (refroidissement inclus : {fmtDur(recipe.bake.coolMin)})</div>
        {past && <Impact tone="red">⚠ Ce créneau commence dans le passé. Choisissez une heure plus tardive ou utilisez « Je commence à ».</Impact>}
      </Card>

      {recipe.warnings.length > 0 && (
        <Impact tone="red">{recipe.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}</Impact>
      )}

      {/* Recette */}
      <Card>
        <H sub={`${cfg.qty} × ${cfg.unitWeight} g · ${recipe.totalDough} g de pâte · farine ${recipe.flourTotal} g`}>🧾 La recette</H>
        <div className="mb-2 flex flex-wrap gap-1.5 text-xs">
          <span className="rounded-full bg-chrome-blue-tint px-2 py-1 font-semibold text-chrome-blue">💧 {recipe.hydBase}% {recipe.hydExtra > 0 && `(+${recipe.hydExtra}% ajouts)`}</span>
          <span className="rounded-full bg-sky-950 px-2 py-1 font-semibold text-sky-300">🌡 eau à {recipe.water.temp} °C</span>
          <span className="rounded-full bg-chrome-raised px-2 py-1 font-semibold text-chrome-ink">🧂 sel {recipe.saltPct}%</span>
          {recipe.tags.map((t) => <span key={t} className="rounded-full bg-emerald-950 px-2 py-1 font-semibold text-emerald-300">{t}</span>)}
        </div>
        {groups.map(([g, items]) => (
          <div key={g} className="mb-3">
            <div className="mb-1 text-xs font-bold uppercase tracking-wide text-chrome-blue">{g}</div>
            <ul className="divide-y divide-chrome-line rounded-xl ring-1 ring-chrome-line">
              {items.map((i, k) => (
                <li key={k} className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
                  <span>
                    {i.name}
                    {i.note && <span className="block text-xs text-chrome-muted">{i.note}</span>}
                  </span>
                  <b className="shrink-0 tabular-nums">{i.grams} g</b>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <Impact tone="amber">
          🔥 Cuisson : <b>{recipe.bake.temp} °C pendant {recipe.bake.minutes} min</b> ({cfg.equip === "oven" ? "four" : cfg.equip === "cocotte" ? "cocotte" : "air fryer"})
        </Impact>
      </Card>

      {/* Planning détaillé */}
      <Card>
        <H sub="Touchez une étape pour voir le détail et le geste">🕒 Planning pas à pas</H>
        <ol className="space-y-1.5">
          {events.map((e) => {
            const day = fmtDay(e.at);
            const header = day !== lastDay ? day : null;
            lastDay = day;
            if (e.kind === "alert") {
              return (
                <li key={"a" + e.a.id}>
                  {header && <DayHeader d={header} />}
                  <div className="flex gap-2 rounded-xl bg-red-950 p-2 text-sm ring-1 ring-red-800">
                    <span className="w-12 shrink-0 font-bold tabular-nums text-red-300">{fmtClock(e.at)}</span>
                    <span>🔔 <b>{e.a.title}</b><span className="block text-xs text-red-300/80">{e.a.detail}</span></span>
                  </div>
                </li>
              );
            }
            const s = e.s;
            const isOpen = open === s.id;
            return (
              <li key={s.id}>
                {header && <DayHeader d={header} />}
                <button onClick={() => setOpen(isOpen ? null : s.id)} className="w-full rounded-xl bg-chrome-raised p-2 text-left text-sm ring-1 ring-chrome-line">
                  <div className="flex gap-2">
                    <span className="w-12 shrink-0 font-bold tabular-nums text-chrome-blue">{fmtClock(e.at)}</span>
                    <span className="flex-1">
                      <b>{s.title}</b>
                      {s.durationMin > 0 && <span className="ml-1 text-xs text-chrome-muted">· {fmtDur(s.durationMin)}</span>}
                    </span>
                    {s.gesture && <span>🎬</span>}
                  </div>
                  {isOpen && (
                    <div className="mt-2 space-y-2">
                      <p className="text-chrome-ink">{s.detail}</p>
                      {s.gesture && <GestureCard id={s.gesture} compact />}
                    </div>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </Card>

      <Card>
        <Label>Nom de la fournée</Label>
        <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl bg-chrome-raised px-3 py-2.5 text-base ring-1 ring-chrome-line" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Btn className="col-span-2 py-3.5 text-base" onClick={launch}>▶ Lancer en mode cuisine</Btn>
          <Btn variant="ghost" onClick={save}>💾 Sauvegarder</Btn>
          <Btn variant="ghost" onClick={exportIcs}>📆 Export agenda (.ics)</Btn>
          <Btn variant="danger" className="col-span-2" onClick={onPanic}>🆘 J'ai un imprévu</Btn>
        </div>
        {saved && <div className="mt-2 text-center text-sm font-medium text-emerald-400">{saved}</div>}
        <p className="mt-2 text-xs text-chrome-muted">
          Astuce : l'export .ics crée des alarmes dans l'agenda Android, qui sonnent même écran verrouillé.
        </p>
      </Card>
    </div>
  );
}

function DayHeader({ d }: { d: string }) {
  return <div className="mb-1 mt-3 text-xs font-bold uppercase tracking-wide text-chrome-muted first:mt-0">{d}</div>;
}

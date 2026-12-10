import { rate, type Alert, type Recipe, type Step } from "./engine";
import type { Config } from "./data";

export const MIN = 60000;

// ───────────── Formats ─────────────
export function fmtDur(min: number): string {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, "0")}` : `${h} h`;
}
export function fmtClock(ms: number): string {
  return new Date(ms).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
export function fmtDay(ms: number): string {
  return new Date(ms).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}
export function fmtFull(ms: number): string {
  const d = new Date(ms);
  const day = d.toLocaleDateString("fr-FR", { weekday: "long" });
  return `${day} à ${fmtClock(ms).replace(":", "h")}`;
}
export function fmtCountdown(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}
export function toLocalInput(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function defaultAt(mode: Config["schedule"]["mode"], now = Date.now()): string {
  const d = new Date(now);
  if (mode === "start") {
    d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
    return toLocalInput(d.getTime());
  }
  // lendemain 12h30 (repas) ou 8h00 (cuisson)
  d.setDate(d.getDate() + 1);
  if (mode === "eat") d.setHours(12, 30, 0, 0);
  else d.setHours(8, 0, 0, 0);
  return toLocalInput(d.getTime());
}

// ───────────── Planning ─────────────
export interface PlannedStep extends Step {
  startMs: number;
}
export interface PlannedAlert extends Alert {
  atMs: number;
}
export interface Plan {
  steps: PlannedStep[];
  alerts: PlannedAlert[];
  startMs: number;
  bakeMs: number;
  eatMs: number;
  firstMs: number;
}

export function buildPlan(recipe: Recipe, sched: Config["schedule"], now = Date.now()): Plan {
  const offsets: number[] = [];
  let acc = 0;
  for (const s of recipe.steps) {
    offsets.push(acc);
    acc += s.durationMin;
  }
  const total = acc;
  const scoreIdx = recipe.steps.findIndex((s) => s.id === "score");
  const at = sched.at ? new Date(sched.at).getTime() : now;
  let t0: number;
  if (sched.mode === "start") t0 = at;
  else if (sched.mode === "eat") t0 = at - total * MIN;
  else t0 = at - offsets[scoreIdx] * MIN;
  const steps: PlannedStep[] = recipe.steps.map((s, i) => ({ ...s, startMs: t0 + offsets[i] * MIN }));
  const alerts = toAlerts(recipe.alerts, steps);
  return {
    steps, alerts, startMs: t0,
    bakeMs: t0 + offsets[scoreIdx] * MIN,
    eatMs: t0 + total * MIN,
    firstMs: Math.min(t0, ...alerts.map((a) => a.atMs)),
  };
}

function toAlerts(alerts: Alert[], steps: PlannedStep[]): PlannedAlert[] {
  return alerts
    .map((a) => {
      const st = steps.find((s) => s.id === a.anchor);
      return { ...a, atMs: (st ? st.startMs : 0) - a.leadMin * MIN };
    })
    .sort((a, b) => a.atMs - b.atMs);
}

// ───────────── Session en cours (mode cuisine) ─────────────
export interface Run {
  id: string;
  name: string;
  createdAt: number;
  steps: PlannedStep[];
  alerts: Alert[];
  done: Record<string, number>;
  fired: Record<string, true>;
  bake: { temp: number; minutes: number };
  config: Config;
}

export function newRun(name: string, plan: Plan, recipe: Recipe, config: Config): Run {
  return {
    id: String(Date.now()),
    name,
    createdAt: Date.now(),
    steps: plan.steps,
    alerts: recipe.alerts,
    done: {},
    fired: {},
    bake: { temp: recipe.bake.temp, minutes: recipe.bake.minutes },
    config,
  };
}

export function runAlerts(run: Run): PlannedAlert[] {
  return toAlerts(run.alerts, run.steps);
}
export function currentIdx(run: Run): number {
  const i = run.steps.findIndex((s) => !run.done[s.id]);
  return i === -1 ? run.steps.length : i;
}
export function stepEnd(s: PlannedStep) {
  return s.startMs + s.durationMin * MIN;
}
function retime(steps: PlannedStep[], from: number) {
  for (let j = Math.max(1, from); j < steps.length; j++) steps[j].startMs = stepEnd(steps[j - 1]);
}
export function completeStep(run: Run, idx: number, now = Date.now()): Run {
  const steps = run.steps.map((s) => ({ ...s }));
  const s = steps[idx];
  if (!s) return run;
  // la durée réelle de l'étape devient celle qui s'est écoulée
  if (now >= s.startMs) s.durationMin = Math.max(0, (now - s.startMs) / MIN);
  else s.durationMin = 0;
  if (now < s.startMs) s.startMs = now;
  retime(steps, idx + 1);
  return { ...run, steps, done: { ...run.done, [s.id]: now } };
}
export function startNow(run: Run, now = Date.now()): Run {
  const idx = currentIdx(run);
  const first = run.steps[idx];
  if (!first) return run;
  const delta = now - first.startMs;
  const steps = run.steps.map((s, i) => (i >= idx ? { ...s, startMs: s.startMs + delta } : s));
  return { ...run, steps };
}
export function extendCurrent(run: Run, addMin: number): Run {
  const idx = currentIdx(run);
  const steps = run.steps.map((s) => ({ ...s }));
  if (!steps[idx]) return run;
  steps[idx].durationMin += addMin;
  retime(steps, idx + 1);
  return { ...run, steps };
}
/** Décale tout ce qui reste après l'étape courante (insère une pause dans la chronologie). */
export function delayFromNext(run: Run, addMin: number): Run {
  const idx = currentIdx(run);
  const steps = run.steps.map((s) => ({ ...s }));
  for (let j = idx + 1; j < steps.length; j++) steps[j].startMs += addMin * MIN;
  return { ...run, steps };
}

// ───────────── Export calendrier (.ics) ─────────────
export function buildIcs(name: string, steps: PlannedStep[], alerts: PlannedAlert[]): string {
  const f = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const ev = (uid: string, title: string, detail: string, start: number, durMin: number) =>
    [
      "BEGIN:VEVENT",
      `UID:${uid}@painlab`,
      `DTSTAMP:${f(Date.now())}`,
      `DTSTART:${f(start)}`,
      `DTEND:${f(start + Math.max(5, durMin) * MIN)}`,
      `SUMMARY:${esc("🍞 " + title)}`,
      `DESCRIPTION:${esc(detail)}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(title)}`,
      "TRIGGER:PT0S",
      "END:VALARM",
      "END:VEVENT",
    ].join("\r\n");
  const body = [
    ...steps.filter((s) => s.id !== "eat" || true).map((s) => ev(`${name}-${s.id}`, s.title, s.detail, s.startMs, s.durationMin)),
    ...alerts.map((a) => ev(`${name}-a-${a.id}`, a.title, a.detail, a.atMs, 5)),
  ];
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PainLab//FR", ...body, "END:VCALENDAR"].join("\r\n");
}

// ───────────── Mode « imprévu » ─────────────
export interface UnderRiseResult {
  extraMin: number;
  newTemp: number;
  lines: string[];
}
export function underRise(opts: {
  risenPct: number; // 0..100 du gonflement attendu
  plannedTemp: number;
  newTemp: number;
  stageMin: number; // durée prévue de l'étape à la température prévue
  stageName: string;
}): UnderRiseResult {
  const remaining = (1 - opts.risenPct / 100) * opts.stageMin;
  const factor = rate(opts.plannedTemp) / rate(opts.newTemp);
  const extra = Math.max(5, Math.round((remaining * factor) / 5) * 5);
  const lines: string[] = [];
  lines.push(`Il reste environ ${extra} min de ${opts.stageName.toLowerCase()} à ${opts.newTemp} °C.`);
  if (opts.newTemp > opts.plannedTemp) lines.push("Placez la pâte dans un endroit plus chaud : four éteint + lumière, ou près d'un radiateur (jamais plus de 30 °C).");
  if (opts.risenPct < 30) lines.push("Pâte très en retard : vérifiez la fraîcheur de la levure/du levain et l'eau utilisée (trop froide ?). Patience, un levain peut demander 2 h de plus.");
  lines.push("Critère de fin : la pâte a gonflé de moitié (levure) et l'empreinte du doigt remonte lentement.");
  lines.push("Décalez l'allumage du four en conséquence (le planning est mis à jour si vous appliquez).");
  return { extraMin: extra, newTemp: opts.newTemp, lines };
}

export function leaveNow(opts: { phase: string; risenPct: number; returnMs: number; now: number }): string[] {
  const away = Math.round((opts.returnMs - opts.now) / MIN);
  const h = Math.round((away / 60) * 10) / 10;
  const lines: string[] = [];
  if (away <= 20) return ["Absence courte : filmez simplement la pâte et couvrez-la d'un linge, elle peut attendre."];
  if (opts.phase === "bulk" || opts.phase === "prep") {
    lines.push("1. Faites un rabat (dégazage léger) pour homogénéiser la pâte.");
    lines.push("2. Déposez-la dans un récipient fermé, légèrement huilé, au réfrigérateur (4 °C).");
    lines.push(`3. À votre retour (dans ~${h} h), sortez-la, laissez-la 45 min à température ambiante avant de reprendre.`);
    lines.push("4. Reprenez au pointage restant (≈ le quart du temps prévu), puis façonnez normalement.");
  } else if (opts.phase === "proof") {
    if (opts.risenPct >= 90) {
      lines.push("⚠ L'apprêt est presque terminé : cuisez maintenant si possible. Sinon, 1 h de frigo maximum (pâton filmé).");
    } else {
      lines.push("1. Filmez ou mettez en sac chaque pâton façonné (banneton / plaque) sans les écraser.");
      lines.push("2. Placez-les tout de suite au réfrigérateur : l'apprêt continue très lentement (jusqu'à 12-18 h).");
      lines.push("3. À votre retour : sortez et laissez 30 à 60 min à température ambiante.");
      lines.push("4. Allumez le four pendant ce temps, grignez à froid (plus facile !) et enfournez.");
    }
  } else {
    lines.push("Le pain est en cuisson ou en refroidissement : éteignez le four et laissez-le sur grille dans le four entrouvert, il se conservera.");
  }
  lines.push("Astuce : une pâte à pousse lente au froid donne souvent un pain plus parfumé.");
  return lines;
}

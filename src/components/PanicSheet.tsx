"use client";

import { useState } from "react";
import { currentIdx, extendCurrent, fmtDur, leaveNow, toLocalInput, underRise, MIN, type Run } from "@/lib/schedule";
import { rate } from "@/lib/engine";
import { Btn, Impact, Label, Segmented, Slider } from "./ui";

export default function PanicSheet({
  run, setRun, onClose,
}: {
  run: Run | null;
  setRun: (f: (r: Run | null) => Run | null) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"menu" | "rise" | "leave">("menu");
  const [pct, setPct] = useState(40);
  const [newTemp, setNewTemp] = useState(27);
  const [returnAt, setReturnAt] = useState(() => toLocalInput(Date.now() + 3 * 3600 * 1000));
  const [applied, setApplied] = useState("");
  const [now] = useState(() => Date.now());

  const idx = run ? currentIdx(run) : 0;
  const cur = run?.steps[idx];
  const phase = cur?.phase ?? "proof";
  const plannedTemp = run ? (run.config.env === "etuve" ? 27 : run.config.env === "fridge" ? run.config.tAmbient : run.config.tAmbient) : 21;
  const stageMin = cur && cur.durationMin > 0 ? cur.durationMin : 60;
  const stageName = cur?.title ?? "L'apprêt";

  const rise = underRise({ risenPct: pct, plannedTemp, newTemp, stageMin, stageName });
  const lines = leaveNow({ phase, risenPct: pct, returnMs: new Date(returnAt).getTime(), now });
  const away = Math.round((new Date(returnAt).getTime() - now) / MIN);

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div className="pl-sheet max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-chrome-surface p-4 pb-8" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-chrome-line" />
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">🆘 J'ai un imprévu</h2>
          <button className="text-2xl text-chrome-muted" onClick={onClose}>✕</button>
        </div>
        {!run && <Impact tone="blue">Aucune fournée en cours : les conseils ci-dessous sont génériques. Lancez une fournée pour que le planning se mette à jour.</Impact>}

        {mode === "menu" && (
          <div className="mt-4 space-y-3">
            <button onClick={() => setMode("rise")} className="w-full rounded-2xl bg-chrome-blue-tint p-4 text-left ring-1 ring-chrome-line active:scale-[.98]">
              <div className="font-bold text-chrome-blue">🫧 Ma pâte n'a pas assez gonflé</div>
              <div className="text-sm text-chrome-muted">Je recalcule le temps d'apprêt restant.</div>
            </button>
            <button onClick={() => setMode("leave")} className="w-full rounded-2xl bg-sky-950 p-4 text-left ring-1 ring-sky-800 active:scale-[.98]">
              <div className="font-bold text-sky-200">🚪 Je dois partir, je ne peux pas cuire maintenant</div>
              <div className="text-sm text-chrome-muted">Comment bloquer la pâte au frigo en urgence.</div>
            </button>
          </div>
        )}

        {mode === "rise" && (
          <div>
            <button className="mt-2 text-sm text-chrome-blue underline" onClick={() => setMode("menu")}>← Retour</button>
            <Slider label="Gonflement actuel (par rapport à ce qui est attendu)" value={pct} min={0} max={95} step={5} unit=" %" onChange={setPct} />
            <Label>Nouvel emplacement</Label>
            <Segmented value={newTemp} onChange={setNewTemp} options={[{ v: plannedTemp, label: `Inchangé (${plannedTemp} °C)` }, { v: 27, label: "♨ Étuve 27 °C" }, { v: 30, label: "🔥 Chaud 30 °C" }]} />
            <Impact tone="amber">
              <div className="text-lg font-bold">+ {fmtDur(rise.extraMin)} d'apprêt</div>
              <div className="text-xs">Activité ×{(rate(newTemp) / rate(plannedTemp)).toFixed(2)} vs. température prévue</div>
              <ul className="mt-2 list-disc space-y-1 pl-4">{rise.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </Impact>
            {run && (
              <Btn className="mt-3 w-full" onClick={() => {
                setRun((r) => (r ? extendCurrent(r, rise.extraMin) : r));
                setApplied(`Planning mis à jour : +${rise.extraMin} min sur l'étape en cours, tout le reste est décalé.`);
              }}>
                ✔ Appliquer au planning
              </Btn>
            )}
            {applied && <div className="mt-2 text-sm font-medium text-emerald-400">{applied}</div>}
          </div>
        )}

        {mode === "leave" && (
          <div>
            <button className="mt-2 text-sm text-chrome-blue underline" onClick={() => setMode("menu")}>← Retour</button>
            <Label>Je serai de retour le</Label>
            <input type="datetime-local" value={returnAt} onChange={(e) => setReturnAt(e.target.value)} className="w-full rounded-xl bg-chrome-raised px-3 py-3 text-base font-semibold ring-1 ring-chrome-line" />
            {phase === "proof" && <Slider label="Avancement de l'apprêt" value={pct} min={0} max={100} step={10} unit=" %" onChange={setPct} />}
            <div className="mt-1 text-xs text-chrome-muted">Absence : {away > 0 ? fmtDur(away) : "—"} · étape actuelle : {stageName}</div>
            <Impact tone="blue">
              <ul className="space-y-1.5">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </Impact>
            {run && away > 20 && (
              <Btn className="mt-3 w-full" onClick={() => {
                setRun((r) => (r ? extendCurrent(r, Math.max(0, away - 5)) : r));
                setApplied("Planning décalé : les étapes suivantes reprennent à votre retour.");
              }}>
                ⏸ Décaler le planning à mon retour
              </Btn>
            )}
            {applied && <div className="mt-2 text-sm font-medium text-emerald-400">{applied}</div>}
          </div>
        )}
      </div>
    </div>
  );
}

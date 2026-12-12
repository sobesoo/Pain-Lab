"use client";

import { useMemo, useState } from "react";
import {
  ADDINS, AGENTS, BREADS, FLOURS, SHAPES, PREFERMENTS,
  isLevain, isPre, isYeast, defaultConfig,
  type AddinId, type AgentId, type BreadId, type Config, type FlourId, type ShapeId,
} from "@/lib/data";
import { computeRecipe, normalizeFlours, recommendedHydration, extraHydration, rate } from "@/lib/engine";
import { defaultAt, fmtDur } from "@/lib/schedule";
import { Btn, Card, Chip, H, Impact, Label, NumField, Segmented, Slider } from "./ui";
import RecipeView from "./RecipeView";
import type { Run } from "@/lib/schedule";

const STEPS = [
  { k: "A", t: "Projet" },
  { k: "B", t: "Farines" },
  { k: "C", t: "Fermentation" },
  { k: "D", t: "Eau" },
  { k: "E", t: "Levées" },
  { k: "F", t: "Cuisson" },
  { k: "✓", t: "Recette" },
];

export default function Configurator({
  cfg, setCfg, onLaunch, onPanic,
}: {
  cfg: Config;
  setCfg: (f: (c: Config) => Config) => void;
  onLaunch: (run: Run) => void;
  onPanic: () => void;
}) {
  const [step, setStep] = useState(0);
  const recipe = useMemo(() => computeRecipe(cfg), [cfg]);
  const up = (p: Partial<Config>) => setCfg((c) => ({ ...c, ...p }));

  return (
    <div className="space-y-3">
      {/* Navigation d'étapes */}
      <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {STEPS.map((s, i) => (
          <button
            key={s.k}
            onClick={() => setStep(i)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              i === step ? "bg-chrome-blue-strong text-white shadow" : i < step ? "bg-chrome-blue-tint text-chrome-blue" : "bg-chrome-surface text-chrome-muted ring-1 ring-chrome-line"
            }`}
          >
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${i === step ? "bg-white/25" : "bg-white/10"}`}>{s.k}</span>
            {s.t}
          </button>
        ))}
      </div>

      {/* Résumé en temps réel */}
      <div className="rounded-xl bg-chrome-surface px-3 py-2 text-xs text-chrome-ink">
        <div className="flex flex-wrap gap-x-3 gap-y-0.5">
          <span>🍞 {cfg.qty} × {cfg.unitWeight} g</span>
          <span>💧 {recipe.hydBase}%{recipe.hydExtra > 0 ? ` (+${recipe.hydExtra}%)` : ""}</span>
          <span>🌡 eau {recipe.water.temp} °C</span>
          <span>🔥 {recipe.bake.temp} °C · {recipe.bake.minutes} min</span>
          <span>⏱ {fmtDur(recipe.totalMin)}</span>
        </div>
      </div>

      {step === 0 && <StepA cfg={cfg} up={up} setCfg={setCfg} recipe={recipe} />}
      {step === 1 && <StepB cfg={cfg} up={up} />}
      {step === 2 && <StepC cfg={cfg} up={up} recipe={recipe} />}
      {step === 3 && <StepD cfg={cfg} up={up} recipe={recipe} />}
      {step === 4 && <StepE cfg={cfg} up={up} recipe={recipe} />}
      {step === 5 && <StepF cfg={cfg} up={up} recipe={recipe} />}
      {step === 6 && <RecipeView cfg={cfg} up={up} recipe={recipe} onLaunch={onLaunch} onPanic={onPanic} />}

      {step < 6 && (
        <div className="flex gap-2 pt-1">
          {step > 0 && <Btn variant="ghost" className="flex-1" onClick={() => setStep(step - 1)}>← Retour</Btn>}
          <Btn className="flex-[2]" onClick={() => setStep(step + 1)}>{step === 5 ? "Voir ma recette ✓" : `Suivant : ${STEPS[step + 1].t} →`}</Btn>
        </div>
      )}
      {recipe.warnings.length > 0 && step < 6 && (
        <Impact tone="red">
          {recipe.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}
        </Impact>
      )}
    </div>
  );
}

type P = { cfg: Config; up: (p: Partial<Config>) => void; recipe: ReturnType<typeof computeRecipe> };

// ───────────── Étape A ─────────────
function StepA({ cfg, up, setCfg, recipe }: P & { setCfg: (f: (c: Config) => Config) => void }) {
  const pickBread = (id: BreadId) => {
    const b = BREADS[id];
    const blend = b.blend;
    setCfg((c) => {
      const next: Config = {
        ...c, bread: id, hydrationOverride: null,
        flours: [
          { id: blend[0][0], pct: 0 },
          { id: blend[1]?.[0] ?? c.flours[1].id, pct: blend[1]?.[1] ?? 0 },
          { id: blend[2]?.[0] ?? c.flours[2].id, pct: blend[2]?.[1] ?? 0 },
        ],
      };
      if (id === "mie") return { ...next, shape: "moule", qty: 1, unitWeight: 800 };
      return next;
    });
  };
  const pickShape = (id: ShapeId) => up({ shape: id, qty: SHAPES[id].defQty, unitWeight: SHAPES[id].defW });
  const toggleAddin = (id: AddinId) => {
    const has = cfg.addins.find((a) => a.id === id);
    up({ addins: has ? cfg.addins.filter((a) => a.id !== id) : [...cfg.addins, { id, pct: ADDINS[id].defPct }] });
  };
  return (
    <Card>
      <H sub="Type de pain, ajouts, forme et poids">A · Définition du projet</H>
      <Segmented
        value={cfg.family}
        onChange={(v) => up({ family: v })}
        options={[{ v: "simple", label: "Pain simple" }, { v: "compose", label: "Pain composé" }]}
      />
      <Label>Type de pain</Label>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(BREADS) as BreadId[]).map((id) => (
          <Chip key={id} active={cfg.bread === id} onClick={() => pickBread(id)}>
            <div className="font-bold">{BREADS[id].name}</div>
            <div className={`text-xs font-normal ${cfg.bread === id ? "text-chrome-blue-soft" : "text-chrome-muted"}`}>{BREADS[id].desc}</div>
          </Chip>
        ))}
      </div>

      {cfg.family === "compose" && (
        <>
          <Label>Ingrédients secondaires</Label>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(ADDINS) as AddinId[]).map((id) => (
              <Chip key={id} active={!!cfg.addins.find((a) => a.id === id)} onClick={() => toggleAddin(id)}>
                {ADDINS[id].emoji} {ADDINS[id].name}
              </Chip>
            ))}
          </div>
          {cfg.addins.map((a) => (
            <Slider
              key={a.id}
              label={`${ADDINS[a.id].emoji} ${ADDINS[a.id].name}`}
              value={a.pct}
              min={ADDINS[a.id].defPct < 5 ? 0.5 : 5}
              max={ADDINS[a.id].defPct < 5 ? 4 : 40}
              step={ADDINS[a.id].defPct < 5 ? 0.5 : 1}
              unit=" % farine"
              onChange={(v) => up({ addins: cfg.addins.map((x) => (x.id === a.id ? { ...x, pct: v } : x)) })}
              hint={ADDINS[a.id].absorb > 0 ? `Absorbe ${Math.round(ADDINS[a.id].absorb * 100)} % de son poids en eau` : undefined}
            />
          ))}
          {cfg.addins.length > 0 && (
            <Impact tone="blue">
              💧 Hydratation ajustée automatiquement : <b>+{extraHydration(cfg)} %</b> d'eau de trempage pour les ajouts qui absorbent.
            </Impact>
          )}
        </>
      )}

      <Label>Forme</Label>
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(SHAPES) as ShapeId[]).map((id) => (
          <Chip key={id} active={cfg.shape === id} onClick={() => pickShape(id)} className="text-center">
            <div className="text-xl">{SHAPES[id].emoji}</div>
            <div className="text-xs">{SHAPES[id].name}</div>
          </Chip>
        ))}
      </div>

      <Slider label="Quantité" value={cfg.qty} min={1} max={12} unit=" pièce(s)" onChange={(v) => up({ qty: v })} />
      <Slider label="Poids unitaire (pâton cru)" value={cfg.unitWeight} min={40} max={1500} step={10} unit=" g" onChange={(v) => up({ unitWeight: v })} />
      <div className="mt-1 text-xs text-chrome-muted">Total pâte : {cfg.qty * cfg.unitWeight} g</div>

      <Impact>
        🔥 <b>Impact automatique</b> — ratio surface/volume ≈ {recipe.bake.sv.toFixed(2)} cm⁻¹ ({recipe.bake.sv > 0.8 ? "élevé" : recipe.bake.sv > 0.5 ? "moyen" : "faible"}) :
        cuisson <b>{recipe.bake.minutes} min</b> à <b>{recipe.bake.temp} °C</b>.
      </Impact>
    </Card>
  );
}

// ───────────── Étape B ─────────────
function StepB({ cfg, up }: Omit<P, "recipe">) {
  const rec = recommendedHydration(cfg);
  const slots = [0, 1, 2];
  const pct0 = normalizeFlours(cfg.flours).find((f) => f.id === cfg.flours[0].id)?.pct ?? 0;
  const p1 = cfg.flours[1].pct;
  const p2 = Math.min(cfg.flours[2].pct, 100 - p1);
  const p0 = 100 - p1 - p2;
  void pct0;
  const setSlot = (i: number, patch: Partial<{ id: FlourId; pct: number }>) =>
    up({ flours: cfg.flours.map((f, j) => (i === j ? { ...f, ...patch } : f)), hydrationOverride: cfg.hydrationOverride });
  const pcts = [p0, p1, p2];
  const expert = cfg.hydrationOverride !== null;
  return (
    <Card>
      <H sub="Jusqu'à 3 farines, mélangées en pourcentage">B · Les farines</H>
      {slots.map((i) => (
        <div key={i} className="mb-2 rounded-xl bg-chrome-raised p-3 ring-1 ring-chrome-line">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-chrome-blue-strong text-xs font-bold text-white">{i + 1}</span>
            <select
              value={cfg.flours[i].id}
              onChange={(e) => setSlot(i, { id: e.target.value as FlourId })}
              className="flex-1 rounded-lg bg-chrome-surface px-2 py-2 text-sm font-medium ring-1 ring-chrome-line"
            >
              {(Object.keys(FLOURS) as FlourId[]).map((id) => (
                <option key={id} value={id}>{FLOURS[id].name}</option>
              ))}
            </select>
            <span className="w-14 text-right text-lg font-bold text-chrome-blue">{pcts[i]}%</span>
          </div>
          {i > 0 && (
            <input
              type="range" min={0} max={i === 1 ? 100 - p2 : 100 - p1} step={5}
              value={cfg.flours[i].pct}
              onChange={(e) => setSlot(i, { pct: Number(e.target.value) })}
              className="mt-2 h-2 w-full accent-chrome-blue-strong"
            />
          )}
          {i === 0 && <div className="mt-1 text-xs text-chrome-muted">Farine principale : complète automatiquement à 100 %.</div>}
        </div>
      ))}
      <div className="mt-1 flex h-3 overflow-hidden rounded-full">
        {pcts.map((p, i) => (
          <div key={i} style={{ width: `${p}%`, background: ["#1a73e8", "#8ab4f8", "#aecbfa"][i] }} />
        ))}
      </div>

      <Impact>
        💧 Hydratation recommandée : <b>{rec} %</b> <span className="text-xs">(mélange {Math.round(rec - BREADS[cfg.bread].hydOffset)} % {BREADS[cfg.bread].hydOffset !== 0 ? `${BREADS[cfg.bread].hydOffset > 0 ? "+" : ""}${BREADS[cfg.bread].hydOffset} % selon le pain` : ""})</span>
      </Impact>

      <label className="mt-3 flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={expert} onChange={(e) => up({ hydrationOverride: e.target.checked ? rec : null })} className="h-4 w-4 accent-chrome-blue-strong" />
        Mode expert : forcer l'hydratation
      </label>
      {expert && (
        <Slider label="Hydratation" value={cfg.hydrationOverride ?? rec} min={50} max={100} step={1} unit=" %" onChange={(v) => up({ hydrationOverride: v })}
          hint={`Écart avec la recommandation : ${Math.round(((cfg.hydrationOverride ?? rec) - rec) * 10) / 10} points`} />
      )}
    </Card>
  );
}

// ───────────── Étape C ─────────────
function StepC({ cfg, up, recipe }: P) {
  const groups = ["Levure boulangère", "Levain naturel", "Pré-fermentation"] as const;
  const pf = PREFERMENTS[cfg.agent];
  return (
    <Card>
      <H sub="Le moteur de pousse de votre pain">C · L'agent de fermentation</H>
      {groups.map((g) => (
        <div key={g}>
          <Label>{g}</Label>
          <div className="grid grid-cols-1 gap-2">
            {(Object.keys(AGENTS) as AgentId[]).filter((id) => AGENTS[id].group === g).map((id) => (
              <Chip key={id} active={cfg.agent === id} onClick={() => up({
                agent: id,
                pfHours: PREFERMENTS[id]?.hours ?? cfg.pfHours,
                fermHours: isLevain(id) && cfg.fermHours < 6 ? 8 : isLevain(cfg.agent) && !isLevain(id) && cfg.fermHours > 6 ? 4 : cfg.fermHours,
              })}>
                <div className="font-bold">{AGENTS[id].name}</div>
                <div className={`text-xs font-normal ${cfg.agent === id ? "text-chrome-blue-soft" : "text-chrome-muted"}`}>{AGENTS[id].desc}</div>
              </Chip>
            ))}
          </div>
        </div>
      ))}
      {pf && (
        <Slider label={`Durée de la ${pf.name}`} value={cfg.pfHours} min={6} max={20} unit=" h" onChange={(v) => up({ pfHours: v })} hint="La dose de levure du pré-ferment s'adapte à la durée et à la température." />
      )}
      <Impact tone="green">
        ⚖ <b>Dosage calculé</b> : {recipe.doseText}
        {isYeast(cfg.agent) && recipe.yeastEq && (
          <div className="mt-1 text-xs">Équivalences : {recipe.yeastEq.fresh} g fraîche = {recipe.yeastEq.active} g sèche active = {recipe.yeastEq.instant} g instantanée</div>
        )}
        {(isLevain(cfg.agent) || isPre(cfg.agent)) && (
          <div className="mt-1">
            ⏰ Étape préalable ajoutée : <b>{recipe.steps[0].title}</b> — {fmtDur(recipe.steps[0].durationMin)} avant le pétrissage.
          </div>
        )}
      </Impact>
    </Card>
  );
}

// ───────────── Étape D ─────────────
function StepD({ cfg, up, recipe }: P) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const detect = () => {
    if (!navigator.geolocation) return setMsg("Géolocalisation indisponible.");
    setBusy(true);
    setMsg("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${pos.coords.latitude}&longitude=${pos.coords.longitude}&current=temperature_2m`);
          const j = await r.json();
          const out = j.current.temperature_2m as number;
          const est = Math.round(Math.min(26, Math.max(16, 20 + (out - 15) * 0.3)));
          up({ tAmbient: est, tFlour: est });
          setMsg(`Dehors : ${Math.round(out)} °C → cuisine estimée à ${est} °C.`);
        } catch {
          setMsg("Météo injoignable : saisissez la température à la main.");
        }
        setBusy(false);
      },
      () => {
        setBusy(false);
        setMsg("Localisation refusée : saisissez la température à la main.");
      },
      { timeout: 8000 },
    );
  };
  return (
    <Card>
      <H sub="Règle de la température de base">D · L'eau et la température</H>
      <div className="grid grid-cols-2 gap-3">
        <NumField label="Cuisine" value={cfg.tAmbient} suffix="°C" min={5} max={40} onChange={(v) => up({ tAmbient: v })} />
        <NumField label="Farine (optionnel)" value={cfg.tFlour ?? cfg.tAmbient} suffix="°C" min={0} max={40} onChange={(v) => up({ tFlour: v })} />
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Btn variant="ghost" onClick={detect} disabled={busy}>{busy ? "Recherche…" : "📍 Détecter via la météo"}</Btn>
        {cfg.tFlour !== null && <button className="text-xs text-chrome-muted underline" onClick={() => up({ tFlour: null })}>farine = cuisine</button>}
      </div>
      {msg && <div className="mt-1 text-xs text-chrome-muted">{msg}</div>}

      <Label>Type d'eau</Label>
      <Segmented
        value={cfg.waterMode}
        onChange={(v) => up({ waterMode: v })}
        options={[{ v: "cold", label: "❄ Froide" }, { v: "warm", label: "🌤 Tiède" }, { v: "hot", label: "🔥 Chaude" }]}
      />
      <div className="mt-1 text-xs text-chrome-muted">
        {cfg.waterMode === "cold" && "Pour ralentir la pousse ou un pétrissage mécanique long (pâte visée à 21 °C)."}
        {cfg.waterMode === "warm" && "Standard (pâte visée à 24 °C)."}
        {cfg.waterMode === "hot" && "Pour démarrer vite en hiver (pâte visée à 27 °C)."}
      </div>

      <Label>Pétrissage</Label>
      <Segmented value={cfg.mixer} onChange={(v) => up({ mixer: v })} options={[{ v: "hand", label: "✋ À la main" }, { v: "robot", label: "⚙ Robot" }]} />

      <div className="mt-4 rounded-2xl bg-gradient-to-br from-chrome-blue-strong to-[#0b57d0] p-4 text-center text-white shadow">
        <div className="text-xs uppercase tracking-wider text-chrome-blue-soft">Eau de coulage idéale</div>
        <div className="text-5xl font-black">{recipe.water.temp}°C</div>
        <div className="mt-1 text-xs text-chrome-blue-soft">« Utilisez une eau à {recipe.water.temp} °C »</div>
      </div>
      <div className="mt-2 text-xs text-chrome-muted">Calcul : {recipe.water.formula}</div>
      {recipe.water.note && <Impact tone="red">{recipe.water.note}</Impact>}
    </Card>
  );
}

// ───────────── Étape E ─────────────
function StepE({ cfg, up, recipe }: P) {
  const f = recipe.fermentation;
  const setEnv = (env: Config["env"]) => {
    const patch: Partial<Config> = { env };
    if (env === "fridge") {
      patch.schedule = { mode: "bake", at: defaultAt("bake") };
      patch.waterMode = "cold";
    } else if (cfg.env === "fridge") {
      patch.schedule = { mode: "eat", at: defaultAt("eat") };
      patch.waterMode = "warm";
    }
    up(patch);
  };
  const tFerm = f.envTemp;
  return (
    <Card>
      <H sub="Votre emploi du temps, nos dosages">E · Scénario de fermentation</H>
      <Label>Nombre de levées</Label>
      <Segmented
        value={cfg.rises}
        onChange={(v) => up({ rises: v })}
        options={[{ v: 1 as const, label: "1 levée (rapide)" }, { v: 2 as const, label: "2 levées (classique)" }]}
      />
      <div className="mt-1 text-xs text-chrome-muted">
        {cfg.rises === 1 ? "Pousse directe après façonnage." : "Pointage en masse + apprêt après façonnage."}
      </div>

      <Label>Environnement de pousse</Label>
      <div className="grid gap-2">
        <Chip active={cfg.env === "ambient"} onClick={() => setEnv("ambient")}>🏠 Température ambiante ({cfg.tAmbient} °C)</Chip>
        <Chip active={cfg.env === "etuve"} onClick={() => setEnv("etuve")}>♨ Étuve / four éteint + lumière (26-28 °C)</Chip>
        <Chip active={cfg.env === "fridge"} onClick={() => setEnv("fridge")}>❄ Pousse lente au réfrigérateur (4 °C)</Chip>
      </div>

      {cfg.env !== "fridge" ? (
        <Slider
          label="Durée de pousse totale souhaitée" value={cfg.fermHours} min={1.5} max={16} step={0.5} unit=" h"
          onChange={(v) => up({ fermHours: v })}
          hint={`Activité de fermentation à ${tFerm} °C : ×${rate(tFerm).toFixed(2)} par rapport à 24 °C`}
        />
      ) : (
        <>
          <Slider label="Durée au frigo" value={cfg.fridgeHours} min={10} max={20} step={1} unit=" h" onChange={(v) => up({ fridgeHours: v })} hint="Visez 12 à 18 h à 4 °C." />
          <Impact tone="blue">
            📅 Indiquez votre heure de cuisson (ex. « demain 8h00 ») dans l'onglet <b>Recette ✓</b> : tout le planning est calé en marche arrière.
          </Impact>
        </>
      )}

      <Impact tone="green">
        ⚖ <b>{recipe.doseText}</b>
        <div className="mt-1 text-xs">
          {cfg.env === "fridge"
            ? `Dose réduite pour ${fmtDur(f.fridgeMin)} à 4 °C${cfg.rises === 2 ? `, pointage ${fmtDur(f.bulkMin)}` : ""}, remise à température ${fmtDur(f.temperMin)}.`
            : `${cfg.rises === 2 ? `Pointage ${fmtDur(f.bulkMin)} + apprêt ${fmtDur(f.proofMin)}` : `Pousse ${fmtDur(f.proofMin)}`}.`}
        </div>
      </Impact>
    </Card>
  );
}

// ───────────── Étape F ─────────────
function StepF({ cfg, up, recipe }: P) {
  const b = recipe.bake;
  return (
    <Card>
      <H sub="Selon l'équipement dont vous disposez">F · Mode de cuisson</H>
      <Segmented
        value={cfg.equip}
        onChange={(v) => up({ equip: v })}
        options={[{ v: "oven", label: "🔥 Four" }, { v: "cocotte", label: "🍲 Cocotte" }, { v: "airfryer", label: "💨 Air fryer" }]}
      />

      {cfg.equip === "oven" && (
        <>
          <Label>Chaleur</Label>
          <Segmented value={cfg.heat} onChange={(v) => up({ heat: v })} options={[{ v: "static", label: "Statique" }, { v: "fan", label: "Tournante (−20 °C)" }]} />
          <Label>Support de cuisson</Label>
          <Segmented value={cfg.surface} onChange={(v) => up({ surface: v })} options={[{ v: "plate", label: "Plaque" }, { v: "stone", label: "Pierre" }, { v: "steel", label: "Acier" }]} />
          <label className="mt-3 flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={cfg.steam} onChange={(e) => up({ steam: e.target.checked })} className="h-4 w-4 accent-chrome-blue-strong" />
            💨 Coup de buée (lèchefrite + eau bouillante)
          </label>
        </>
      )}
      {cfg.equip === "cocotte" && (
        <>
          <Label>Démarrage</Label>
          <Segmented value={cfg.cocotteMode} onChange={(v) => up({ cocotteMode: v })} options={[{ v: "preheated", label: "Cocotte préchauffée" }, { v: "cold", label: "Départ à froid" }]} />
        </>
      )}

      <Impact>
        <div className="font-bold">
          {b.temp} °C · {b.minutes} min {b.preheatMin ? `· préchauffage ${b.preheatMin} min` : "· sans préchauffage"}
        </div>
        {b.steamMin > 0 && <div>Buée pendant {b.steamMin} min.</div>}
        {cfg.equip === "cocotte" && <div>Couvercle fermé {b.lidMin} min, puis retiré {b.minutes - b.lidMin} min.</div>}
        {cfg.equip === "airfryer" && <div>Retourner à mi-cuisson ({Math.round(b.minutes / 2)} min).</div>}
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">{b.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
      </Impact>
    </Card>
  );
}

export { defaultConfig };

"use client";

import { useState } from "react";
import { AGENTS, FLOURS, type FlourId } from "@/lib/data";
import { rate, waterTemperature } from "@/lib/engine";
import { fmtDur } from "@/lib/schedule";
import { Card, Chip, H, Impact, Label, NumField, Segmented, Slider } from "./ui";

export default function Encyclopedia() {
  const [tab, setTab] = useState<"flours" | "calc">("flours");
  return (
    <div className="space-y-3">
      <Segmented value={tab} onChange={setTab} options={[{ v: "flours", label: "🌾 Farines" }, { v: "calc", label: "🧮 Calculateurs" }]} />
      {tab === "flours" ? <Flours /> : <Calculators />}
    </div>
  );
}

function Flours() {
  const [open, setOpen] = useState<FlourId | null>("t65");
  return (
    <div className="space-y-2">
      {(Object.keys(FLOURS) as FlourId[]).map((id) => {
        const f = FLOURS[id];
        const o = open === id;
        return (
          <button key={id} onClick={() => setOpen(o ? null : id)} className="w-full rounded-2xl bg-chrome-surface p-3 text-left shadow-sm ring-1 ring-chrome-line">
            <div className="flex items-center justify-between">
              <div className="font-bold">{f.name}</div>
              <div className="rounded-full bg-sky-950 px-2 py-0.5 text-xs font-bold text-sky-300">💧 {f.hydration}%</div>
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-chrome-muted">
              Gluten
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-chrome-raised"><div className="h-full bg-chrome-blue" style={{ width: `${f.gluten * 10}%` }} /></div>
              <span>{f.ash}</span>
            </div>
            {o && (
              <div className="mt-2 space-y-1.5 text-sm">
                <p>{f.desc}</p>
                <p><b>Usages :</b> {f.usage}</p>
                <p className="rounded-lg bg-chrome-blue-tint p-2 text-chrome-blue">💡 {f.tips}</p>
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}

function Calculators() {
  // Convertisseur de levure
  const [flour, setFlour] = useState(500);
  const [amount, setAmount] = useState(5);
  const [from, setFrom] = useState<"fresh" | "active" | "instant">("fresh");
  const fresh = from === "fresh" ? amount : from === "active" ? amount / 0.4 : amount / 0.33;
  const dosePct = (fresh / flour) * 100;
  const levainLiquid = ((dosePct * AGENTS.levain_liquid.C) / AGENTS.fresh.C / 100) * flour;

  // Température de base
  const [amb, setAmb] = useState(21);
  const [fl, setFl] = useState(21);
  const [target, setTarget] = useState(24);
  const [mixer, setMixer] = useState<"hand" | "robot">("hand");
  const [pre, setPre] = useState(false);
  const w = waterTemperature({ tAmbient: amb, tFlour: fl, mixer, waterMode: target <= 22 ? "cold" : target >= 26 ? "hot" : "warm", withFerment: pre });
  const n = pre ? 4 : 3;
  const friction = mixer === "robot" ? 12 : 4;
  const rawW = n * target - (amb + fl + friction + (pre ? amb : 0));

  // Temps de pousse
  const [dose, setDose] = useState(0.8);
  const [temp, setTemp] = useState(24);
  const hours = AGENTS.fresh.C / (dose * rate(temp));

  // Hydratation
  const [hf, setHf] = useState(500);
  const [hw, setHw] = useState(350);

  return (
    <div className="space-y-3">
      <Card>
        <H sub="Fraîche ⇄ sèche active ⇄ instantanée ⇄ levain">🧪 Convertisseur de levure</H>
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Quantité de levure" value={amount} step={0.5} suffix="g" onChange={setAmount} />
          <NumField label="Farine" value={flour} step={50} suffix="g" onChange={setFlour} />
        </div>
        <div className="mt-2"><Segmented value={from} onChange={setFrom} options={[{ v: "fresh", label: "Fraîche" }, { v: "active", label: "Sèche active" }, { v: "instant", label: "Instantanée" }]} /></div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center text-sm">
          <div className="rounded-xl bg-chrome-blue-tint p-2">Fraîche<div className="text-lg font-bold">{fresh.toFixed(1)} g</div></div>
          <div className="rounded-xl bg-chrome-blue-tint p-2">Sèche active<div className="text-lg font-bold">{(fresh * 0.4).toFixed(1)} g</div></div>
          <div className="rounded-xl bg-chrome-blue-tint p-2">Instantanée<div className="text-lg font-bold">{(fresh * 0.33).toFixed(1)} g</div></div>
          <div className="rounded-xl bg-emerald-950 p-2">Levain liquide<div className="text-lg font-bold">≈ {Math.round(levainLiquid)} g</div></div>
        </div>
        <div className="mt-2 text-xs text-chrome-muted">Soit {dosePct.toFixed(2)} % de la farine. Équivalence levain pour une même durée de pousse à 24 °C.</div>
      </Card>

      <Card>
        <H sub="Température d'eau pour atteindre la température de pâte visée">🌡 Température de base</H>
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Cuisine" value={amb} suffix="°C" onChange={setAmb} />
          <NumField label="Farine" value={fl} suffix="°C" onChange={setFl} />
        </div>
        <Slider label="Température de pâte visée" value={target} min={18} max={30} unit=" °C" onChange={setTarget} />
        <Label>Pétrissage</Label>
        <Segmented value={mixer} onChange={setMixer} options={[{ v: "hand", label: "À la main" }, { v: "robot", label: "Robot" }]} />
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={pre} onChange={(e) => setPre(e.target.checked)} className="h-4 w-4 accent-chrome-blue-strong" /> Avec levain / pré-ferment (formule ×4)</label>
        <div className="mt-3 rounded-2xl bg-gradient-to-br from-chrome-blue-strong to-[#0b57d0] p-3 text-center text-white">
          <div className="text-xs uppercase text-chrome-blue-soft">Eau à</div>
          <div className="text-4xl font-black">{w.temp}°C</div>
        </div>
        <div className="mt-1 text-xs text-chrome-muted">{n} × {target} − ({amb} + {fl} + {friction}{pre ? ` + ${amb}` : ""}) = {Math.round(rawW)} °C</div>
        {w.note && <Impact tone="red">{w.note}</Impact>}
      </Card>

      <Card>
        <H sub="Loi d'Arrhenius simplifiée (levure fraîche)">⏱ Durée de pousse estimée</H>
        <Slider label="Levure fraîche" value={dose} min={0.1} max={3} step={0.1} unit=" % farine" onChange={setDose} />
        <Slider label="Température de pousse" value={temp} min={4} max={36} unit=" °C" onChange={setTemp} />
        <Impact tone="green">Pousse complète (pointage + apprêt) : <b>{fmtDur(hours * 60)}</b> <span className="text-xs">· activité ×{rate(temp).toFixed(2)}</span></Impact>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[4, 18, 24, 27, 32].map((t) => <Chip key={t} active={temp === t} onClick={() => setTemp(t)} className="px-2 py-1 text-xs">{t} °C</Chip>)}
        </div>
      </Card>

      <Card>
        <H sub="Eau ÷ farine">💧 Hydratation</H>
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Farine" value={hf} suffix="g" step={10} onChange={setHf} />
          <NumField label="Eau" value={hw} suffix="g" step={10} onChange={setHw} />
        </div>
        <Impact>Hydratation : <b>{hf > 0 ? Math.round((hw / hf) * 1000) / 10 : 0} %</b> — {hw / hf < 0.62 ? "pâte ferme (pain de mie, viennoiserie)" : hw / hf < 0.72 ? "pâte standard (baguette, boule)" : hw / hf < 0.8 ? "pâte souple, mie alvéolée" : "pâte très hydratée (ciabatta, pain complet)"}</Impact>
      </Card>
    </div>
  );
}

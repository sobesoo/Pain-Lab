"use client";

import { useCallback, useEffect, useState } from "react";
import type { Config } from "@/lib/data";
import { computeRecipe } from "@/lib/engine";
import { Btn, Card, H, Label } from "./ui";

interface Entry {
  id: number; title: string; summary: string; config: Config | null; bakedAt: string;
  rating: number; crust: number; crumb: number; notes: string; adjustments: string; photo: string | null;
}
interface Saved { id: number; name: string; config: Config; createdAt: string }

export interface Prefill { title: string; summary: string; config: Config }

const PROBLEMS: Record<string, string> = {
  "Mie dense": "Augmenter l'hydratation de 2-3 points et allonger le pointage de 20-30 min.",
  "Pas assez levé": "Allonger l'apprêt, vérifier la fraîcheur de la levure/du levain, pâte plus chaude (eau +3 °C).",
  "Croûte pâle": "Augmenter la température de 10 °C ou prolonger la cuisson de 5 min, vérifier la buée.",
  "Croûte trop foncée": "Baisser le four de 10 °C, retirer plus tôt la buée / le couvercle.",
  "Trop acide": "Réduire le levain de 20 % ou raccourcir la fermentation, ou fermenter plus chaud.",
  "Pâte collante": "Réduire l'hydratation de 2 points ou ajouter des rabats pour renforcer le réseau.",
  "Trop salé / fade": "Ajuster le sel à 1,8–2 % de la farine.",
  "Mie gommeuse": "Cuire 5 min de plus et respecter le resuyage complet avant de trancher.",
};

function Stars({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <span className="inline-flex">
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" disabled={!onChange} onClick={() => onChange?.(i)} className={`text-2xl leading-none ${i <= value ? "text-chrome-blue" : "text-chrome-line"}`}>★</button>
      ))}
    </span>
  );
}

async function resize(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = url;
  });
  const max = 900;
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL("image/jpeg", 0.72);
}

export default function Journal({
  prefill, clearPrefill, onLoadRecipe,
}: {
  prefill: Prefill | null;
  clearPrefill: () => void;
  onLoadRecipe: (c: Config) => void;
}) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(false);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ title: "", summary: "", rating: 4, crust: 4, crumb: 4, notes: "", adjustments: "", photo: null as string | null, config: null as Config | null, date: "" });
  const [view, setView] = useState<Entry | null>(null);

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([fetch("/api/journal").then((r) => r.json()), fetch("/api/recipes").then((r) => r.json())]);
      setEntries(Array.isArray(a) ? a : []);
      setSaved(Array.isArray(b) ? b : []);
      setErr("");
    } catch {
      setErr("Impossible de charger le carnet (hors-ligne ?).");
    }
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (prefill) {
      setF((x) => ({ ...x, title: prefill.title, summary: prefill.summary, config: prefill.config, date: new Date().toISOString().slice(0, 10) }));
      setForm(true);
    }
  }, [prefill]);

  const openForm = () => {
    setF({ title: "", summary: "", rating: 4, crust: 4, crumb: 4, notes: "", adjustments: "", photo: null, config: null, date: new Date().toISOString().slice(0, 10) });
    setForm(true);
  };
  const submit = async () => {
    if (!f.title.trim()) return setErr("Donnez un titre à la fournée.");
    const r = await fetch("/api/journal", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...f, bakedAt: f.date ? new Date(f.date + "T12:00:00").toISOString() : undefined }),
    });
    if (!r.ok) return setErr("Échec de l'enregistrement.");
    setForm(false);
    clearPrefill();
    setErr("");
    await load();
  };
  const del = async (kind: "journal" | "recipes", id: number) => {
    if (!confirm("Supprimer définitivement ?")) return;
    await fetch(`/api/${kind}/${id}`, { method: "DELETE" });
    setView(null);
    await load();
  };
  const toggleTag = (tag: string) => {
    const line = `• ${tag} → ${PROBLEMS[tag]}`;
    setF((x) => ({ ...x, adjustments: x.adjustments.includes(line) ? x.adjustments.replace(line, "").trim() : (x.adjustments ? x.adjustments + "\n" : "") + line }));
  };

  if (form)
    return (
      <Card>
        <H sub="Notez tant que le goût est frais">📝 Nouvelle fournée</H>
        <Label>Titre</Label>
        <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className="w-full rounded-xl bg-chrome-raised px-3 py-2.5 ring-1 ring-chrome-line" placeholder="Baguettes du dimanche" />
        <Label>Date</Label>
        <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className="w-full rounded-xl bg-chrome-raised px-3 py-2.5 ring-1 ring-chrome-line" />
        {f.summary && <div className="mt-2 rounded-lg bg-chrome-blue-tint p-2 text-xs text-chrome-blue">{f.summary}</div>}
        <Label>Photo</Label>
        {f.photo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={f.photo} alt="Fournée" className="mb-2 max-h-64 w-full rounded-xl object-cover" />}
        <label className="block cursor-pointer rounded-xl bg-chrome-raised p-3 text-center text-sm font-semibold ring-1 ring-dashed ring-chrome-line">
          📷 {f.photo ? "Changer la photo" : "Prendre / choisir une photo"}
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) setF({ ...f, photo: await resize(file) });
          }} />
        </label>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs font-semibold text-chrome-muted">
          <div>Global<Stars value={f.rating} onChange={(v) => setF({ ...f, rating: v })} /></div>
          <div>Croûte<Stars value={f.crust} onChange={(v) => setF({ ...f, crust: v })} /></div>
          <div>Mie<Stars value={f.crumb} onChange={(v) => setF({ ...f, crumb: v })} /></div>
        </div>
        <Label>Notes</Label>
        <textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} rows={3} className="w-full rounded-xl bg-chrome-raised px-3 py-2.5 ring-1 ring-chrome-line" placeholder="Goût, texture, alvéolage…" />
        <Label>Problèmes constatés</Label>
        <div className="flex flex-wrap gap-1.5">
          {Object.keys(PROBLEMS).map((t) => (
            <button key={t} type="button" onClick={() => toggleTag(t)} className={`rounded-full px-3 py-1 text-xs font-semibold ${f.adjustments.includes(`• ${t} →`) ? "bg-chrome-blue-strong text-white" : "bg-chrome-raised text-chrome-ink"}`}>{t}</button>
          ))}
        </div>
        <Label>Ajustements pour la prochaine fois</Label>
        <textarea value={f.adjustments} onChange={(e) => setF({ ...f, adjustments: e.target.value })} rows={4} className="w-full rounded-xl bg-chrome-raised px-3 py-2.5 ring-1 ring-chrome-line" />
        {err && <div className="mt-2 text-sm text-red-400">{err}</div>}
        <div className="mt-3 flex gap-2">
          <Btn variant="ghost" onClick={() => { setForm(false); clearPrefill(); }}>Annuler</Btn>
          <Btn className="flex-1" onClick={submit}>Enregistrer</Btn>
        </div>
      </Card>
    );

  if (view)
    return (
      <Card>
        <button className="mb-2 text-sm text-chrome-blue underline" onClick={() => setView(null)}>← Retour au carnet</button>
        {view.photo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={view.photo} alt={view.title} className="mb-3 w-full rounded-xl object-cover" />}
        <H sub={new Date(view.bakedAt).toLocaleDateString("fr-FR", { dateStyle: "long" })}>{view.title}</H>
        <div className="mb-2 grid grid-cols-3 gap-2 text-center text-xs text-chrome-muted">
          <div>Global<br /><Stars value={view.rating} /></div><div>Croûte<br /><Stars value={view.crust} /></div><div>Mie<br /><Stars value={view.crumb} /></div>
        </div>
        {view.summary && <div className="rounded-lg bg-chrome-blue-tint p-2 text-xs text-chrome-blue">{view.summary}</div>}
        {view.notes && <><Label>Notes</Label><p className="whitespace-pre-wrap text-sm">{view.notes}</p></>}
        {view.adjustments && <><Label>Ajustements</Label><p className="whitespace-pre-wrap rounded-xl bg-emerald-950 p-3 text-sm text-emerald-200">{view.adjustments}</p></>}
        <div className="mt-4 flex gap-2">
          {view.config && <Btn className="flex-1" onClick={() => onLoadRecipe(view.config!)}>🔁 Refaire cette fournée</Btn>}
          <Btn variant="danger" onClick={() => del("journal", view.id)}>🗑</Btn>
        </div>
      </Card>
    );

  return (
    <div className="space-y-3">
      <Card>
        <div className="flex items-center justify-between">
          <H sub={`${entries.length} fournée(s) notée(s)`}>📖 Carnet de bord</H>
          <Btn className="mb-3" onClick={openForm}>＋ Ajouter</Btn>
        </div>
        {err && <div className="text-sm text-red-400">{err}</div>}
        {loading && <div className="text-sm text-chrome-muted">Chargement…</div>}
        {!loading && entries.length === 0 && <div className="py-6 text-center text-sm text-chrome-muted">Aucune fournée pour le moment. Votre premier pain mérite une photo !</div>}
        <div className="grid grid-cols-1 gap-2">
          {entries.map((e) => (
            <button key={e.id} onClick={() => setView(e)} className="flex gap-3 rounded-xl bg-chrome-raised p-2 text-left ring-1 ring-chrome-line active:scale-[.99]">
              {e.photo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={e.photo} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" /> : <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-chrome-blue-tint text-3xl">🍞</div>}
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{e.title}</div>
                <div className="text-xs text-chrome-muted">{new Date(e.bakedAt).toLocaleDateString("fr-FR", { dateStyle: "medium" })}</div>
                <Stars value={e.rating} />
                {e.adjustments && <div className="truncate text-xs text-emerald-400">↳ {e.adjustments.split("\n")[0]}</div>}
              </div>
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <H sub="Retrouvez vos configurations">💾 Recettes sauvegardées</H>
        {saved.length === 0 && <div className="text-sm text-chrome-muted">Aucune recette sauvegardée. Utilisez « Sauvegarder » dans la recette.</div>}
        <ul className="space-y-2">
          {saved.map((s) => {
            const r = (() => { try { return computeRecipe(s.config); } catch { return null; } })();
            return (
              <li key={s.id} className="flex items-center gap-2 rounded-xl bg-chrome-raised p-2 ring-1 ring-chrome-line">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{s.name}</div>
                  {r && <div className="text-xs text-chrome-muted">{s.config.qty} × {s.config.unitWeight} g · {r.hydBase}% · {r.doseText.split("(")[0]}</div>}
                </div>
                <Btn variant="primary" className="px-3 py-2 text-xs" onClick={() => onLoadRecipe(s.config)}>Ouvrir</Btn>
                <Btn variant="ghost" className="px-3 py-2 text-xs" onClick={() => del("recipes", s.id)}>🗑</Btn>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

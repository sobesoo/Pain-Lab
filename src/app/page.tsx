"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { defaultConfig, SHAPES, type Config } from "@/lib/data";
import { defaultAt, type Run } from "@/lib/schedule";
import { beep, pushNotification, speak, useStored, useTicker, type AppEvent } from "@/lib/runtime";
import Configurator from "@/components/Configurator";
import LiveMode from "@/components/LiveMode";
import Journal, { type Prefill } from "@/components/Journal";
import Encyclopedia from "@/components/Encyclopedia";
import PanicSheet from "@/components/PanicSheet";

type Tab = "config" | "live" | "journal" | "wiki";
const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: "config", icon: "🧪", label: "Créer" },
  { id: "live", icon: "⏱", label: "Cuisine" },
  { id: "journal", icon: "📖", label: "Carnet" },
  { id: "wiki", icon: "📚", label: "Savoir" },
];

interface BIP extends Event {
  prompt: () => Promise<void>;
}

export default function Home() {
  const [cfg, setCfg, ready] = useStored<Config>("painlab.cfg", defaultConfig());
  const [run, setRun] = useStored<Run | null>("painlab.run", null);
  const [speakOn, setSpeakOn] = useStored<boolean>("painlab.speak", true);
  const [tab, setTab] = useState<Tab>("config");
  const [panic, setPanic] = useState(false);
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [toasts, setToasts] = useState<(AppEvent & { id: number })[]>([]);
  const [installEvt, setInstallEvt] = useState<BIP | null>(null);
  const [cfgKey, setCfgKey] = useState(0);

  // Date par défaut du rétroplanning + service worker + installation
  useEffect(() => {
    if (ready && !cfg.schedule.at) setCfg((c) => ({ ...c, schedule: { ...c.schedule, at: defaultAt(c.schedule.mode) } }));
  }, [ready, cfg.schedule.at, setCfg]);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const h = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BIP);
    };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);

  const onEvent = useCallback(
    (e: AppEvent) => {
      setToasts((t) => [...t.slice(-3), { ...e, id: Date.now() + Math.random() }]);
      beep(4);
      try { navigator.vibrate?.([300, 150, 300, 150, 500]); } catch {}
      void pushNotification(e.title, e.body, e.key);
      if (speakOn) speak(`${e.title}. ${e.body.split(".")[0]}.`);
    },
    [speakOn],
  );
  useTicker(run, setRun, onEvent);

  const setCfgFn = useCallback((f: (c: Config) => Config) => setCfg((c) => f(c)), [setCfg]);

  const launch = (r: Run) => {
    setRun(r);
    setTab("live");
  };
  const finish = (r: Run) => {
    const c = r.config;
    setPrefill({
      title: r.name,
      summary: `${c.qty} × ${c.unitWeight} g ${SHAPES[c.shape].name.toLowerCase()} · cuisson ${r.bake.temp} °C / ${Math.round(r.bake.minutes)} min`,
      config: c,
    });
    setRun(null);
    setTab("journal");
  };
  const loadRecipe = (c: Config) => {
    setCfg({ ...defaultConfig(), ...c, schedule: { mode: c.schedule?.mode ?? "eat", at: defaultAt(c.schedule?.mode ?? "eat") } });
    setCfgKey((k) => k + 1);
    setTab("config");
  };

  const active = useMemo(() => !!run, [run]);

  if (!ready)
    return (
      <div className="flex min-h-screen items-center justify-center bg-chrome-bg text-5xl">🍞</div>
    );

  return (
    <div className="min-h-screen bg-chrome-bg">
      {/* Alertes */}
      <div className="fixed inset-x-0 top-0 z-40 mx-auto max-w-xl space-y-2 p-2">
        {toasts.map((t) => (
          <div key={t.id} className="pl-toast rounded-2xl bg-chrome-surface p-3 text-white shadow-2xl ring-2 ring-chrome-blue">
            <div className="flex items-start gap-2">
              <span className="text-2xl">🔔</span>
              <div className="min-w-0 flex-1">
                <div className="font-bold">{t.title}</div>
                <div className="line-clamp-3 text-sm text-chrome-muted">{t.body}</div>
              </div>
              <button className="text-chrome-muted" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}>✕</button>
            </div>
            <div className="mt-2 flex gap-2">
              <button className="flex-1 rounded-lg bg-chrome-blue py-1.5 text-sm font-bold text-chrome-bg" onClick={() => { setToasts((x) => x.filter((y) => y.id !== t.id)); setTab("live"); }}>Voir l'étape</button>
            </div>
          </div>
        ))}
      </div>

      <header className="sticky top-0 z-30 bg-gradient-to-r from-chrome-raised to-chrome-surface text-white shadow border-b border-chrome-line">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
          <div>
            <div className="text-xl font-black tracking-tight">🥖 PainLab</div>
            <div className="text-[11px] text-chrome-blue-soft">Simulateur &amp; guide de panification</div>
          </div>
          <div className="flex items-center gap-2">
            {installEvt && (
              <button className="rounded-full bg-chrome-blue px-3 py-1.5 text-xs font-bold text-chrome-bg" onClick={async () => { await installEvt.prompt(); setInstallEvt(null); }}>
                📲 Installer
              </button>
            )}
            <button className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold shadow" onClick={() => setPanic(true)}>🆘 Imprévu</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-3 pb-28 pt-3">
        {tab === "config" && <Configurator key={cfgKey} cfg={cfg} setCfg={setCfgFn} onLaunch={launch} onPanic={() => setPanic(true)} />}
        {tab === "live" && (
          <LiveMode run={run} setRun={setRun} onPanic={() => setPanic(true)} onFinish={finish} speakOn={speakOn} setSpeakOn={setSpeakOn} goConfig={() => setTab("config")} />
        )}
        {tab === "journal" && <Journal prefill={prefill} clearPrefill={() => setPrefill(null)} onLoadRecipe={loadRecipe} />}
        {tab === "wiki" && <Encyclopedia />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-chrome-line bg-chrome-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`relative flex flex-col items-center py-2 text-[11px] font-semibold ${tab === t.id ? "text-chrome-blue" : "text-chrome-muted"}`}>
              <span className={`text-2xl transition ${tab === t.id ? "scale-110" : ""}`}>{t.icon}</span>
              {t.label}
              {t.id === "live" && active && <span className="pl-ring absolute right-[28%] top-1.5 h-2.5 w-2.5 rounded-full bg-red-500" />}
              {tab === t.id && <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-chrome-blue-strong" />}
            </button>
          ))}
        </div>
      </nav>

      {panic && <PanicSheet run={run} setRun={setRun} onClose={() => setPanic(false)} />}
    </div>
  );
}

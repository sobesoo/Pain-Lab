"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  MIN, completeStep, currentIdx, extendCurrent, fmtClock, fmtCountdown, fmtDur, fmtFull, runAlerts, startNow, stepEnd,
  type Run,
} from "@/lib/schedule";
import { askNotifications, beep, speak, unlockAudio, useWakeLock } from "@/lib/runtime";
import { Btn, Card, H } from "./ui";
import { GestureCard } from "./Gestures";

interface Rec {
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> & { length: number } }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  lang: string;
  continuous: boolean;
}

export default function LiveMode({
  run, setRun, onPanic, onFinish, speakOn, setSpeakOn, goConfig,
}: {
  run: Run | null;
  setRun: (f: (r: Run | null) => Run | null) => void;
  onPanic: () => void;
  onFinish: (run: Run) => void;
  speakOn: boolean;
  setSpeakOn: (v: boolean) => void;
  goConfig: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [wake, setWake] = useState(true);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [perm, setPerm] = useState<string>("");
  const recRef = useRef<Rec | null>(null);
  const runRef = useRef(run);
  useEffect(() => { runRef.current = run; });
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useWakeLock(!!run && wake);
  useEffect(() => {
    if (typeof Notification !== "undefined") setPerm(Notification.permission);
  }, []);

  const validate = useCallback(() => {
    const r = runRef.current;
    if (!r) return;
    const idx = currentIdx(r);
    if (idx >= r.steps.length) return;
    setRun((cur) => (cur ? completeStep(cur, currentIdx(cur)) : cur));
    const nxt = r.steps[idx + 1];
    if (nxt) speak(`Étape validée. Prochaine étape : ${nxt.title}.`);
    else speak("Fournée terminée, bon appétit !");
  }, [setRun]);

  const tellRemaining = useCallback(() => {
    const r = runRef.current;
    if (!r) return;
    const idx = currentIdx(r);
    const s = r.steps[idx];
    if (!s) return speak("La fournée est terminée.");
    const t = Date.now();
    if (t < s.startMs) {
      const m = Math.round((s.startMs - t) / MIN);
      speak(`${s.title} commence dans ${m >= 60 ? `${Math.floor(m / 60)} heures ${m % 60} minutes` : `${m} minutes`}.`);
    } else {
      const m = Math.max(0, Math.round((stepEnd(s) - t) / MIN));
      speak(`Il reste ${m} minute${m > 1 ? "s" : ""} pour : ${s.title}.`);
    }
  }, []);

  const toggleVoice = () => {
    unlockAudio();
    if (listening) {
      recRef.current?.stop();
      recRef.current = null;
      setListening(false);
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setHeard("Reconnaissance vocale non supportée par ce navigateur (utilisez Chrome sur Android).");
      return;
    }
    const rec = new SR();
    rec.lang = "fr-FR";
    rec.continuous = true;
    rec.onresult = (e) => {
      const last = e.results[e.results.length - 1][0].transcript.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      setHeard(`« ${last.trim()} »`);
      if (/(temps|combien|reste)/.test(last)) tellRemaining();
      else if (/(repete|relis|lis|detail|explique)/.test(last)) {
        const r = runRef.current;
        const s = r?.steps[r ? currentIdx(r) : 0];
        if (s) speak(`${s.title}. ${s.detail}`);
      } else if (/(plus (5|cinq)|rallonge|encore)/.test(last)) setRun((cur) => (cur ? extendCurrent(cur, 5) : cur));
      else if (/(termine|fini|suivant|valide|ok|c'est bon|fait)/.test(last)) validate();
    };
    rec.onend = () => {
      if (recRef.current === rec) {
        try { rec.start(); } catch { setListening(false); }
      }
    };
    rec.onerror = () => {};
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
      setHeard("Je vous écoute… dites « terminé », « temps restant », « répète » ou « plus cinq minutes ».");
    } catch {
      setListening(false);
    }
  };
  useEffect(() => () => { recRef.current?.stop(); recRef.current = null; }, []);

  if (!run) {
    return (
      <Card className="text-center">
        <div className="text-5xl">👨‍🍳</div>
        <H sub="Créez une recette, puis lancez-la en mode cuisine pour activer le chronomètre et les alertes.">Aucune fournée en cours</H>
        <Btn onClick={goConfig}>Aller au configurateur</Btn>
      </Card>
    );
  }

  const idx = currentIdx(run);
  const cur = run.steps[idx];
  const finished = idx >= run.steps.length;
  const notStarted = Object.keys(run.done).length === 0 && cur && now < cur.startMs;
  const alerts = runAlerts(run).filter((a) => !run.fired["a:" + a.id]);
  const nextAlert = alerts[0];
  const inProgress = cur && now >= cur.startMs;
  const remaining = cur ? stepEnd(cur) - now : 0;
  const overdue = inProgress && remaining < 0 && cur.durationMin > 0;
  const pct = cur && inProgress && cur.durationMin > 0 ? Math.min(100, ((now - cur.startMs) / (cur.durationMin * MIN)) * 100) : 0;
  const eatAt = run.steps[run.steps.length - 1].startMs;

  return (
    <div className="space-y-3">
      <Card className="bg-chrome-surface text-white ring-chrome-line">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs uppercase tracking-wide text-chrome-blue">Fournée en cours</div>
            <div className="text-lg font-bold">{run.name}</div>
            <div className="text-xs text-chrome-muted capitalize">Dégustation prévue {fmtFull(eatAt)}</div>
          </div>
          <button className="rounded-lg bg-white/10 px-2 py-1 text-xs" onClick={() => { if (confirm("Abandonner cette fournée ?")) setRun(() => null); }}>✕ Abandonner</button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <button onClick={() => setSpeakOn(!speakOn)} className={`rounded-full px-3 py-1.5 font-semibold ${speakOn ? "bg-chrome-blue text-chrome-bg" : "bg-white/10"}`}>🔊 Alertes parlées {speakOn ? "ON" : "OFF"}</button>
          <button onClick={() => setWake(!wake)} className={`rounded-full px-3 py-1.5 font-semibold ${wake ? "bg-chrome-blue text-chrome-bg" : "bg-white/10"}`}>📱 Écran allumé {wake ? "ON" : "OFF"}</button>
          {perm !== "granted" && (
            <button onClick={async () => setPerm(String(await askNotifications()))} className="rounded-full bg-red-500 px-3 py-1.5 font-semibold">🔔 Activer les notifications</button>
          )}
          <button onClick={() => { beep(); speak("Test des alertes sonores."); }} className="rounded-full bg-white/10 px-3 py-1.5 font-semibold">🔈 Tester le son</button>
        </div>
      </Card>

      {finished ? (
        <Card className="text-center">
          <div className="text-6xl">🥖</div>
          <H sub="Votre fournée est terminée. Notez vos impressions pendant que c'est frais !">Bon appétit !</H>
          <div className="flex gap-2">
            <Btn className="flex-1" onClick={() => onFinish(run)}>📖 Noter dans le carnet</Btn>
            <Btn variant="ghost" onClick={() => setRun(() => null)}>Fermer</Btn>
          </div>
        </Card>
      ) : (
        cur && (
          <Card className={overdue ? "ring-2 ring-red-500" : inProgress ? "ring-2 ring-chrome-blue" : ""}>
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-chrome-muted">
              <span>Étape {idx + 1}/{run.steps.length}</span>
              <span>{cur.durationMin > 0 ? fmtDur(cur.durationMin) : ""}</span>
            </div>
            <div className="mt-1 text-xl font-bold leading-tight">{cur.title}</div>
            <div className={`mt-3 rounded-2xl p-4 text-center ${overdue ? "bg-red-950 text-red-300" : inProgress ? "bg-chrome-blue-tint text-chrome-blue pl-ring" : "bg-chrome-raised text-chrome-ink"}`}>
              <div className="text-xs font-semibold uppercase tracking-wide">
                {!inProgress ? `Commence à ${fmtClock(cur.startMs)} · dans` : overdue ? "Temps dépassé de" : "Temps restant"}
              </div>
              <div className="font-mono text-5xl font-black tabular-nums">
                {fmtCountdown(!inProgress ? cur.startMs - now : Math.abs(remaining))}
              </div>
              {inProgress && cur.durationMin > 0 && (
                <div className="mx-auto mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full ${overdue ? "bg-red-500" : "bg-chrome-blue"}`} style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
            <p className="mt-3 text-sm text-chrome-ink">{cur.detail}</p>
            {cur.gesture && <div className="mt-3"><GestureCard id={cur.gesture} /></div>}
            {nextAlert && (
              <div className="mt-3 rounded-xl bg-red-950 p-2 text-sm text-red-300 ring-1 ring-red-800">
                🔔 À {fmtClock(nextAlert.atMs)} : <b>{nextAlert.title}</b>
              </div>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              {notStarted && <Btn variant="dark" className="col-span-2" onClick={() => { unlockAudio(); setRun((r) => (r ? startNow(r) : r)); }}>⏩ Démarrer maintenant</Btn>}
              <Btn className="col-span-2 py-4 text-base" onClick={() => { unlockAudio(); validate(); }}>✔ Étape terminée</Btn>
              <Btn variant="ghost" onClick={() => setRun((r) => (r ? extendCurrent(r, 5) : r))}>＋5 min</Btn>
              <Btn variant="danger" onClick={onPanic}>🆘 Imprévu</Btn>
            </div>
          </Card>
        )
      )}

      {/* Mains libres */}
      <Card>
        <div className="flex items-center justify-between">
          <H sub="Mains pleines de farine ? Parlez.">🎙 Mains libres</H>
          <button onClick={toggleVoice} className={`mb-3 flex h-14 w-14 items-center justify-center rounded-full text-2xl shadow ${listening ? "bg-red-500 text-white pl-ring" : "bg-chrome-blue-strong text-white"}`}>
            {listening ? "■" : "🎤"}
          </button>
        </div>
        {heard && <div className="rounded-xl bg-chrome-raised p-2 text-xs text-chrome-muted">{heard}</div>}
        <div className="mt-2 flex gap-2">
          <Btn variant="ghost" className="flex-1 text-xs" onClick={tellRemaining}>⏳ Temps restant</Btn>
          <Btn variant="ghost" className="flex-1 text-xs" onClick={() => cur && speak(`${cur.title}. ${cur.detail}`)}>🔊 Lire l'étape</Btn>
        </div>
      </Card>

      {/* Chronologie */}
      <Card>
        <H>Chronologie</H>
        <ol className="space-y-1">
          {run.steps.map((s, i) => {
            const done = !!run.done[s.id];
            const active = i === idx;
            return (
              <li key={s.id} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${active ? "bg-chrome-blue-tint ring-1 ring-chrome-blue/40" : ""} ${done ? "text-chrome-muted line-through" : ""}`}>
                <span className="w-5 text-center">{done ? "✅" : active ? "▶" : "○"}</span>
                <span className="w-24 shrink-0 text-xs tabular-nums text-chrome-muted">{new Date(s.startMs).toLocaleDateString("fr-FR", { weekday: "short" })} {fmtClock(s.startMs)}</span>
                <span className="flex-1">{s.title}</span>
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MIN, runAlerts, type Run } from "./schedule";

// ───────────── Stockage local persistant ─────────────
export function useStored<T>(key: string, init: T): [T, (v: T | ((p: T) => T)) => void, boolean] {
  const [val, setVal] = useState<T>(init);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && init && typeof init === "object") setVal({ ...init, ...parsed } as T);
        else setVal(parsed as T);
      }
    } catch {}
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback(
    (v: T | ((p: T) => T)) => {
      setVal((prev) => {
        const next = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [key],
  );
  return [val, set, ready];
}

// ───────────── Sons, notifications, voix ─────────────
let audioCtx: AudioContext | null = null;
export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") void audioCtx.resume();
  } catch {}
}
export function beep(times = 3) {
  try {
    unlockAudio();
    if (!audioCtx) return;
    const ctx = audioCtx;
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = i % 2 ? 880 : 1040;
      const t = ctx.currentTime + i * 0.35;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.3);
    }
  } catch {}
}

export async function askNotifications(): Promise<NotificationPermission | "unsupported"> {
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission === "default") return await Notification.requestPermission();
  return Notification.permission;
}

export async function pushNotification(title: string, body: string, tag?: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const opts: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body, icon: "/icon-192.png", badge: "/icon-192.png", tag, vibrate: [250, 120, 250, 120, 400], renotify: true,
  };
  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg) return void (await reg.showNotification(title, opts));
  } catch {}
  try {
    new Notification(title, opts);
  } catch {}
}

export function speak(text: string) {
  if (typeof speechSynthesis === "undefined") return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "fr-FR";
    u.rate = 1;
    speechSynthesis.speak(u);
  } catch {}
}

export interface AppEvent {
  key: string;
  at: number;
  title: string;
  body: string;
}

export function useTicker(run: Run | null, setRun: (f: (r: Run | null) => Run | null) => void, onEvent: (e: AppEvent) => void) {
  const runRef = useRef(run);
  const cb = useRef(onEvent);
  useEffect(() => {
    runRef.current = run;
    cb.current = onEvent;
  });
  const active = !!run;
  useEffect(() => {
    if (!active) return;
    const tick = () => {
      const r = runRef.current;
      if (!r) return;
      const now = Date.now();
      const events: AppEvent[] = [
        ...r.steps.filter((s) => !r.done[s.id]).map((s) => ({ key: "s:" + s.id, at: s.startMs, title: s.title, body: s.detail })),
        ...runAlerts(r).map((a) => ({ key: "a:" + a.id, at: a.atMs, title: a.title, body: a.detail })),
      ];
      const due = events.filter((e) => e.at <= now && !r.fired[e.key]);
      if (!due.length) return;
      const fired: Record<string, true> = {};
      for (const e of due) fired[e.key] = true;
      setRun((cur) => (cur ? { ...cur, fired: { ...cur.fired, ...fired } } : cur));
      due.filter((e) => now - e.at < 15 * MIN).forEach((e) => cb.current(e));
    };
    tick();
    const id = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [active, setRun]);
}

/** Maintient l'écran allumé pendant la cuisine. */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let lock: { release: () => Promise<void> } | null = null;
    const req = async () => {
      try {
        const nav = navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } };
        lock = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {}
    };
    void req();
    const vis = () => document.visibilityState === "visible" && void req();
    document.addEventListener("visibilitychange", vis);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      void lock?.release();
    };
  }, [on]);
}

"use client";

import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-chrome-surface p-4 shadow-sm ring-1 ring-chrome-line ${className}`}>{children}</div>;
}

export function H({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="mb-3">
      <h2 className="text-lg font-bold text-chrome-ink">{children}</h2>
      {sub && <p className="text-sm text-chrome-muted">{sub}</p>}
    </div>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <div className="mb-1.5 mt-4 text-xs font-semibold uppercase tracking-wide text-chrome-muted">{children}</div>;
}

export function Chip({
  active, onClick, children, className = "", disabled,
}: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-xl px-3 py-2 text-left text-sm font-medium transition active:scale-95 disabled:opacity-40 ${
        active ? "bg-chrome-blue-strong text-white shadow" : "bg-chrome-raised text-chrome-ink hover:bg-chrome-line"
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string | number>({
  value, onChange, options,
}: { value: T; onChange: (v: T) => void; options: { v: T; label: ReactNode }[] }) {
  return (
    <div className="flex gap-1 rounded-xl bg-chrome-bg p-1 ring-1 ring-chrome-line">
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          onClick={() => onChange(o.v)}
          className={`flex-1 rounded-lg px-2 py-2 text-sm font-medium transition ${
            value === o.v ? "bg-chrome-raised text-chrome-blue shadow ring-1 ring-chrome-line" : "text-chrome-muted"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({
  label, value, min, max, step = 1, unit, onChange, hint,
}: { label: ReactNode; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void; hint?: ReactNode }) {
  return (
    <div className="mt-3">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-chrome-ink">{label}</span>
        <span className="font-bold text-chrome-blue">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 h-2 w-full cursor-pointer accent-chrome-blue-strong"
      />
      {hint && <div className="mt-0.5 text-xs text-chrome-muted">{hint}</div>}
    </div>
  );
}

export function Impact({ children, tone = "amber" }: { children: ReactNode; tone?: "amber" | "red" | "green" | "blue" }) {
  const tones = {
    amber: "bg-chrome-blue-tint text-chrome-blue ring-chrome-line",
    red: "bg-red-950 text-red-200 ring-red-800",
    green: "bg-emerald-950 text-emerald-200 ring-emerald-800",
    blue: "bg-sky-950 text-sky-200 ring-sky-800",
  };
  return <div className={`mt-3 rounded-xl p-3 text-sm ring-1 ${tones[tone]}`}>{children}</div>;
}

export function NumField({
  label, value, onChange, min, max, step = 1, suffix,
}: { label: string; value: number | ""; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-chrome-ink">{label}</span>
      <span className="flex items-center gap-2 rounded-xl bg-chrome-raised px-3 py-2 ring-1 ring-chrome-line focus-within:ring-2 focus-within:ring-chrome-blue">
        <input
          type="number"
          inputMode="decimal"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full bg-transparent text-base font-semibold outline-none"
        />
        {suffix && <span className="text-chrome-muted">{suffix}</span>}
      </span>
    </label>
  );
}

export function Btn({
  children, onClick, variant = "primary", className = "", disabled, type = "button",
}: {
  children: ReactNode; onClick?: () => void; variant?: "primary" | "ghost" | "danger" | "dark"; className?: string; disabled?: boolean; type?: "button" | "submit";
}) {
  const v = {
    primary: "bg-chrome-blue-strong text-white hover:bg-chrome-blue-hover",
    ghost: "bg-chrome-raised text-chrome-ink hover:bg-chrome-line",
    danger: "bg-red-600 text-white hover:bg-red-700",
    dark: "bg-chrome-ink text-chrome-bg hover:bg-white",
  }[variant];
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition active:scale-95 disabled:opacity-40 ${v} ${className}`}
    >
      {children}
    </button>
  );
}

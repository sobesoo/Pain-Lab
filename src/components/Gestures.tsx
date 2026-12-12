"use client";

import type { GestureId } from "@/lib/engine";

export const GESTURES: Record<GestureId, { title: string; steps: string[] }> = {
  autolyse: {
    title: "Autolyse",
    steps: ["Versez l'eau sur la farine.", "Mélangez juste jusqu'à ce qu'il n'y ait plus de farine sèche.", "Couvrez et laissez reposer 30 min : aucun pétrissage."],
  },
  frasage: {
    title: "Frasage & pétrissage",
    steps: ["Frasage : écrasez et mélangez tous les ingrédients.", "Pétrissage : étirez la pâte vers vous, repliez, tournez d'un quart de tour.", "Fenêtre de gluten : la pâte s'étire en voile fin sans se déchirer."],
  },
  rabat: {
    title: "Rabat (stretch & fold)",
    steps: ["Mains mouillées, saisissez un bord de la pâte.", "Étirez vers le haut sans déchirer.", "Repliez sur le centre ; tournez le bol d'un quart de tour, répétez 4 fois."],
  },
  boulage: {
    title: "Boulage",
    steps: ["Repliez les bords vers le centre.", "Retournez la pâte, couture dessous.", "Faites-la tourner entre vos mains sur le plan pour tendre la surface."],
  },
  faconnage: {
    title: "Façonnage",
    steps: ["Aplatissez doucement sans chasser tous les gaz.", "Repliez en trois puis scellez la couture avec le talon de la main.", "Roulez et allongez pour obtenir la forme voulue."],
  },
  grignage: {
    title: "Grignage (scarification)",
    steps: ["Lame bien tranchée, inclinée à 30°.", "Un geste franc et rapide, 3-5 mm de profondeur.", "Les grignes guident l'expansion de la croûte au four."],
  },
};

function Scene({ id }: { id: GestureId }) {
  const dough = "#f3d9a4";
  const doughStroke = "#d9a95c";
  return (
    <svg viewBox="0 0 200 120" className="h-full w-full">
      <rect width="200" height="120" rx="12" fill="#fff7e6" />
      <rect x="0" y="92" width="200" height="28" fill="#e7cfa3" />
      {id === "autolyse" && (
        <>
          <g className="pl-wobble" style={{ transformOrigin: "100px 80px" }}>
            <ellipse cx="100" cy="80" rx="48" ry="16" fill={dough} stroke={doughStroke} strokeWidth="2" />
          </g>
          <ellipse className="pl-drop" cx="100" cy="20" rx="5" ry="7" fill="#58b4e6" />
          <g className="pl-spin" style={{ transformOrigin: "160px 36px" }}>
            <circle cx="160" cy="36" r="16" fill="#fff" stroke="#8a6d3b" strokeWidth="2" />
            <line x1="160" y1="36" x2="160" y2="25" stroke="#8a6d3b" strokeWidth="2" strokeLinecap="round" />
            <line x1="160" y1="36" x2="168" y2="36" stroke="#8a6d3b" strokeWidth="2" strokeLinecap="round" />
          </g>
          <text x="20" y="30" fontSize="11" fill="#8a6d3b">30 min</text>
        </>
      )}
      {id === "frasage" && (
        <>
          <ellipse cx="100" cy="82" rx="46" ry="14" fill={dough} stroke={doughStroke} strokeWidth="2" className="pl-squash" style={{ transformOrigin: "100px 82px" }} />
          <g className="pl-spin" style={{ transformOrigin: "100px 80px" }}>
            <path d="M100 38 a42 42 0 0 1 42 42" fill="none" stroke="#c0812a" strokeWidth="4" strokeLinecap="round" />
            <polygon points="142,70 148,84 134,82" fill="#c0812a" />
          </g>
        </>
      )}
      {id === "rabat" && (
        <>
          <rect x="52" y="52" width="96" height="40" rx="12" fill="#e7cfa3" opacity=".6" />
          <ellipse cx="100" cy="78" rx="42" ry="14" fill={dough} stroke={doughStroke} strokeWidth="2" />
          <g className="pl-fold" style={{ transformOrigin: "142px 78px" }}>
            <path d="M142 78 q-4 -30 -42 -30 q-38 0 -40 30" fill="none" stroke="#c0812a" strokeWidth="4" strokeLinecap="round" strokeDasharray="6 6" />
            <ellipse cx="62" cy="76" rx="14" ry="8" fill={dough} stroke={doughStroke} strokeWidth="2" />
          </g>
          <polygon points="98,30 110,40 98,46" fill="#c0812a" className="pl-pulse" />
        </>
      )}
      {id === "boulage" && (
        <>
          <g className="pl-circle" style={{ transformOrigin: "100px 80px" }}>
            <circle cx="100" cy="70" r="26" fill={dough} stroke={doughStroke} strokeWidth="2" />
            <path d="M88 64 q12 -10 24 0" fill="none" stroke={doughStroke} strokeWidth="2" />
          </g>
          <ellipse cx="62" cy="86" rx="14" ry="8" fill="#f1b88a" className="pl-hand-l" />
          <ellipse cx="138" cy="86" rx="14" ry="8" fill="#f1b88a" className="pl-hand-r" />
        </>
      )}
      {id === "faconnage" && (
        <>
          <g className="pl-stretch" style={{ transformOrigin: "100px 78px" }}>
            <rect x="60" y="64" width="80" height="26" rx="13" fill={dough} stroke={doughStroke} strokeWidth="2" />
            <path d="M74 70 q26 12 52 0" fill="none" stroke={doughStroke} strokeWidth="2" />
          </g>
          <ellipse cx="46" cy="80" rx="10" ry="6" fill="#f1b88a" className="pl-hand-l" />
          <ellipse cx="154" cy="80" rx="10" ry="6" fill="#f1b88a" className="pl-hand-r" />
        </>
      )}
      {id === "grignage" && (
        <>
          <ellipse cx="100" cy="76" rx="58" ry="18" fill={dough} stroke={doughStroke} strokeWidth="2" />
          <path className="pl-slash" d="M70 72 L88 64 M92 74 L110 66 M114 76 L132 68" stroke="#7a4a12" strokeWidth="3" strokeLinecap="round" fill="none" />
          <g className="pl-blade" style={{ transformOrigin: "100px 40px" }}>
            <rect x="96" y="14" width="40" height="5" rx="2" fill="#b8c2cc" transform="rotate(-25 110 16)" />
            <rect x="124" y="2" width="6" height="14" rx="3" fill="#6b4a2a" transform="rotate(-25 110 16)" />
          </g>
        </>
      )}
    </svg>
  );
}

export function GestureCard({ id, compact }: { id: GestureId; compact?: boolean }) {
  const g = GESTURES[id];
  return (
    <div className="overflow-hidden rounded-2xl bg-chrome-blue-tint ring-1 ring-chrome-line">
      <div className={compact ? "h-28" : "h-40"}>
        <Scene id={id} />
      </div>
      <div className="p-3">
        <div className="text-sm font-bold text-chrome-blue">🎬 {g.title}</div>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-xs text-chrome-ink">
          {g.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}

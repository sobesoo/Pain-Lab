// Catalogue PainLab : farines, pains, ajouts, formes, agents de fermentation.

export type FlourId =
  | "t45" | "t55" | "t65" | "t80" | "t110" | "t150"
  | "epeautre" | "petit-epeautre" | "seigle" | "mais"
  | "chataigne" | "sarrasin" | "sans-gluten";
export type BreadId = "tradition" | "campagne" | "blanc" | "complet" | "mie";
export type AddinId = "graines" | "noix" | "olives" | "lardons" | "fruits" | "fromage" | "epices";
export type ShapeId = "baguette" | "boule" | "batard" | "pave" | "ficelle" | "petit" | "moule";
export type AgentId =
  | "fresh" | "active" | "instant"
  | "levain_liquid" | "levain_stiff" | "levain_dry"
  | "poolish" | "biga" | "pate_ferm";

export interface Flour {
  name: string;
  ash: string;
  hydration: number;
  gluten: number; // 0-10
  desc: string;
  usage: string;
  tips: string;
}

export const FLOURS: Record<FlourId, Flour> = {
  t45: { name: "T45 (gruau)", ash: "< 0,50 %", hydration: 62, gluten: 8,
    desc: "Farine très blanche et fine, riche en amidon, idéale pour les pâtes enrichies.",
    usage: "Pain de mie, brioche, viennoiserie, petits pains au lait.",
    tips: "Absorbe peu d'eau : ne dépassez pas 62-64 % d'hydratation." },
  t55: { name: "T55", ash: "0,45 – 0,50 %", hydration: 65, gluten: 8,
    desc: "La farine blanche classique : mie claire, croûte fine.",
    usage: "Pain blanc, baguette, pain de mie, pizza.",
    tips: "Hydratation standard : 65 %. Pointage court pour garder du goût grâce à une pré-fermentation." },
  t65: { name: "T65 (tradition)", ash: "0,62 – 0,75 %", hydration: 68, gluten: 8,
    desc: "Farine bise légèrement bise, la reine de la baguette tradition.",
    usage: "Tradition, campagne, boules, bâtards.",
    tips: "Supporte 68-72 % d'hydratation et une longue fermentation." },
  t80: { name: "T80 (semi-complète)", ash: "0,75 – 0,90 %", hydration: 78, gluten: 7,
    desc: "Farine semi-complète, plus de fibres et de goût de céréale.",
    usage: "Pain de campagne, pain rustique, pain au levain.",
    tips: "Plus d'eau : 75-80 %. La pâte raffermit pendant le repos." },
  t110: { name: "T110 (complète)", ash: "1,00 – 1,20 %", hydration: 78, gluten: 6,
    desc: "Farine complète : riche en fibres, en minéraux et en arômes.",
    usage: "Pain complet, pain aux céréales.",
    tips: "Très assoiffée : 75-80 %. L'autolyse améliore beaucoup la texture." },
  t150: { name: "T150 (intégrale)", ash: "> 1,40 %", hydration: 82, gluten: 5,
    desc: "Farine intégrale, son inclus : mie dense, goût intense.",
    usage: "Pain intégral, mélange avec de la T65 (20-40 %).",
    tips: "Le son coupe le réseau de gluten : pétrissage doux, pointage plus court." },
  epeautre: { name: "Épeautre", ash: "variable", hydration: 70, gluten: 5,
    desc: "Ancêtre du blé, gluten fragile, goût de noisette.",
    usage: "Pain d'épeautre, mélange avec du blé (30-50 %).",
    tips: "Ne pas sur-pétrir : le gluten se déchire. Hydratation plus basse." },
  "petit-epeautre": { name: "Petit épeautre (engrain)", ash: "variable", hydration: 72, gluten: 3,
    desc: "Céréale ancienne, peu de gluten, saveur douce et sucrée.",
    usage: "À 20-30 % dans un mélange avec une farine de blé.",
    tips: "Au-delà de 30 %, la pâte manque de tenue : utilisez un moule." },
  seigle: { name: "Seigle (T130)", ash: "~ 1,30 %", hydration: 80, gluten: 2,
    desc: "Pas de vrai réseau de gluten, riche en pentosanes qui retiennent l'eau.",
    usage: "Pain de seigle, campagne (10-30 %).",
    tips: "Fermente vite, aime le levain (acidité qui stabilise la mie)." },
  mais: { name: "Maïs", ash: "variable", hydration: 60, gluten: 0,
    desc: "Farine jaune sans gluten, goût sucré, mie sablée.",
    usage: "À 10-20 % pour colorer et attendrir la mie.",
    tips: "Ébouillanter une partie de la farine améliore la tenue." },
  chataigne: { name: "Châtaigne", ash: "variable", hydration: 68, gluten: 0,
    desc: "Farine sans gluten, très parfumée et naturellement sucrée.",
    usage: "À 10-20 % avec du blé, pain d'automne aux noix.",
    tips: "Se tamise : elle fait des grumeaux. Brunit vite à la cuisson." },
  sarrasin: { name: "Sarrasin", ash: "variable", hydration: 85, gluten: 0,
    desc: "Sans gluten, goût prononcé, très absorbante.",
    usage: "À 10-15 % dans un pain de campagne.",
    tips: "Ajoute de l'eau progressivement : la pâte devient vite collante." },
  "sans-gluten": { name: "Farine sans gluten (mix)", ash: "n/a", hydration: 85, gluten: 0,
    desc: "Mélange riz / maïs / fécule, souvent avec psyllium ou gomme de guar.",
    usage: "Pain moulé sans gluten.",
    tips: "Pâte type « pâte à cake » : pas de façonnage, cuisson en moule. Ajoutez 2 % de psyllium." },
};

export interface Bread {
  name: string;
  desc: string;
  hydOffset: number;
  salt: number;
  fat: number;
  sugar: number;
  autolyse: boolean;
  rabats: number;
  blend: [FlourId, number][];
  shape: ShapeId;
}

export const BREADS: Record<BreadId, Bread> = {
  tradition: { name: "Tradition", desc: "Croûte croustillante, mie alvéolée", hydOffset: 0, salt: 1.8, fat: 0, sugar: 0,
    autolyse: true, rabats: 2, blend: [["t65", 100]], shape: "baguette" },
  campagne: { name: "Campagne", desc: "Rustique, un peu de seigle", hydOffset: 2, salt: 2, fat: 0, sugar: 0,
    autolyse: true, rabats: 3, blend: [["t65", 80], ["seigle", 20]], shape: "boule" },
  blanc: { name: "Pain blanc", desc: "Mie claire et moelleuse", hydOffset: 0, salt: 2, fat: 0, sugar: 0,
    autolyse: false, rabats: 1, blend: [["t55", 100]], shape: "batard" },
  complet: { name: "Pain complet", desc: "Riche en fibres et en goût", hydOffset: -4, salt: 2, fat: 0, sugar: 0,
    autolyse: true, rabats: 2, blend: [["t110", 100]], shape: "boule" },
  mie: { name: "Pain de mie", desc: "Mie tendre, enrichie en beurre", hydOffset: -5, salt: 2, fat: 6, sugar: 5,
    autolyse: false, rabats: 0, blend: [["t55", 100]], shape: "moule" },
};

export interface Addin {
  name: string;
  emoji: string;
  defPct: number;
  absorb: number; // eau absorbée / poids de l'ajout
  prep: string;
}

export const ADDINS: Record<AddinId, Addin> = {
  graines: { name: "Graines (lin, tournesol…)", emoji: "🌻", defPct: 12, absorb: 0.9,
    prep: "Ébouillanter les graines avec leur poids d'eau et laisser gonfler 1 h (soaker)." },
  noix: { name: "Noix", emoji: "🌰", defPct: 20, absorb: 0.05, prep: "Concasser grossièrement les noix." },
  olives: { name: "Olives", emoji: "🫒", defPct: 20, absorb: 0, prep: "Égoutter et bien éponger les olives." },
  lardons: { name: "Lardons", emoji: "🥓", defPct: 20, absorb: 0, prep: "Faire revenir les lardons à sec, laisser refroidir." },
  fruits: { name: "Fruits secs", emoji: "🍇", defPct: 20, absorb: 0.25, prep: "Réhydrater les fruits secs 30 min dans de l'eau tiède, égoutter." },
  fromage: { name: "Fromage", emoji: "🧀", defPct: 20, absorb: 0, prep: "Couper le fromage en dés de 1 cm, garder au frais." },
  epices: { name: "Épices", emoji: "🌶️", defPct: 1.5, absorb: 0.3, prep: "Mélanger les épices à la farine." },
};

export interface Shape {
  name: string;
  emoji: string;
  time: number;
  temp: number;
  ref: number;
  factor: number;
  defW: number;
  defQty: number;
  how: string;
  cut: string;
}

export const SHAPES: Record<ShapeId, Shape> = {
  baguette: { name: "Baguettes", emoji: "🥖", time: 22, temp: 240, ref: 250, factor: 1.9, defW: 250, defQty: 3,
    how: "Aplatir en rectangle, replier en trois, sceller, puis rouler en allongeant à 35-40 cm. Coutures dessous, sur couche farinée.",
    cut: "3 à 5 grignes obliques, lame inclinée à 30°." },
  ficelle: { name: "Ficelles", emoji: "🥖", time: 16, temp: 240, ref: 125, factor: 2.3, defW: 125, defQty: 5,
    how: "Comme une baguette, mais fine (25-30 cm). Poser sur couche ou plaque.",
    cut: "Une ou deux grignes longitudinales." },
  boule: { name: "Boule", emoji: "🍞", time: 45, temp: 230, ref: 900, factor: 1.0, defW: 900, defQty: 1,
    how: "Bouler en tendant la surface, sceller dessous, déposer clé en haut dans un banneton fariné.",
    cut: "Croix, ou grigne en « carré » d'un coup de lame franc de 5 mm de profondeur." },
  batard: { name: "Bâtard", emoji: "🥖", time: 33, temp: 235, ref: 500, factor: 1.25, defW: 500, defQty: 2,
    how: "Pré-former en boule, puis rouler en ovale de 25-30 cm, couture dessous ou dans un banneton long.",
    cut: "Une grande grigne centrale ou 3 grignes obliques." },
  pave: { name: "Pavé", emoji: "🍞", time: 35, temp: 230, ref: 500, factor: 1.2, defW: 500, defQty: 2,
    how: "Étaler en rectangle, replier les côtés, rouler et poser en carré. Idéal pour farine de seigle.",
    cut: "Quelques coups de lame droits en croisillon." },
  petit: { name: "Petits pains individuels", emoji: "🥯", time: 17, temp: 235, ref: 80, factor: 1.35, defW: 80, defQty: 8,
    how: "Diviser en portions égales, bouler chacune, poser sur plaque farinée à 3 cm d'écart.",
    cut: "Un coup de ciseaux en croix ou une petite grigne." },
  moule: { name: "Pain moulé", emoji: "🍞", time: 40, temp: 220, ref: 800, factor: 0.8, defW: 800, defQty: 1,
    how: "Étaler en rectangle, rouler serré en boudin, déposer couture dessous dans un moule beurré.",
    cut: "Pas de grignes (ou une seule, longitudinale) : la croûte se forme à l'air libre du dessus." },
};

export interface Agent {
  name: string;
  group: "Levure boulangère" | "Levain naturel" | "Pré-fermentation";
  desc: string;
  C: number; // « %·h » pour un cycle complet à 24 °C
  min: number;
  max: number;
}

export const AGENTS: Record<AgentId, Agent> = {
  fresh: { name: "Levure fraîche (cube)", group: "Levure boulangère", desc: "Effervescente, à émietter dans l'eau", C: 3, min: 0.05, max: 4 },
  active: { name: "Levure sèche active", group: "Levure boulangère", desc: "À réhydrater 10 min dans de l'eau tiède", C: 1.2, min: 0.02, max: 1.6 },
  instant: { name: "Levure sèche instantanée", group: "Levure boulangère", desc: "À mélanger directement à la farine", C: 1.0, min: 0.02, max: 1.3 },
  levain_liquid: { name: "Levain liquide (100 %)", group: "Levain naturel", desc: "Hydratation 100 %, doux et acidulé", C: 140, min: 3, max: 50 },
  levain_stiff: { name: "Levain dur (50 %)", group: "Levain naturel", desc: "Hydratation 50 %, plus lactique, se conserve mieux", C: 125, min: 3, max: 50 },
  levain_dry: { name: "Levain déshydraté", group: "Levain naturel", desc: "Poudre à réactiver avant utilisation", C: 160, min: 3, max: 50 },
  poolish: { name: "Poolish", group: "Pré-fermentation", desc: "Farine + eau 1:1 + pointe de levure, 12 h", C: 1.2, min: 0.05, max: 1.5 },
  biga: { name: "Biga", group: "Pré-fermentation", desc: "Pâte ferme (50 %), saveur italienne, 16 h", C: 1.2, min: 0.05, max: 1.5 },
  pate_ferm: { name: "Pâte fermentée", group: "Pré-fermentation", desc: "Morceau de pâte de la veille, goût de boulangerie", C: 1.2, min: 0.05, max: 1.5 },
};

export interface PreFerment {
  flourPct: number;
  hyd: number;
  saltPct: number;
  hours: number;
  C: number;
  name: string;
}

export const PREFERMENTS: Partial<Record<AgentId, PreFerment>> = {
  poolish: { flourPct: 30, hyd: 100, saltPct: 0, hours: 12, C: 1.0, name: "poolish" },
  biga: { flourPct: 45, hyd: 50, saltPct: 0, hours: 16, C: 1.0, name: "biga" },
  pate_ferm: { flourPct: 25, hyd: 65, saltPct: 2, hours: 12, C: 1.5, name: "pâte fermentée" },
};

export const isLevain = (a: AgentId) => a.startsWith("levain");
export const isPre = (a: AgentId) => !!PREFERMENTS[a];
export const isYeast = (a: AgentId) => a === "fresh" || a === "active" || a === "instant";

export interface Config {
  family: "simple" | "compose";
  bread: BreadId;
  addins: { id: AddinId; pct: number }[];
  shape: ShapeId;
  qty: number;
  unitWeight: number;
  flours: { id: FlourId; pct: number }[];
  hydrationOverride: number | null;
  agent: AgentId;
  pfHours: number;
  tAmbient: number;
  tFlour: number | null;
  waterMode: "cold" | "warm" | "hot";
  mixer: "hand" | "robot";
  rises: 1 | 2;
  env: "ambient" | "etuve" | "fridge";
  fermHours: number;
  fridgeHours: number;
  equip: "oven" | "cocotte" | "airfryer";
  heat: "static" | "fan";
  surface: "plate" | "stone" | "steel";
  steam: boolean;
  cocotteMode: "cold" | "preheated";
  schedule: { mode: "start" | "eat" | "bake"; at: string };
}

export function defaultConfig(): Config {
  return {
    family: "simple",
    bread: "tradition",
    addins: [],
    shape: "baguette",
    qty: 3,
    unitWeight: 250,
    flours: [
      { id: "t65", pct: 100 },
      { id: "seigle", pct: 0 },
      { id: "sarrasin", pct: 0 },
    ],
    hydrationOverride: null,
    agent: "fresh",
    pfHours: 12,
    tAmbient: 21,
    tFlour: null,
    waterMode: "warm",
    mixer: "hand",
    rises: 2,
    env: "ambient",
    fermHours: 4,
    fridgeHours: 16,
    equip: "oven",
    heat: "static",
    surface: "stone",
    steam: true,
    cocotteMode: "preheated",
    schedule: { mode: "eat", at: "" },
  };
}

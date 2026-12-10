import {
  ADDINS, AGENTS, BREADS, FLOURS, PREFERMENTS, SHAPES,
  isLevain, isPre, isYeast,
  type AgentId, type Config, type FlourId,
} from "./data";

// ───────────── Utilitaires ─────────────
const EA = 50000; // J/mol — énergie d'activation apparente (levure/levain)
const GAS = 8.314;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const r1 = (n: number) => Math.round(n * 10) / 10;
const r0 = (n: number) => Math.round(n);
const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/** Activité relative de la fermentation à t °C (1 = 24 °C). Arrhenius simplifié + inhibition thermique > 38 °C. */
export function rate(tC: number): number {
  const T = tC + 273.15;
  const Tr = 24 + 273.15;
  let r = Math.exp((EA / GAS) * (1 / Tr - 1 / T));
  if (tC > 38) r *= Math.max(0.2, 1 - (tC - 38) * 0.12);
  return r;
}

/** Temps (h) pour consommer `budget` du « budget de pousse » avec un dosage donné. */
export function fermentHours(C: number, dosePct: number, tC: number, budget = 1): number {
  return (C * budget) / (dosePct * rate(tC));
}

// ───────────── Types de sortie ─────────────
export type GestureId = "autolyse" | "frasage" | "rabat" | "boulage" | "faconnage" | "grignage";
export type Phase = "prep" | "bulk" | "shape" | "proof" | "bake" | "cool";

export interface Step {
  id: string;
  phase: Phase;
  title: string;
  detail: string;
  durationMin: number;
  gesture?: GestureId;
}
export interface Alert {
  id: string;
  title: string;
  detail: string;
  anchor: string;
  leadMin: number;
}
export interface Ingredient {
  name: string;
  grams: number;
  group: string;
  note?: string;
}
export interface Bake {
  temp: number;
  minutes: number;
  preheatMin: number;
  steamMin: number;
  lidMin: number;
  batches: number;
  coolMin: number;
  sv: number;
  notes: string[];
}
export interface WaterTemp {
  temp: number;
  target: number;
  formula: string;
  note?: string;
}
export interface Recipe {
  totalDough: number;
  flourTotal: number;
  flourBlend: { id: FlourId; name: string; pct: number; grams: number }[];
  hydRecommended: number;
  hydBase: number;
  hydExtra: number;
  blendHyd: number;
  saltPct: number;
  doseText: string;
  dosePct: number;
  yeastEq: { fresh: number; active: number; instant: number } | null;
  ingredients: Ingredient[];
  water: WaterTemp;
  fermentation: { bulkMin: number; proofMin: number; fridgeMin: number; temperMin: number; prepMin: number; envTemp: number };
  bake: Bake;
  steps: Step[];
  alerts: Alert[];
  warnings: string[];
  totalMin: number;
  tags: string[];
  C: number;
}

// ───────────── Farines & hydratation ─────────────
export function normalizeFlours(fl: Config["flours"]) {
  const p1 = clamp(fl[1]?.pct ?? 0, 0, 100);
  const p2 = clamp(fl[2]?.pct ?? 0, 0, 100 - p1);
  const p0 = 100 - p1 - p2;
  const raw = [
    { id: fl[0].id, pct: p0 },
    { id: fl[1]?.id ?? fl[0].id, pct: p1 },
    { id: fl[2]?.id ?? fl[0].id, pct: p2 },
  ];
  const merged = new Map<FlourId, number>();
  for (const f of raw) if (f.pct > 0) merged.set(f.id, (merged.get(f.id) ?? 0) + f.pct);
  return [...merged.entries()].map(([id, pct]) => ({ id, pct }));
}

export function blendHydration(cfg: Config) {
  return normalizeFlours(cfg.flours).reduce((s, f) => s + (f.pct * FLOURS[f.id].hydration) / 100, 0);
}
export function recommendedHydration(cfg: Config) {
  return r1(blendHydration(cfg) + BREADS[cfg.bread].hydOffset);
}
export function addinsActive(cfg: Config) {
  return cfg.family === "compose" ? cfg.addins : [];
}
export function extraHydration(cfg: Config) {
  return r1(addinsActive(cfg).reduce((s, a) => s + a.pct * ADDINS[a.id].absorb, 0));
}

// ───────────── Température de base ─────────────
export function waterTemperature(opts: {
  tAmbient: number;
  tFlour: number | null;
  waterMode: Config["waterMode"];
  mixer: Config["mixer"];
  withFerment: boolean;
}): WaterTemp {
  const target = opts.waterMode === "cold" ? 21 : opts.waterMode === "hot" ? 27 : 24;
  const friction = opts.mixer === "robot" ? 12 : 4;
  const tf = opts.tFlour ?? opts.tAmbient;
  const n = opts.withFerment ? 4 : 3;
  const sum = opts.tAmbient + tf + friction + (opts.withFerment ? opts.tAmbient : 0);
  const raw = n * target - sum;
  const temp = r0(clamp(raw, 4, 45));
  let note: string | undefined;
  if (raw > 45) note = "Plafonnée à 45 °C : au-delà, la levure et le levain souffrent. Ajoutez un peu de temps de pointage.";
  if (raw < 4) note = "Eau très froide nécessaire : utilisez de l'eau glacée (glaçons) ou refroidissez la farine.";
  return {
    temp,
    target,
    formula: `${n} × ${target} − (${opts.tAmbient} cuisine + ${tf} farine + ${friction} frottement${opts.withFerment ? ` + ${opts.tAmbient} ferment` : ""}) = ${r0(raw)} °C`,
    note,
  };
}

// ───────────── Cuisson ─────────────
export function computeBake(cfg: Config): Bake {
  const sh = SHAPES[cfg.shape];
  const w = cfg.unitWeight;
  const notes: string[] = [];
  const V = w / 0.5;
  const sv = r1(sh.factor * 4.836 * Math.pow(V, -1 / 3) * 100) / 100;
  let temp = sh.temp - clamp(r0(6 * Math.log2(w / sh.ref)), -10, 20);
  let minutes = sh.time * Math.pow(w / sh.ref, 0.33);
  let preheat = 0;
  let steamMin = 0;
  let lidMin = 0;
  let batches = 1;

  if (cfg.equip === "oven") {
    if (cfg.heat === "fan") {
      temp -= 20;
      minutes *= 1.05;
      notes.push("Chaleur tournante : −20 °C. La buée est moins efficace, coupez le ventilateur 10 min si votre four le permet.");
    } else {
      notes.push("Chaleur statique : positionnez la grille au tiers inférieur.");
    }
    if (cfg.surface === "steel") { minutes *= 0.95; notes.push("Acier de cuisson : excellent choc thermique, bon développement."); }
    if (cfg.surface === "stone") notes.push("Pierre : préchauffez-la au moins 45 min pour qu'elle soit à cœur.");
    if (cfg.surface === "plate") notes.push("Plaque : préchauffez-la vide, enfournez sur papier cuisson.");
    preheat = cfg.surface === "plate" ? (cfg.heat === "fan" ? 15 : 25) : cfg.heat === "fan" ? 40 : 45;
    if (cfg.steam) {
      steamMin = r0(Math.min(15, minutes * 0.4));
      notes.push("Buée : placez une lèchefrite vide au fond pendant le préchauffage, versez 20 cl d'eau bouillante à l'enfournement.");
    }
  } else if (cfg.equip === "cocotte") {
    temp = Math.min(temp + 5, 245);
    if (cfg.cocotteMode === "cold") {
      temp = Math.min(temp - 10, 230);
      minutes += 15;
      preheat = 0;
      lidMin = r0(minutes * 0.62);
      notes.push("Démarrage à froid : pâton dans la cocotte froide, four froid. Le four monte en température avec le pain (+15 min).");
    } else {
      preheat = 45;
      lidMin = r0(minutes * 0.55);
      notes.push("Cocotte préchauffée 45 min à pleine température : manipulez avec des gants épais.");
    }
    if (["baguette", "ficelle", "petit"].includes(cfg.shape)) notes.push("⚠ Format peu adapté à la cocotte : préférez la boule, le bâtard ou le pavé.");
  } else {
    temp = Math.min(temp - 20, 200);
    preheat = 5;
    const perBatch = Math.max(1, Math.floor(800 / w));
    batches = Math.ceil(cfg.qty / perBatch);
    notes.push("Air fryer : −20 °C, panier non surchargé, retournez le pain à mi-cuisson.");
    if (w > 500 || cfg.shape === "baguette")
      notes.push("⚠ Pièces trop grandes pour un panier standard : choisissez des petits pains, ficelles ou un petit moulé (≤ 500 g).");
    if (batches > 1) notes.push(`Capacité du panier ≈ ${perBatch} pièce(s) : ${batches} fournées successives, gardez le reste de la pâte au frais.`);
  }

  temp = Math.round(temp / 5) * 5;
  minutes = Math.max(10, r0(minutes));
  const coolMin = r0(20 + w * 0.06) + (cfg.bread === "mie" ? 10 : 0);
  return { temp, minutes, preheatMin: preheat, steamMin, lidMin, batches, coolMin, sv, notes };
}

// ───────────── Recette complète ─────────────
export function computeRecipe(cfg: Config): Recipe {
  const bread = BREADS[cfg.bread];
  const shape = SHAPES[cfg.shape];
  const agent = AGENTS[cfg.agent];
  const warnings: string[] = [];
  const addins = addinsActive(cfg);
  const flours = normalizeFlours(cfg.flours);
  const pf = PREFERMENTS[cfg.agent];
  const levain = isLevain(cfg.agent);

  // Hydratation
  const hydRecommended = recommendedHydration(cfg);
  const hydBase = cfg.hydrationOverride ?? hydRecommended;
  const hydExtra = extraHydration(cfg);
  if (cfg.hydrationOverride !== null && Math.abs(hydBase - hydRecommended) > 8)
    warnings.push(`Hydratation forcée à ${hydBase} % (recommandée : ${hydRecommended} %) : pâte ${hydBase > hydRecommended ? "très collante" : "très ferme"}.`);
  const lowGluten = flours.reduce((s, f) => s + (FLOURS[f.id].gluten <= 3 ? f.pct : 0), 0);
  if (lowGluten > 30 && cfg.shape !== "moule")
    warnings.push(`${lowGluten} % de farines pauvres en gluten : la pâte tiendra mal. Préférez un pain moulé ou réduisez-les à 30 %.`);
  if (lowGluten === 100) warnings.push("Aucune farine à gluten : pas de façonnage possible, travaillez en moule et ajoutez du psyllium.");

  // Température de fermentation
  const tRoom = cfg.tAmbient;
  const tFerm = cfg.env === "fridge" ? 4 : cfg.env === "etuve" ? 27 : tRoom;
  const C = agent.C;

  // Dosage de l'agent de fermentation
  const fridgeBudget = 0.65;
  const dose0 = cfg.env === "fridge"
    ? (C * fridgeBudget) / (cfg.fridgeHours * rate(4))
    : C / (cfg.fermHours * rate(tFerm));
  const dosePct = clamp(dose0, agent.min, agent.max);
  if (Math.abs(dosePct - dose0) / dose0 > 0.02)
    warnings.push(`Le dosage idéal (${r1(dose0)} %) sort de la plage réaliste pour ${agent.name.toLowerCase()} : durée de pousse recalculée avec ${r1(dosePct)} %.`);
  const tMin = (budget: number, t: number) => ((C * budget) / (dosePct * rate(t))) * 60;

  let bulkMin = 0, proofMin = 0, fridgeMin = 0, temperMin = 0;
  if (cfg.env === "fridge") {
    fridgeMin = r0(tMin(fridgeBudget, 4));
    if (cfg.rises === 2) {
      bulkMin = clamp(round5(tMin(0.25, tRoom)), 30, 180);
      temperMin = clamp(round5(tMin(0.1, tRoom)), 30, 90);
    } else temperMin = clamp(round5(tMin(0.35, tRoom)), 45, 120);
    if (fridgeMin < 600 || fridgeMin > 1200)
      warnings.push(`Durée au froid de ${r1(fridgeMin / 60)} h : visez 12 à 18 h. Ajustez le temps de pousse ou l'agent.`);
  } else {
    const total = tMin(1, tFerm);
    if (cfg.rises === 2) {
      bulkMin = Math.max(30, round5(total * 0.65));
      proofMin = Math.max(20, round5(total * 0.35));
    } else proofMin = Math.max(30, round5(total));
  }
  if (cfg.env === "ambient" && tRoom < 17) warnings.push("Cuisine très fraîche : la pousse sera lente, envisagez l'étuve ou une eau chaude.");
  if (cfg.env === "ambient" && tRoom > 28) warnings.push("Cuisine très chaude : surveillez la pâte, elle peut pousser bien plus vite que prévu.");

  // Masses (pourcentages boulangers)
  const addinSum = addins.reduce((s, a) => s + a.pct, 0);
  const yeastPct = isYeast(cfg.agent) || pf ? dosePct : 0;
  const sumFactor = 1 + (hydBase + hydExtra) / 100 + (bread.salt + bread.fat + bread.sugar + addinSum + yeastPct) / 100;
  const totalDough = cfg.qty * cfg.unitWeight;
  const F = totalDough / sumFactor;
  const waterDough = (F * hydBase) / 100;
  const soakerWater = (F * hydExtra) / 100;
  const salt = (F * bread.salt) / 100;

  const ingredients: Ingredient[] = [];
  let finalFlour = F;
  let finalWater = waterDough;
  let finalSalt = salt;
  let prepMin = 0;
  const steps: Step[] = [];
  const alerts: Alert[] = [];
  const tags: string[] = [];
  let yeastEq: Recipe["yeastEq"] = null;
  let doseText = "";

  const flourLines = (grams: number, group: string, suffix = "") => {
    for (const f of flours) ingredients.push({ name: FLOURS[f.id].name + suffix, grams: r0((grams * f.pct) / 100), group });
  };

  // Levain
  if (levain) {
    const L = (dosePct / 100) * F;
    const stiff = cfg.agent === "levain_stiff";
    const lf = stiff ? (L * 2) / 3 : L / 2;
    const lw = stiff ? L / 3 : L / 2;
    finalFlour -= lf;
    finalWater -= lw;
    const base = cfg.agent === "levain_liquid" ? 5 : cfg.agent === "levain_stiff" ? 6 : 12;
    prepMin = clamp(round5((base / rate(tRoom)) * 60), 180, 960);
    const parts = (L * 1.08) / (cfg.agent === "levain_stiff" ? 4 : 11);
    if (cfg.agent === "levain_liquid") {
      ingredients.push({ name: "Levain mère liquide", grams: r1(parts), group: "Rafraîchi du levain" });
      ingredients.push({ name: "Farine (blanche)", grams: r0(parts * 5), group: "Rafraîchi du levain" });
      ingredients.push({ name: "Eau tiède", grams: r0(parts * 5), group: "Rafraîchi du levain" });
    } else if (cfg.agent === "levain_stiff") {
      ingredients.push({ name: "Levain dur", grams: r1(parts), group: "Rafraîchi du levain" });
      ingredients.push({ name: "Farine (blanche)", grams: r0(parts * 2), group: "Rafraîchi du levain" });
      ingredients.push({ name: "Eau tiède", grams: r0(parts * 1), group: "Rafraîchi du levain" });
    } else {
      const p = (L * 1.08) / 10;
      ingredients.push({ name: "Levain déshydraté (poudre)", grams: r1(p), group: "Rafraîchi du levain" });
      ingredients.push({ name: "Farine (blanche)", grams: r0(p * 4.5), group: "Rafraîchi du levain" });
      ingredients.push({ name: "Eau tiède", grams: r0(p * 4.5), group: "Rafraîchi du levain" });
    }
    ingredients.push({ name: `Levain prêt à l'emploi (${r1(dosePct)} % de la farine)`, grams: r0(L), group: "Pâte finale", note: "Doublé de volume, bulles en surface" });
    doseText = `${r0(L)} g de ${agent.name.toLowerCase()} (${r1(dosePct)} % de la farine)`;
    tags.push("Levain");
    steps.push({
      id: "levain", phase: "prep",
      title: "Rafraîchir le levain",
      detail: cfg.agent === "levain_dry"
        ? "Délayer la poudre dans l'eau tiède 30 min, ajouter la farine, mélanger, couvrir. Le levain doit doubler (peut demander 2 rafraîchis si la poudre est ancienne)."
        : "Mélanger levain mère, farine et eau tiède selon la liste. Couvrir sans serrer et laisser doubler de volume à la température de la cuisine.",
      durationMin: prepMin,
    });
  }

  // Pré-fermentation
  if (pf) {
    const pfFlour = (pf.flourPct / 100) * F;
    const pfWater = (pfFlour * pf.hyd) / 100;
    const pfSalt = (pf.saltPct / 100) * pfFlour;
    finalFlour -= pfFlour;
    finalWater -= pfWater;
    finalSalt -= pfSalt;
    const pfPct = clamp(pf.C / (cfg.pfHours * rate(tRoom)), 0.02, 1.5);
    const pfYeast = (pfPct / 100) * pfFlour;
    prepMin = cfg.pfHours * 60;
    flourLines(pfFlour, `Pré-ferment : ${pf.name}`);
    ingredients.push({ name: "Eau", grams: r0(pfWater), group: `Pré-ferment : ${pf.name}` });
    if (pfSalt > 0) ingredients.push({ name: "Sel", grams: r1(pfSalt), group: `Pré-ferment : ${pf.name}` });
    ingredients.push({ name: "Levure fraîche", grams: Math.round(pfYeast * 100) / 100, group: `Pré-ferment : ${pf.name}`, note: "Très peu : à diluer dans l'eau" });
    tags.push(pf.name[0].toUpperCase() + pf.name.slice(1));
    doseText = `${r0(pfFlour + pfWater)} g de ${pf.name} + ${Math.round(((dosePct / 100) * F) * 100) / 100} g de levure fraîche`;
    steps.push({
      id: "pf", phase: "prep",
      title: `Préparer la ${pf.name} (${cfg.pfHours} h avant)`,
      detail: `Mélanger ${r0(pfFlour)} g de farine, ${r0(pfWater)} g d'eau${pfSalt > 0 ? `, ${r1(pfSalt)} g de sel` : ""} et ${Math.round(pfYeast * 100) / 100} g de levure fraîche. Couvrir et laisser à ${tRoom} °C : la ${pf.name} doit être bien gonflée et bulleuse.`,
      durationMin: prepMin,
    });
  }

  // Levure
  if (isYeast(cfg.agent)) {
    const g = (dosePct / 100) * F;
    const fresh = cfg.agent === "fresh" ? g : cfg.agent === "active" ? g / 0.4 : g / 0.33;
    yeastEq = { fresh: Math.round(fresh * 100) / 100, active: Math.round(fresh * 0.4 * 100) / 100, instant: Math.round(fresh * 0.33 * 100) / 100 };
    doseText = `${Math.round(g * 100) / 100} g de ${agent.name.toLowerCase()} (${Math.round(dosePct * 100) / 100} % de la farine)`;
    tags.push("Levure");
  }

  // Température de l'eau
  const water = waterTemperature({
    tAmbient: cfg.tAmbient, tFlour: cfg.tFlour, waterMode: cfg.waterMode, mixer: cfg.mixer,
    withFerment: !!pf || levain,
  });

  // Pâte finale
  flourLines(finalFlour, "Pâte finale");
  ingredients.push({ name: "Eau", grams: r0(finalWater), group: "Pâte finale", note: `à ${water.temp} °C` });
  ingredients.push({ name: "Sel", grams: r1(finalSalt), group: "Pâte finale" });
  if (isYeast(cfg.agent) && yeastEq) {
    const g = cfg.agent === "fresh" ? yeastEq.fresh : cfg.agent === "active" ? yeastEq.active : yeastEq.instant;
    ingredients.push({
      name: agent.name, grams: g, group: "Pâte finale",
      note: cfg.agent === "active" ? "Réhydrater 10 min dans un peu d'eau tiède" : cfg.agent === "fresh" ? "Émietter dans l'eau" : "Mélanger à la farine",
    });
  }
  if (pf) {
    ingredients.push({ name: `Levure fraîche (pâte finale)`, grams: Math.round((dosePct / 100) * F * 100) / 100, group: "Pâte finale" });
    ingredients.push({ name: `${pf.name[0].toUpperCase() + pf.name.slice(1)} prêt(e)`, grams: r0((pf.flourPct / 100) * F * (1 + pf.hyd / 100)), group: "Pâte finale" });
  }
  if (bread.fat) ingredients.push({ name: "Beurre mou", grams: r0((F * bread.fat) / 100), group: "Pâte finale", note: "Incorporé en fin de pétrissage" });
  if (bread.sugar) ingredients.push({ name: "Sucre", grams: r0((F * bread.sugar) / 100), group: "Pâte finale" });
  const soakAdds = addins.filter((a) => ADDINS[a.id].absorb >= 0.2);
  for (const a of addins) ingredients.push({ name: ADDINS[a.id].name, grams: r0((F * a.pct) / 100), group: "Ajouts", note: ADDINS[a.id].prep });
  if (soakerWater > 0) ingredients.push({ name: "Eau de trempage des ajouts", grams: r0(soakerWater), group: "Ajouts", note: "Chaude, versée sur les ajouts à absorber" });

  // Cuisson
  const bake = computeBake(cfg);
  if (cfg.equip === "airfryer" && (cfg.unitWeight > 500 || cfg.shape === "baguette")) warnings.push("Format trop grand pour un air fryer standard.");
  if (cfg.equip === "cocotte" && ["baguette", "ficelle", "petit"].includes(cfg.shape)) warnings.push("La cocotte convient mal à ce format.");

  // ───── Étapes ─────
  const kneadMin = cfg.mixer === "robot" ? 10 : 15;
  const useAutolyse = bread.autolyse;
  if (useAutolyse) {
    steps.push({
      id: "autolyse", phase: "prep", title: "Autolyse", durationMin: 30, gesture: "autolyse",
      detail: `Mélanger les farines avec ${r0(finalWater)} g d'eau à ${water.temp} °C (sans sel, sans levure ni levain). Couvrir et laisser reposer : le gluten se forme tout seul.`,
    });
  }
  const mixList = [
    `${r1(finalSalt)} g de sel`,
    isYeast(cfg.agent) ? `la ${agent.name.toLowerCase()}` : levain ? `${r0((dosePct / 100) * F)} g de levain` : "la pré-fermentation et la levure",
  ];
  steps.push({
    id: "mix", phase: "prep", title: "Frasage et pétrissage", durationMin: kneadMin, gesture: "frasage",
    detail: `${useAutolyse ? "Ajouter" : `Mélanger les farines et ${r0(finalWater)} g d'eau à ${water.temp} °C, puis ajouter`} ${mixList.join(" et ")}. ${
      cfg.mixer === "robot" ? "Pétrir 4 min en 1ʳᵉ vitesse puis 6 min en 2ᵉ." : "Frasez 3 min puis pétrissez à la main jusqu'à une pâte lisse qui se décolle."
    }${bread.fat ? " Incorporer le beurre mou en fin de pétrissage." : ""}${addins.length ? " Incorporer les ajouts en fin de pétrissage, du bout des doigts." : ""} Température de pâte visée : ${water.target} °C.`,
  });

  if (cfg.rises === 2) {
    const maxRabat = Math.min(bread.rabats, Math.floor(bulkMin / 40));
    const segs = maxRabat + 1;
    const restEach = Math.max(10, round5((bulkMin - 3 * maxRabat) / segs));
    for (let i = 0; i <= maxRabat; i++) {
      steps.push({
        id: `bulk${i}`, phase: "bulk",
        title: i === 0 ? `Pointage en masse${maxRabat ? ` (${maxRabat} rabat${maxRabat > 1 ? "s" : ""})` : ""}` : `Pointage – repos ${i + 1}/${segs}`,
        durationMin: restEach,
        detail: i === 0 ? `Boule dans un grand bol huilé, filmé, à ${cfg.env === "etuve" ? "27 °C (étuve)" : `${tRoom} °C`}. La pâte doit gonfler d'environ 50 à 70 %.` : "Laisser reposer, bol filmé.",
      });
      if (i < maxRabat)
        steps.push({
          id: `rabat${i + 1}`, phase: "bulk", title: `Rabat ${i + 1}/${maxRabat}`, durationMin: 3, gesture: "rabat",
          detail: "Mains humides : étirer la pâte vers le haut et la replier sur elle-même, 4 côtés (stretch & fold). Remettre à pousser.",
        });
    }
  } else {
    steps.push({ id: "rest", phase: "bulk", title: "Repos de la pâte", durationMin: 15, detail: "Laisser la pâte se détendre dans le bol filmé avant la division." });
  }

  const n = cfg.qty;
  steps.push({
    id: "divide", phase: "shape", title: n > 1 ? `Division et boulage (${n} × ${cfg.unitWeight} g)` : "Boulage",
    durationMin: Math.min(20, 6 + r0(n * 1.5)), gesture: "boulage",
    detail: `Peser les pâtons à ${cfg.unitWeight} g, bouler délicatement en tendant la surface sans dégazer à l'excès.`,
  });
  steps.push({ id: "bench", phase: "shape", title: "Détente", durationMin: cfg.unitWeight > 400 ? 30 : 20, detail: "Pâtons couverts d'un linge, laisser se relâcher avant le façonnage." });
  steps.push({
    id: "shape", phase: "shape", title: `Façonnage : ${shape.name.toLowerCase()}`, durationMin: Math.min(25, 6 + n * 2), gesture: "faconnage",
    detail: shape.how,
  });

  if (cfg.env === "fridge") {
    steps.push({
      id: "fridge", phase: "proof", title: "Pousse lente au réfrigérateur (4 °C)", durationMin: fridgeMin,
      detail: "Placer les pâtons façonnés, filmés ou en sac, au frigo (4 °C). Ne pas ouvrir inutilement la porte.",
    });
    steps.push({
      id: "temper", phase: "proof", title: "Sortie du frigo : remise à température", durationMin: temperMin,
      detail: "Sortir les pâtons, laisser à température ambiante. Test du doigt : l'empreinte remonte lentement = prêt.",
    });
  } else {
    steps.push({
      id: "proof", phase: "proof", title: cfg.rises === 2 ? "Apprêt" : "Pousse", durationMin: proofMin,
      detail: `Laisser pousser ${cfg.env === "etuve" ? "à l'étuve (four éteint, lumière allumée, 26-28 °C)" : `à ${tRoom} °C`}. Test du doigt : l'empreinte doit remonter lentement.`,
    });
  }

  const cookLoad = cfg.equip === "cocotte"
    ? cfg.cocotteMode === "preheated"
      ? "Sortir la cocotte brûlante, déposer le pâton (papier cuisson), grigner, refermer et enfourner."
      : "Déposer le pâton grigné dans la cocotte froide sur papier cuisson, fermer, enfourner four froid puis allumer à la température indiquée."
    : cfg.equip === "airfryer"
      ? "Déposer le pâton grigné sur papier cuisson dans le panier préchauffé."
      : `Grigner et enfourner${cfg.steam ? ", verser 20 cl d'eau bouillante dans la lèchefrite" : ""}.`;
  steps.push({
    id: "score", phase: "bake", title: "Grignage et enfournement", durationMin: 5, gesture: "grignage",
    detail: `${cookLoad} ${shape.cut}`,
  });

  if (cfg.equip === "oven") {
    if (bake.steamMin > 0) {
      steps.push({ id: "bake1", phase: "bake", title: `Cuisson avec buée (${bake.temp} °C)`, durationMin: bake.steamMin, detail: "Ne pas ouvrir la porte : la buée assure le gonflement et une croûte brillante." });
      steps.push({ id: "bake2", phase: "bake", title: "Retirer la buée et finir la cuisson", durationMin: bake.minutes - bake.steamMin, detail: "Retirer la lèchefrite, entrouvrir la porte 10 s. Dorer jusqu'à belle couleur." });
    } else steps.push({ id: "bake1", phase: "bake", title: `Cuisson (${bake.temp} °C)`, durationMin: bake.minutes, detail: "Cuire jusqu'à belle coloration. Un pain cuit sonne creux sous la croûte." });
  } else if (cfg.equip === "cocotte") {
    steps.push({ id: "bake1", phase: "bake", title: `Cuisson couvercle fermé (${bake.temp} °C)`, durationMin: bake.lidMin, detail: "Le pain cuit à l'étouffée dans sa propre vapeur." });
    steps.push({ id: "bake2", phase: "bake", title: "Enlever le couvercle pour dorer", durationMin: bake.minutes - bake.lidMin, detail: "Retirer le couvercle avec des gants, finir la cuisson pour colorer la croûte." });
  } else {
    const half = r0(bake.minutes / 2);
    steps.push({ id: "bake1", phase: "bake", title: `Cuisson air fryer (${bake.temp} °C)`, durationMin: half, detail: "Panier non surchargé, pains espacés." });
    steps.push({ id: "bake2", phase: "bake", title: "Retourner le pain", durationMin: bake.minutes - half + (bake.batches - 1) * (bake.minutes + 3), detail: bake.batches > 1 ? "Retourner, finir la cuisson, puis enchaîner les fournées suivantes." : "Retourner le pain, finir la cuisson." });
  }
  steps.push({
    id: "cool", phase: "cool", title: "Resuyage sur grille", durationMin: bake.coolMin,
    detail: "Laisser le pain refroidir sur une grille : la vapeur s'échappe, la mie se fixe. Ne pas trancher trop tôt !",
  });
  steps.push({ id: "eat", phase: "cool", title: "Dégustation 🥖", durationMin: 0, detail: "Bon appétit ! Pensez à noter votre fournée dans le carnet de bord." });

  // ───── Alertes parallèles ─────
  if (bake.preheatMin > 0)
    alerts.push({
      id: "preheat", anchor: "score", leadMin: bake.preheatMin,
      title: cfg.equip === "airfryer" ? `Préchauffez l'air fryer à ${bake.temp} °C`
        : cfg.equip === "cocotte" ? `Allumez le four à ${bake.temp} °C avec la cocotte dedans`
        : `Allumez le four à ${bake.temp} °C maintenant`,
      detail: cfg.equip === "oven"
        ? `Préchauffage ${bake.preheatMin} min${cfg.surface !== "plate" ? ` avec ${cfg.surface === "stone" ? "la pierre" : "l'acier"}` : " avec la plaque"}${cfg.steam ? " et la lèchefrite au fond" : ""}.`
        : "Fermer le couvercle de la cocotte pendant la montée en température.",
    });
  if (cfg.equip === "cocotte" && cfg.cocotteMode === "cold")
    alerts.push({ id: "coldoven", anchor: "score", leadMin: 0, title: `Allumez le four à ${bake.temp} °C dès l'enfournement`, detail: "Démarrage à froid : le four monte avec la cocotte." });
  alerts.push({ id: "proofcheck", anchor: "score", leadMin: Math.min(10, Math.max(5, Math.floor((cfg.env === "fridge" ? temperMin : proofMin) / 2))), title: "Testez l'apprêt", detail: "Appuyez doucement du doigt : si l'empreinte remonte lentement, enfournez bientôt." });
  if (soakAdds.length)
    alerts.push({ id: "soak", anchor: useAutolyse ? "autolyse" : "mix", leadMin: 70, title: "Préparez le trempage des ajouts", detail: soakAdds.map((a) => ADDINS[a.id].prep).join(" ") });
  if (addins.length) {
    const other = addins.filter((a) => ADDINS[a.id].absorb < 0.2);
    if (other.length) alerts.push({ id: "prepadd", anchor: "mix", leadMin: 20, title: "Préparez vos ajouts", detail: other.map((a) => `${ADDINS[a.id].name} : ${ADDINS[a.id].prep}`).join(" ") });
  }

  const totalMin = steps.reduce((s, x) => s + x.durationMin, 0);
  return {
    totalDough, flourTotal: r0(F), hydRecommended, hydBase, hydExtra, blendHyd: r1(blendHydration(cfg)), saltPct: bread.salt,
    flourBlend: flours.map((f) => ({ id: f.id, name: FLOURS[f.id].name, pct: f.pct, grams: r0((F * f.pct) / 100) })),
    doseText, dosePct, yeastEq, ingredients, water,
    fermentation: { bulkMin, proofMin, fridgeMin, temperMin, prepMin, envTemp: tFerm },
    bake, steps, alerts, warnings, totalMin, tags, C,
  };
}

export function agentLabel(a: AgentId) {
  return AGENTS[a].name;
}
export { isPre };

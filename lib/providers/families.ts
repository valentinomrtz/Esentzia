// Taxonomía interna de familias olfativas (en español) y mapeos desde los proveedores.
// Módulo puro (sin dependencias): lo usan los esquemas Zod, los mapeos y la UI.
//
// En la base de datos `familia_olfativa` guarda el SLUG (p. ej. "amaderados"); la UI muestra
// la etiqueta con `familiaLabel()`. Las altas manuales pueden traer texto libre: se conserva
// tal cual (ver `familiaOlfativaSchema` en lib/schemas/familia.ts).

export const FAMILIAS = [
  { slug: "citricos", label: "Cítricos" },
  { slug: "frutales", label: "Frutales" },
  { slug: "verdes-aromaticos", label: "Verdes y aromáticos" },
  { slug: "florales", label: "Florales" },
  { slug: "florales-blancos", label: "Florales blancos" },
  { slug: "atalcados", label: "Atalcados" },
  { slug: "especiados", label: "Especiados" },
  { slug: "amaderados", label: "Amaderados" },
  { slug: "cuero-ahumados", label: "Cuero y ahumados" },
  { slug: "ambar-orientales", label: "Ámbar y orientales" },
  { slug: "gourmand", label: "Gourmand" },
  { slug: "almizclados", label: "Almizclados" },
  { slug: "acuaticos-minerales", label: "Acuáticos y minerales" },
  { slug: "oud", label: "Oud" },
] as const;

export type FamiliaSlug = (typeof FAMILIAS)[number]["slug"];

export const FAMILIA_SLUGS = FAMILIAS.map((f) => f.slug) as readonly FamiliaSlug[];

const SLUG_SET: ReadonlySet<string> = new Set(FAMILIA_SLUGS);

export function isFamiliaSlug(value: unknown): value is FamiliaSlug {
  return typeof value === "string" && SLUG_SET.has(value);
}

/** Minúsculas, sin tildes, sin espacios extremos ni dobles; "&" y "y" equivalen. */
export function normalizeKey(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " y ")
    .replace(/[\s_-]+/g, " ")
    .trim();
}

const BY_LABEL = new Map<string, FamiliaSlug>(
  FAMILIAS.flatMap((f) => [
    [normalizeKey(f.label), f.slug],
    [normalizeKey(f.slug), f.slug],
  ]),
);

/** Slug si el texto es un slug o una etiqueta conocida (sin distinguir tildes ni mayúsculas). */
export function familiaFromText(text: string | null | undefined): FamiliaSlug | null {
  if (!text) return null;
  return BY_LABEL.get(normalizeKey(text)) ?? null;
}

/** Etiqueta para mostrar: la de la taxonomía si es un slug conocido; si no, el texto tal cual. */
export function familiaLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  return FAMILIAS.find((f) => f.slug === value)?.label ?? value;
}

// ---------------------------------------------------------------------------
// Scento: 14 familias (inglés) → taxonomía interna, una a una.
// ---------------------------------------------------------------------------

export const SCENTO_FAMILIAS = {
  "Sunlit Citrus": "citricos",
  "Orchard Fruit": "frutales",
  "Green Leaf": "verdes-aromaticos",
  "Petal Garden": "florales",
  "White Bloom": "florales-blancos",
  "Powder Veil": "atalcados",
  "Spice Route": "especiados",
  "Wood & Root": "amaderados",
  "Smoke & Leather": "cuero-ahumados",
  "Amber & Resin": "ambar-orientales",
  "Velvet Sweet": "gourmand",
  "Skin Musk": "almizclados",
  "Salt & Mineral": "acuaticos-minerales",
  "Oud Court": "oud",
} as const satisfies Record<string, FamiliaSlug>;

const SCENTO_BY_KEY = new Map<string, FamiliaSlug>(
  Object.entries(SCENTO_FAMILIAS).map(([k, v]) => [normalizeKey(k), v]),
);

/** Familia de Scento → slug interno, o null si es desconocida. */
export function familiaFromScento(family: string | null | undefined): FamiliaSlug | null {
  if (!family) return null;
  return SCENTO_BY_KEY.get(normalizeKey(family)) ?? null;
}

// ---------------------------------------------------------------------------
// Fragella: heurística por acordes ("Main Accords", estilo Fragrantica).
// Se toma el acorde más fuerte que tenga familia; "fresh" es genérico y solo cuenta
// si ningún otro acorde mapea.
// ---------------------------------------------------------------------------

export const ACORDE_FAMILIA: Readonly<Record<string, FamiliaSlug>> = {
  citrus: "citricos",
  fruity: "frutales",
  tropical: "frutales",
  cherry: "frutales",
  green: "verdes-aromaticos",
  aromatic: "verdes-aromaticos",
  herbal: "verdes-aromaticos",
  lavender: "verdes-aromaticos",
  floral: "florales",
  rose: "florales",
  violet: "florales",
  "yellow floral": "florales",
  "white floral": "florales-blancos",
  tuberose: "florales-blancos",
  powdery: "atalcados",
  iris: "atalcados",
  "warm spicy": "especiados",
  "fresh spicy": "especiados",
  "soft spicy": "especiados",
  cinnamon: "especiados",
  woody: "amaderados",
  earthy: "amaderados",
  mossy: "amaderados",
  patchouli: "amaderados",
  leather: "cuero-ahumados",
  smoky: "cuero-ahumados",
  tobacco: "cuero-ahumados",
  amber: "ambar-orientales",
  balsamic: "ambar-orientales",
  oriental: "ambar-orientales",
  incense: "ambar-orientales",
  resinous: "ambar-orientales",
  sweet: "gourmand",
  vanilla: "gourmand",
  caramel: "gourmand",
  chocolate: "gourmand",
  honey: "gourmand",
  coffee: "gourmand",
  almond: "gourmand",
  nutty: "gourmand",
  lactonic: "gourmand",
  musky: "almizclados",
  animalic: "almizclados",
  aquatic: "acuaticos-minerales",
  marine: "acuaticos-minerales",
  ozonic: "acuaticos-minerales",
  salty: "acuaticos-minerales",
  mineral: "acuaticos-minerales",
  metallic: "acuaticos-minerales",
  oud: "oud",
};

const ACORDES_GENERICOS: Readonly<Record<string, FamiliaSlug>> = { fresh: "citricos" };

/**
 * Familia a partir de acordes ordenados de más a menos fuertes.
 * Devuelve la del primer acorde reconocido; null si ninguno mapea.
 */
export function familiaFromAcordes(acordes: readonly string[]): FamiliaSlug | null {
  const keys = acordes.map(normalizeKey);
  for (const k of keys) {
    const f = ACORDE_FAMILIA[k];
    if (f) return f;
  }
  for (const k of keys) {
    const f = ACORDES_GENERICOS[k];
    if (f) return f;
  }
  return null;
}

// Catálogo estático de perfumes conocidos y a la venta, por familia olfativa. Es el respaldo
// por reglas de las sugerencias de huecos cuando la IA no está disponible. Los precios son
// orientativos (≈ 100 ml); la verificación en el proveedor de datos sigue aplicándose después.
import type { FamiliaSlug } from "@/lib/providers/families";
import type { Sugerencia } from "./schemas";

export type EntradaCatalogo = Pick<
  Sugerencia,
  "marca" | "nombre" | "notas_clave" | "tipo" | "intensidad" | "presupuesto_estimado_eur"
>;

type Fila = [
  marca: string,
  nombre: string,
  notas: string[],
  tipo: "diseñador" | "nicho",
  intensidad: "fresco" | "medio" | "denso",
  min: number,
  max: number,
];

const f = ([marca, nombre, notas_clave, tipo, intensidad, min, max]: Fila): EntradaCatalogo => ({
  marca,
  nombre,
  notas_clave,
  tipo,
  intensidad,
  presupuesto_estimado_eur: { min, max },
});

const FILAS: Record<FamiliaSlug, Fila[]> = {
  citricos: [
    [
      "Acqua di Parma",
      "Arancia di Capri",
      ["naranja", "mandarina", "caramelo"],
      "diseñador",
      "fresco",
      90,
      130,
    ],
    [
      "Hermès",
      "Un Jardin sur le Nil",
      ["pomelo", "mango verde", "loto"],
      "diseñador",
      "fresco",
      90,
      130,
    ],
    ["Dior", "Eau Sauvage", ["limón", "bergamota", "vetiver"], "diseñador", "fresco", 80, 120],
    ["Acqua di Parma", "Colonia", ["limón", "naranja", "lavanda"], "diseñador", "fresco", 100, 150],
  ],
  frutales: [
    ["Tom Ford", "Bitter Peach", ["melocotón", "ron", "cardamomo"], "nicho", "denso", 250, 340],
    ["Creed", "Aventus", ["piña", "abedul", "almizcle"], "nicho", "medio", 280, 400],
    ["Parfums de Marly", "Layton", ["manzana", "vainilla", "lavanda"], "nicho", "medio", 190, 260],
    ["Lancôme", "La Vie est Belle", ["pera", "iris", "vainilla"], "diseñador", "medio", 90, 130],
    ["Initio", "Side Effect", ["ron", "vainilla", "canela"], "nicho", "denso", 240, 320],
  ],
  "verdes-aromaticos": [
    ["Dior", "Fahrenheit", ["lavanda", "cuero", "violeta"], "diseñador", "medio", 80, 120],
    ["Guerlain", "Habit Rouge", ["lavanda", "vainilla", "cuero"], "diseñador", "medio", 80, 120],
    [
      "Diptyque",
      "Philosykos",
      ["higuera", "hoja de higuera", "cedro"],
      "nicho",
      "fresco",
      130,
      170,
    ],
    ["Le Labo", "Santal 33", ["sándalo", "cardamomo", "cuero"], "nicho", "medio", 230, 300],
  ],
  florales: [
    ["Lancôme", "Idôle", ["rosa", "jazmín", "almizcle blanco"], "diseñador", "medio", 90, 130],
    ["Chloé", "Chloé Eau de Parfum", ["rosa", "peonía", "lichi"], "diseñador", "medio", 90, 130],
    [
      "Gucci",
      "Flora Gorgeous Gardenia",
      ["gardenia", "jazmín", "pera"],
      "diseñador",
      "medio",
      90,
      130,
    ],
    ["Dior", "J'adore", ["ylang-ylang", "rosa", "jazmín"], "diseñador", "medio", 100, 150],
    [
      "Frédéric Malle",
      "Portrait of a Lady",
      ["rosa", "pachuli", "incienso"],
      "nicho",
      "denso",
      280,
      380,
    ],
  ],
  "florales-blancos": [
    ["Gucci", "Bloom", ["tuberosa", "jazmín", "madreselva"], "diseñador", "medio", 80, 120],
    ["Tom Ford", "Jasmin Rouge", ["jazmín", "pimienta", "azafrán"], "nicho", "denso", 220, 300],
    [
      "Frédéric Malle",
      "Carnal Flower",
      ["tuberosa", "coco", "alcanfor"],
      "nicho",
      "denso",
      280,
      380,
    ],
    [
      "Dior",
      "Hypnotic Poison Eau Sensuelle",
      ["jazmín", "almizcle", "sándalo"],
      "diseñador",
      "medio",
      90,
      130,
    ],
  ],
  atalcados: [
    ["Dior", "Dior Homme Intense", ["iris", "ámbar", "pera"], "diseñador", "medio", 100, 140],
    ["Prada", "L'Homme", ["iris", "ámbar", "neroli"], "diseñador", "medio", 90, 130],
    ["Guerlain", "L'Heure Bleue", ["iris", "violeta", "anís"], "diseñador", "medio", 90, 140],
    ["Givenchy", "L'Interdit", ["azahar", "tuberosa", "vetiver"], "diseñador", "medio", 90, 130],
  ],
  especiados: [
    ["Hermès", "Terre d'Hermès", ["naranja", "pimienta", "vetiver"], "diseñador", "medio", 80, 120],
    [
      "Tom Ford",
      "Noir Extreme",
      ["cardamomo", "vainilla", "ámbar"],
      "diseñador",
      "denso",
      120,
      170,
    ],
    ["Parfums de Marly", "Herod", ["canela", "tabaco", "vainilla"], "nicho", "denso", 200, 270],
    ["Initio", "Oud for Greatness", ["azafrán", "oud", "almizcle"], "nicho", "denso", 240, 320],
  ],
  amaderados: [
    ["Dior", "Sauvage Elixir", ["canela", "lavanda", "regaliz"], "diseñador", "denso", 110, 160],
    ["Byredo", "Gypsy Water", ["pino", "sándalo", "vainilla"], "nicho", "medio", 190, 250],
    ["Le Labo", "Another 13", ["ambroxan", "almizcle", "musgo"], "nicho", "medio", 230, 320],
    ["Diptyque", "Tam Dao", ["sándalo", "cedro", "ciprés"], "nicho", "medio", 130, 180],
  ],
  "cuero-ahumados": [
    [
      "Tom Ford",
      "Tuscan Leather",
      ["cuero", "frambuesa", "azafrán"],
      "diseñador",
      "denso",
      200,
      280,
    ],
    [
      "Tom Ford",
      "Ombré Leather",
      ["cuero", "cardamomo", "pachuli"],
      "diseñador",
      "denso",
      100,
      150,
    ],
    [
      "Comme des Garçons",
      "Wonderwood",
      ["cedro", "pimienta", "madera ahumada"],
      "nicho",
      "medio",
      90,
      140,
    ],
    [
      "Maison Margiela",
      "Replica By the Fireplace",
      ["castaña", "humo", "vainilla"],
      "diseñador",
      "medio",
      100,
      140,
    ],
  ],
  "ambar-orientales": [
    ["Guerlain", "Shalimar", ["bergamota", "vainilla", "incienso"], "diseñador", "denso", 90, 140],
    ["Yves Saint Laurent", "Opium", ["especias", "ámbar", "mirra"], "diseñador", "denso", 90, 140],
    [
      "Maison Francis Kurkdjian",
      "Baccarat Rouge 540",
      ["azafrán", "jazmín", "ámbar"],
      "nicho",
      "denso",
      230,
      330,
    ],
  ],
  gourmand: [
    ["Mugler", "Angel", ["pachuli", "caramelo", "chocolate"], "diseñador", "denso", 90, 140],
    [
      "Yves Saint Laurent",
      "Black Opium",
      ["café", "vainilla", "flor de azahar"],
      "diseñador",
      "denso",
      90,
      130,
    ],
    [
      "Tom Ford",
      "Tobacco Vanille",
      ["tabaco", "vainilla", "cacao"],
      "diseñador",
      "denso",
      230,
      320,
    ],
    [
      "Maison Margiela",
      "Replica Jazz Club",
      ["ron", "tabaco", "vainilla"],
      "diseñador",
      "medio",
      100,
      140,
    ],
    ["Kilian", "Angels' Share", ["coñac", "canela", "praliné"], "nicho", "denso", 250, 340],
  ],
  almizclados: [
    [
      "Narciso Rodriguez",
      "For Her",
      ["almizcle", "ámbar", "pachuli"],
      "diseñador",
      "medio",
      90,
      140,
    ],
    ["Juliette Has a Gun", "Not a Perfume", ["ambroxan", "almizcle"], "nicho", "fresco", 90, 130],
    ["Byredo", "Blanche", ["almizcle", "rosa", "peonía"], "nicho", "fresco", 190, 250],
  ],
  "acuaticos-minerales": [
    [
      "Giorgio Armani",
      "Acqua di Giò",
      ["notas marinas", "bergamota", "romero"],
      "diseñador",
      "fresco",
      70,
      110,
    ],
    [
      "Issey Miyake",
      "L'Eau d'Issey Pour Homme",
      ["yuzu", "loto", "ozono"],
      "diseñador",
      "fresco",
      60,
      95,
    ],
    [
      "Maison Margiela",
      "Replica Sailing Day",
      ["notas marinas", "sal", "jazmín"],
      "diseñador",
      "fresco",
      100,
      140,
    ],
  ],
  oud: [
    ["Maison Francis Kurkdjian", "Oud", ["oud", "azafrán", "pachulí"], "nicho", "denso", 220, 300],
    ["Mancera", "Red Tobacco", ["tabaco", "oud", "canela"], "nicho", "denso", 90, 140],
    ["Tom Ford", "Oud Wood", ["oud", "sándalo", "cardamomo"], "diseñador", "denso", 230, 330],
    [
      "Maison Francis Kurkdjian",
      "Oud Satin Mood",
      ["oud", "rosa", "vainilla"],
      "nicho",
      "denso",
      280,
      380,
    ],
  ],
};

export const CATALOGO: Readonly<Record<FamiliaSlug, readonly EntradaCatalogo[]>> =
  Object.fromEntries(Object.entries(FILAS).map(([slug, filas]) => [slug, filas.map(f)])) as Record<
    FamiliaSlug,
    EntradaCatalogo[]
  >;

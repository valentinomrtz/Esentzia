// Comprueba cada entrada de CATALOGO (lib/ai/gaps/catalogo.ts) contra Scento y cuenta las
// entradas por familia. Sale con 1 si alguna entrada no se encuentra o si alguna familia tiene
// menos de 5 entradas. Uso: `npm run check:catalogo` (requiere --conditions=react-server).
import { CATALOGO, type EntradaCatalogo } from "../lib/ai/gaps/catalogo";
import { verificarSugerencias } from "../lib/ai/gaps/verify";
import type { Sugerencia } from "../lib/ai/gaps/schemas";
import { FAMILIAS } from "../lib/providers/families";
import { getProvider } from "../lib/providers";

const MIN_POR_FAMILIA = 5;

async function main(): Promise<number> {
  const scento = getProvider("scento");
  const search = (query: string) => scento.search(query);
  let faltan = 0;
  let familiasCortas = 0;

  for (const { slug, label } of FAMILIAS) {
    const entradas: readonly EntradaCatalogo[] = CATALOGO[slug];
    const sugerencias = entradas.map((e): Sugerencia => ({
      ...e,
      por_que_encaja: "",
      ocasiones_historial: [],
    }));
    // Un lote por familia: el presupuesto de búsquedas de verificarSugerencias es por lote.
    const lote = await verificarSugerencias(sugerencias, search, {
      concurrencia: 3,
      maxBusquedas: 16 + entradas.length * 2,
    });

    let encontradas = 0;
    console.log(`\n${label} (${slug})`);
    lote.resultados.forEach((r, i) => {
      const e = entradas[i]!;
      const nombre = `${e.marca} ${e.nombre}`;
      if (r.estado === "verificada") {
        encontradas++;
        console.log(`  OK     ${nombre} -> ${r.sugerencia.marca} ${r.sugerencia.nombre}`);
      } else {
        faltan++;
        console.log(`  FALTA  ${nombre} (${r.estado})`);
      }
    });

    const cuenta = `${entradas.length} entradas, ${encontradas} OK`;
    const corta = entradas.length < MIN_POR_FAMILIA;
    if (corta) familiasCortas++;
    console.log(`  Recuento: ${cuenta}${corta ? ` · MENOS DE ${MIN_POR_FAMILIA}` : ""}`);
  }

  console.log(
    `\nResumen: ${faltan} entradas no encontradas, ${familiasCortas} familias con menos de ${MIN_POR_FAMILIA}.`,
  );
  return faltan > 0 || familiasCortas > 0 ? 1 : 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  },
);

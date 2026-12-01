export const TEMAS = ["sistema", "claro", "oscuro"] as const;
export type Tema = (typeof TEMAS)[number];

export const CLAVE_TEMA = "esentzia-tema";
/** Color de la barra del navegador (= --background de cada modo). */
export const COLOR_BARRA = { claro: "#faf7f2", oscuro: "#0f0d0b" } as const;

export function esTema(v: unknown): v is Tema {
  return v === "claro" || v === "oscuro" || v === "sistema";
}

/** Tema que se aplica de verdad (resuelve "sistema" con la preferencia del SO). */
export function resolverTema(tema: Tema, sistemaOscuro: boolean): "claro" | "oscuro" {
  return tema === "sistema" ? (sistemaOscuro ? "oscuro" : "claro") : tema;
}

/** Siguiente opción del ciclo sistema -> claro -> oscuro -> sistema. */
export function siguienteTema(tema: Tema): Tema {
  return TEMAS[(TEMAS.indexOf(tema) + 1) % TEMAS.length] ?? "sistema";
}

/**
 * Script inline para <head>: aplica la clase `dark` y el color de la barra antes del primer pintado.
 * Es una cadena constante (estático: compatible con cacheComponents/PPR). Debe reflejar `resolverTema`.
 */
export const SCRIPT_TEMA = `(function(){try{var t=null;try{t=localStorage.getItem(${JSON.stringify(CLAVE_TEMA)})}catch(e){}var o=t==="oscuro"||((t!=="claro")&&window.matchMedia("(prefers-color-scheme: dark)").matches);var d=document.documentElement;d.classList.toggle("dark",o);d.style.colorScheme=o?"dark":"light";var c=o?${JSON.stringify(COLOR_BARRA.oscuro)}:${JSON.stringify(COLOR_BARRA.claro)};document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute("content",c)})}catch(e){}})();`;

/** Aplica el tema en el documento (cliente). */
export function aplicarTema(tema: Tema) {
  const oscuro =
    resolverTema(tema, window.matchMedia("(prefers-color-scheme: dark)").matches) === "oscuro";
  const el = document.documentElement;
  el.classList.toggle("dark", oscuro);
  el.style.colorScheme = oscuro ? "dark" : "light";
  const color = oscuro ? COLOR_BARRA.oscuro : COLOR_BARRA.claro;
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => m.setAttribute("content", color));
}

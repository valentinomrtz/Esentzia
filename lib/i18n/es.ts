import { esApp } from "./app";
import { esMarca } from "./marca";
import { esNav } from "./nav";
import { esInicio } from "./inicio";
import { esRecomendador } from "./recomendador";
import { esColeccion } from "./coleccion";
import { esFicha } from "./ficha";
import { esEditar } from "./editar";
import { esFormulario } from "./formulario";
import { esEnums } from "./enums";
import { esCreditos } from "./creditos";
import { esRegistrar } from "./registrar";
import { esHuecos } from "./huecos";
import { esDeseos } from "./deseos";
import { esAuth } from "./auth";
import { esEstados } from "./estados";
import { esComun } from "./comun";
import { esImagenes } from "./imagenes";
import { esNuevo } from "./nuevo";
import { esEstilo } from "./estilo";
import { esUso } from "./uso";
import { esLista } from "./lista";
import { esEstadisticas } from "./estadisticas";
import { esPwa } from "./pwa";
import { esAjustes } from "./ajustes";
import { esExportar } from "./exportar";
import { esCompartido } from "./compartido";

/** Cadenas de la interfaz (español). Centralizadas para poder internacionalizar después. */
export const es = {
  app: esApp,
  marca: esMarca,
  nav: esNav,
  inicio: esInicio,
  recomendador: esRecomendador,
  coleccion: esColeccion,
  ficha: esFicha,
  editar: esEditar,
  formulario: esFormulario,
  enums: esEnums,
  creditos: esCreditos,
  registrar: esRegistrar,
  huecos: esHuecos,
  deseos: esDeseos,
  auth: esAuth,
  estados: esEstados,
  comun: esComun,
  imagenes: esImagenes,
  nuevo: esNuevo,
  estilo: esEstilo,
  uso: esUso,
  lista: esLista,
  estadisticas: esEstadisticas,
  pwa: esPwa,
  ajustes: esAjustes,
  exportar: esExportar,
  compartido: esCompartido,
} as const;

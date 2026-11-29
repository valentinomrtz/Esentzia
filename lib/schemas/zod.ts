// Punto único de importación de Zod para los contratos: activa los mensajes en español
// por defecto. Los esquemas importan `z` desde aquí para garantizar la configuración.
import { z } from "zod";

z.config(z.locales.es());

export { z };

<div align="center">

# 🧴 Esentzia

### Tu colección de perfumes, con criterio propio.

**Dile a Esentzia a dónde vas. Ella sabe qué ponerte.**

![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Claude](https://img.shields.io/badge/IA-Claude-D97757)
![PWA](https://img.shields.io/badge/PWA-instalable-5A0FC8?logo=pwa&logoColor=white)
![Estado](https://img.shields.io/badge/estado-en_desarrollo-C9A24B)

</div>

---

## ✨ La idea

Abres el cajón. Tienes diez perfumes. Hay una cena importante, un día de calor o una cita informal en una terraza… y acabas poniéndote siempre el mismo.

**Esentzia** convierte tu colección en un asistente personal. No te propone perfumes al azar: te ayuda a elegir bien entre **los que ya tienes**, te explica por qué, y te dice qué te falta para que tu colección cubra todas las ocasiones de tu vida.

Escribes la situación con tus palabras. Esentzia hace el resto.

> *"Cena formal en otoño, noche fresca."*
> *"Cita informal en una terraza, en mayo, de noche."*
> *"Reunión importante, mucho calor."*

---

## 🎯 Por qué es diferente

| Una app de perfumes normal | Esentzia |
| --- | --- |
| Te enseña un catálogo enorme de perfumes que no tienes | Trabaja solo con **tu** colección |
| Reseñas de desconocidos | Tus valoraciones, tus notas y lo que **de verdad** te funcionó |
| Recomendaciones genéricas | Recomendaciones por **ocasión, estación y momento del día** |
| Se queda en descubrir y comprar | Te ayuda a **elegir mejor** y a comprar solo lo que te falta |
| Olvida lo que te pusiste | **Aprende** de tu historial de usos |

---

## 🔮 Cómo funciona

```mermaid
flowchart LR
    A[🧴 Registras tu perfume] --> B[📚 Esentzia trae notas, acordes y familia]
    B --> C[🖼️ Guardas imagen, valoración y notas personales]
    C --> D[💬 Describes la ocasión]
    D --> E[✨ Recomendación con justificación]
    E --> F[📅 Registras lo que te pusiste]
    F --> G[🧠 Esentzia aprende de ti]
    G --> D
```

1. **Registra.** Busca un perfume por nombre y Esentzia trae su marca, sus notas de salida, corazón y fondo, y su familia olfativa. Si no existe, lo creas a mano. Añade la foto del frasco, tu valoración y tus notas.
2. **Pregunta.** Escribe la situación en lenguaje natural.
3. **Elige.** Recibe de dos a cuatro opciones de tu propia colección, cada una con su justificación basada en notas, acordes y en lo que tú mismo opinas de ese perfume. Y siempre una elección destacada.
4. **Aprende.** Anota qué te pusiste y cómo fue. Con el tiempo, las recomendaciones se afinan.

---

## 🌟 Funciones

### 🗂️ Tu colección, bonita y ordenada
Vista en cuadrícula o en lista, con la imagen de cada frasco. Filtra por familia olfativa, estación, ocasión o valoración. Edita, archiva y lleva el control de cuánto te queda en cada frasco.

### 🔬 Ficha de cada perfume
Pirámide olfativa visual (salida, corazón, fondo), acordes, concentración y tus datos personales: longevidad percibida, proyección, etiquetas de estación, momento del día y ocasión.

### 🎩 El recomendador por ocasión
El corazón de Esentzia. Combina los datos objetivos del perfume con **tus impresiones personales** y tu historial, y te dice cuál ponerte y por qué. Si nada de tu colección encaja, te lo dice con honestidad en lugar de forzar una respuesta.

### 📅 Historial de usos
Registra en segundos qué te pusiste, en qué ocasión y qué tal fue. Ese historial alimenta las recomendaciones y te enseña lo que de verdad funciona.

### 🧭 Análisis de huecos
Esentzia revisa las familias de tu colección y detecta lo que falta. Primero te sugiere **qué familia** te hace falta y por qué, usando tus propias ocasiones. Después te propone **perfumes concretos** dentro de esa familia, con filtros de presupuesto, diseñador o nicho e intensidad.

### 🛍️ De la sugerencia a la compra
Cada perfume sugerido lleva botones que abren una búsqueda ya montada en tiendas como Amazon, Notino o Sephora, para comparar precios de un vistazo. Y una lista de deseos para guardar los candidatos.

### 📱 Una app en tu bolsillo
Es una **PWA**: la abres desde el navegador del móvil, la añades a la pantalla de inicio y se comporta como una app nativa, con tu colección disponible incluso sin conexión.

---

## 💬 Un ejemplo

> **Tú:** *Cena formal en otoño, noche fresca.*
>
> **Esentzia:**
> **1. Tu amaderado de fondo cálido** · *Encaje: muy alto*
> Sus notas de madera y resina funcionan con el frío y aguantan toda la noche. Además, tú mismo lo valoraste con un 5 y anotaste que "da seriedad sin pesar".
>
> **2. Tu oriental especiado** · *Encaje: alto*
> Perfecto para otoño, aunque cuidado: lo marcaste como potente, así que conviene usar pocos pulverizadores en un espacio cerrado.
>
> **Mi elección:** el primero. Es el que mejor te ha funcionado en cenas parecidas.

*Ejemplo ilustrativo del formato de las respuestas.*

---

## 🧱 Hecho con

- **Next.js** (App Router) y **TypeScript** estricto
- **Tailwind CSS** y **shadcn/ui**, con un diseño sobrio y elegante pensado para el móvil
- **Supabase**: base de datos Postgres, autenticación por enlace mágico, almacenamiento de imágenes y seguridad a nivel de fila
- **Claude** (Anthropic) para las recomendaciones, siempre llamado desde el servidor
- **Zod** para validar todo lo que entra y todo lo que devuelve la IA
- **Vercel** para el despliegue

---

## 🔒 Principios

- **Tus datos son tuyos.** Cada fila pertenece a un usuario y solo ese usuario puede leerla, gracias a la seguridad a nivel de fila de Supabase.
- **Ninguna clave en el navegador.** Las claves de la IA y de los proveedores viven solo en el servidor.
- **Datos obtenidos de forma legítima.** Las notas y las imágenes vienen de APIs permitidas o las subes tú. Esentzia no hace scraping de sitios que lo prohíben.
- **Honestidad ante todo.** Si tu colección no tiene nada adecuado para una ocasión, la app te lo dirá y te sugerirá qué te falta.

---

## 🗺️ Estado del proyecto

Esentzia está **en desarrollo activo**. Hoja de ruta:

- [ ] **Fase 1: Base.** Proyecto, sistema de diseño, base de datos con seguridad y acceso
- [ ] **Fase 2: Colección.** Búsqueda, alta de perfumes, imágenes y vista de colección
- [ ] **Fase 3: Recomendador.** Recomendaciones por ocasión con IA
- [ ] **Fase 4: Uso y deseos.** Historial de usos y lista de deseos con botones de compra
- [ ] **Fase 5: Huecos.** Análisis de familias y sugerencias de perfumes concretos
- [ ] **Fase 6: Pulido.** Instalación como PWA, modo sin conexión, estadísticas y rendimiento

---

<div align="center">

Hecho con cariño (y bastante nariz) por [@valentinomrtz](https://github.com/valentinomrtz)

*Porque elegir perfume debería ser tan agradable como llevarlo.*

</div>

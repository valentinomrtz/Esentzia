"use client";

import { BellRing, Loader2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { getVapidPublicKey } from "@/lib/env";
import { esAjustes as t } from "@/lib/i18n/ajustes";
import { base64UrlToUint8Array, soportePush } from "@/lib/push/client";
import { cn } from "@/lib/utils";
import { borrarSuscripcion, enviarPrueba, guardarSuscripcion } from "./actions";

type Estado =
  | { tipo: "cargando" }
  | { tipo: "no_disponible"; motivo: string }
  | { tipo: "listo"; reg: ServiceWorkerRegistration; sub: PushSubscription | null };

type Aviso = { texto: string; error: boolean } | null;

async function detectar(): Promise<Estado> {
  const nav = navigator as Navigator & { standalone?: boolean };
  const soporte = soportePush({
    userAgent: nav.userAgent,
    maxTouchPoints: nav.maxTouchPoints ?? 0,
    standalone: window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true,
    tieneServiceWorker: "serviceWorker" in nav,
    tienePushManager: "PushManager" in window,
    tieneNotification: "Notification" in window,
  });
  if (soporte === "ios_sin_instalar") return { tipo: "no_disponible", motivo: t.iosInstalar };
  if (soporte === "no_soportado") return { tipo: "no_disponible", motivo: t.noSoportado };
  if (!getVapidPublicKey()) return { tipo: "no_disponible", motivo: t.noConfigurado };
  // En la primera visita el registro puede ir por detrás: se espera un poco a `ready`.
  const reg =
    (await nav.serviceWorker.getRegistration()) ??
    (await Promise.race([
      nav.serviceWorker.ready,
      new Promise<undefined>((r) => setTimeout(() => r(undefined), 3000)),
    ]));
  if (!reg) return { tipo: "no_disponible", motivo: t.sinServiceWorker };
  const sub = await reg.pushManager.getSubscription();
  return { tipo: "listo", reg, sub };
}

async function suscribir(reg: ServiceWorkerRegistration, clave: string) {
  const opciones = { userVisibleOnly: true, applicationServerKey: base64UrlToUint8Array(clave) };
  try {
    return await reg.pushManager.subscribe(opciones);
  } catch (e) {
    // Una suscripción previa con otra clave VAPID impide suscribirse: se anula y se reintenta.
    const previa = await reg.pushManager.getSubscription();
    if (!previa) throw e;
    await previa.unsubscribe();
    return reg.pushManager.subscribe(opciones);
  }
}

export function RecordatorioPush() {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  const [aviso, setAviso] = useState<Aviso>(null);
  const [pendiente, startTransition] = useTransition();
  const [accion, setAccion] = useState<"activar" | "desactivar" | "prueba" | null>(null);

  useEffect(() => {
    let vivo = true;
    detectar()
      .catch((): Estado => ({ tipo: "no_disponible", motivo: t.noSoportado }))
      .then((e) => {
        if (vivo) setEstado(e);
      });
    return () => {
      vivo = false;
    };
  }, []);

  const activo = estado.tipo === "listo" && estado.sub !== null;

  function alternar() {
    if (estado.tipo !== "listo") return;
    const { reg, sub } = estado;
    setAviso(null);
    setAccion(sub ? "desactivar" : "activar");
    startTransition(async () => {
      if (sub) {
        const endpoint = sub.endpoint;
        try {
          await sub.unsubscribe();
        } catch {
          /* aunque falle en el navegador, se borra en el servidor */
        }
        const r = await borrarSuscripcion(endpoint);
        setEstado({ tipo: "listo", reg, sub: null });
        setAviso(r.ok ? { texto: t.desactivado, error: false } : { texto: r.message, error: true });
        return;
      }

      const clave = getVapidPublicKey();
      if (!clave) return setAviso({ texto: t.noConfigurado, error: true });
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") return setAviso({ texto: t.permisoDenegado, error: true });

      let nueva: PushSubscription;
      try {
        nueva = await suscribir(reg, clave);
      } catch {
        return setAviso({ texto: t.errorGuardar, error: true });
      }
      const r = await guardarSuscripcion(nueva.toJSON());
      if (!r.ok) {
        await nueva.unsubscribe().catch(() => false);
        return setAviso({ texto: r.message, error: true });
      }
      setEstado({ tipo: "listo", reg, sub: nueva });
      setAviso({ texto: t.activado, error: false });
    });
  }

  function probar() {
    if (estado.tipo !== "listo" || !estado.sub) return;
    const endpoint = estado.sub.endpoint;
    setAviso(null);
    setAccion("prueba");
    startTransition(async () => {
      const r = await enviarPrueba(endpoint);
      setAviso(r.ok ? { texto: t.pruebaEnviada, error: false } : { texto: r.message, error: true });
    });
  }

  const ocupado = pendiente && accion !== "prueba";
  const descripcion =
    estado.tipo === "cargando"
      ? t.estadoCargando
      : estado.tipo === "no_disponible"
        ? estado.motivo
        : ocupado
          ? accion === "activar"
            ? t.activando
            : t.desactivando
          : activo
            ? t.estadoActivo
            : t.estadoInactivo;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p id="recordatorio-etiqueta" className="font-medium">
            {t.interruptor}
          </p>
          <p id="recordatorio-estado" className="text-muted-foreground mt-1 text-sm">
            {descripcion}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={activo}
          aria-labelledby="recordatorio-etiqueta"
          aria-describedby="recordatorio-estado"
          disabled={estado.tipo !== "listo" || pendiente}
          onClick={alternar}
          className="group flex min-h-11 min-w-14 shrink-0 items-center justify-center rounded-full outline-none disabled:opacity-50"
        >
          <span
            aria-hidden="true"
            className={cn(
              "relative inline-flex h-7 w-12 items-center rounded-full border transition-colors duration-200 motion-reduce:transition-none",
              activo ? "bg-brass border-brass" : "bg-muted border-border",
              "group-focus-visible:ring-ring group-focus-visible:ring-offset-background group-focus-visible:ring-2 group-focus-visible:ring-offset-2",
            )}
          >
            <span
              className={cn(
                "bg-background size-5 rounded-full shadow-sm transition-transform duration-200 motion-reduce:transition-none",
                activo ? "translate-x-6" : "translate-x-1",
              )}
            />
          </span>
        </button>
      </div>

      {activo ? (
        <Button type="button" variant="outline" onClick={probar} disabled={pendiente}>
          {pendiente && accion === "prueba" ? (
            <Loader2 aria-hidden className="animate-spin motion-reduce:animate-none" />
          ) : (
            <BellRing aria-hidden strokeWidth={1.5} />
          )}
          {pendiente && accion === "prueba" ? t.enviandoPrueba : t.prueba}
        </Button>
      ) : null}

      <p
        role="status"
        aria-live="polite"
        className={cn(
          "min-h-5 text-sm",
          aviso?.error ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {aviso?.texto}
      </p>
    </div>
  );
}

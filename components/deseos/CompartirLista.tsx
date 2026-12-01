"use client";

import { Copy, Link2, Link2Off, RefreshCw, Share2 } from "lucide-react";
import { useState, useSyncExternalStore, useTransition } from "react";

import { gestionarEnlaceAction, type AccionEnlace } from "@/app/(app)/deseos/compartir-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { WishlistShareState } from "@/lib/db/core/share";
import { TIME_ZONE_MADRID } from "@/lib/fecha";
import { esComun } from "@/lib/i18n/comun";
import { esDeseos } from "@/lib/i18n/deseos";

const t = esDeseos.compartir;

const noopSubscribe = () => () => {};
/** Origen de la app; vacío en el servidor (el enlace completo solo se muestra en el cliente). */
const useOrigin = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin,
    () => "",
  );
const useCanShare = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );

const fechaLarga = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: TIME_ZONE_MADRID }).format(
    new Date(iso),
  );

type Mensaje = { tipo: "ok" | "error"; texto: string } | null;

function Confirmar({
  titulo,
  texto,
  confirmar,
  destructivo,
  pending,
  onConfirm,
  onClose,
}: {
  titulo: string;
  texto: string;
  confirmar: string;
  destructivo?: boolean;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{titulo}</DialogTitle>
          <DialogDescription>{texto}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button type="button" variant="ghost" disabled={pending}>
              {esComun.cancelar}
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant={destructivo ? "destructive" : "default"}
            disabled={pending}
            onClick={onConfirm}
          >
            {pending ? t.procesando : confirmar}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Sección «Compartir lista» de /deseos: crear, copiar, compartir, regenerar y revocar el enlace. */
export function CompartirLista({ inicial }: { inicial: WishlistShareState }) {
  const [estado, setEstado] = useState<WishlistShareState>(inicial);
  const [mensaje, setMensaje] = useState<Mensaje>(null);
  const [dialogo, setDialogo] = useState<"regenerar" | "revocar" | null>(null);
  const [pending, startTransition] = useTransition();
  const origin = useOrigin();
  const canShare = useCanShare();

  const url = estado.activo && origin ? `${origin}/compartido/${estado.token}` : "";

  function ejecutar(accion: AccionEnlace) {
    setMensaje(null);
    startTransition(async () => {
      const res = await gestionarEnlaceAction(accion);
      setDialogo(null);
      if (!res.ok) {
        setMensaje({ tipo: "error", texto: res.message });
        return;
      }
      setEstado(res.estado);
      if (accion === "revocar") setMensaje({ tipo: "ok", texto: t.revocado });
      if (accion === "regenerar") setMensaje({ tipo: "ok", texto: t.regenerado });
    });
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      setMensaje({ tipo: "ok", texto: t.copiado });
    } catch {
      setMensaje({ tipo: "error", texto: t.copiarError });
    }
  }

  async function compartir() {
    try {
      await navigator.share({ title: t.compartirTitulo, text: t.compartirTexto, url });
    } catch {
      // Cancelado por el usuario o no disponible: no es un error que mostrar.
    }
  }

  return (
    <section aria-labelledby="compartir-lista-titulo" className="mt-10">
      <Card>
        <CardContent className="space-y-4">
          <div>
            <h2 id="compartir-lista-titulo" className="font-serif text-2xl font-medium">
              {t.titulo}
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">{t.texto}</p>
          </div>

          {estado.activo ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="compartir-enlace">{t.enlace}</Label>
                <Input
                  id="compartir-enlace"
                  readOnly
                  value={url}
                  onFocus={(e) => e.currentTarget.select()}
                  className="font-mono text-xs md:text-xs"
                />
                <p className="text-muted-foreground text-xs">
                  {t.activoDesde(fechaLarga(estado.creadoEn))}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={copiar} disabled={!url || pending}>
                  <Copy aria-hidden strokeWidth={1.5} />
                  {t.copiar}
                </Button>
                {canShare ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={compartir}
                    disabled={!url || pending}
                  >
                    <Share2 aria-hidden strokeWidth={1.5} />
                    {t.compartir}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setDialogo("regenerar")}
                  disabled={pending}
                >
                  <RefreshCw aria-hidden strokeWidth={1.5} />
                  {t.regenerar}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive-text"
                  onClick={() => setDialogo("revocar")}
                  disabled={pending}
                >
                  <Link2Off aria-hidden strokeWidth={1.5} />
                  {t.revocar}
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm">{t.inactivo}</p>
              <Button type="button" onClick={() => ejecutar("crear")} disabled={pending}>
                <Link2 aria-hidden strokeWidth={1.5} />
                {pending ? t.procesando : t.crear}
              </Button>
            </div>
          )}

          <p
            role={mensaje?.tipo === "error" ? "alert" : "status"}
            aria-live="polite"
            className={
              mensaje?.tipo === "error" ? "text-destructive-text text-sm" : "text-sm empty:hidden"
            }
          >
            {mensaje?.texto ?? ""}
          </p>
        </CardContent>
      </Card>

      {dialogo === "regenerar" ? (
        <Confirmar
          titulo={t.regenerarTitulo}
          texto={t.regenerarTexto}
          confirmar={t.regenerarConfirmar}
          pending={pending}
          onConfirm={() => ejecutar("regenerar")}
          onClose={() => setDialogo(null)}
        />
      ) : null}
      {dialogo === "revocar" ? (
        <Confirmar
          titulo={t.revocarTitulo}
          texto={t.revocarTexto}
          confirmar={t.revocarConfirmar}
          destructivo
          pending={pending}
          onConfirm={() => ejecutar("revocar")}
          onClose={() => setDialogo(null)}
        />
      ) : null}
    </section>
  );
}

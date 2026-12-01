"use client";

import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { ImagePicker } from "@/components/fragrance/ImagePicker";

type Props = Omit<ComponentProps<typeof ImagePicker>, "onChange" | "buscarAlCargar">;

/**
 * ImagePicker del paso de imagen del alta (proveedor y manual): propone fotos al cargar si la
 * ficha aún no tiene imagen y refresca los datos del servidor al cambiarla.
 */
export function ImagenAltaPicker(props: Props) {
  const router = useRouter();
  return <ImagePicker {...props} buscarAlCargar onChange={() => router.refresh()} />;
}

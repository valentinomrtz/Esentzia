"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ImagePicker } from "@/components/fragrance/ImagePicker";

type Props = {
  fragranceId: string;
  marca: string;
  nombre: string;
  currentUrl: string | null;
  currentBlur: string | null;
  currentAtribucion: string | null;
  extraActions?: ReactNode;
};

/** ImagePicker de la página posterior al alta (cliente: refresca los datos al cambiar). */
export function ImagenAlta({ extraActions, ...props }: Props) {
  const router = useRouter();
  return <ImagePicker {...props} extraActions={extraActions} onChange={() => router.refresh()} />;
}

import path from "node:path";
import { STORAGE_DIRECTORIES } from "@/app/lib/storage";

// ======================================================
// DIRECTORIO DE ALMACENAMIENTO DE INMUEBLES
// ======================================================

export const INMUEBLES_UPLOAD_DIR =
  STORAGE_DIRECTORIES.inmuebles;

export const INMUEBLES_PUBLIC_PATH = "/inmuebles-srv";

export const INMUEBLES_MAX_FILE_SIZE = 10 * 1024 * 1024;

// ======================================================
// DIRECTORIO ANTERIOR
// ======================================================

const LEGACY_UPLOAD_DIR = STORAGE_DIRECTORIES.imagenes;

const LEGACY_PUBLIC_PATH = "/images-srv";

// ======================================================
// OBTENER RUTA FÍSICA DE UNA FOTOGRAFÍA
// ======================================================

export function obtenerRutaImagenInmueble(
  url: unknown,
  propiedadId: number
): string | null {

  if (
    typeof url !== "string" ||
    !Number.isSafeInteger(propiedadId) ||
    propiedadId <= 0
  ) {
    return null;
  }

  const fileName = path.basename(url);

  const formatoValido =
    /^inmueble-\d+-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|jpeg|png|webp)$/i;

  // VALIDAR NOMBRE Y PROPIEDAD

  if (
    !formatoValido.test(fileName) ||
    !fileName.startsWith(`inmueble-${propiedadId}-`)
  ) {
    return null;
  }

  // NUEVO DIRECTORIO

  if (url === `${INMUEBLES_PUBLIC_PATH}/${fileName}`) {
    return path.join(INMUEBLES_UPLOAD_DIR, fileName);
  }

  // DIRECTORIO ANTERIOR

  if (url === `${LEGACY_PUBLIC_PATH}/${fileName}`) {
    return path.join(LEGACY_UPLOAD_DIR, fileName);
  }

  return null;
}
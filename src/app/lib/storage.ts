import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import dbInmuebles from "@/app/lib/db-inmuebles";
import type { RowDataPacket } from "mysql2";

// ======================================================
// CONFIGURACIÓN GENERAL
// ======================================================

export const MAX_STORAGE_BYTES = 5 * 1024 * 1024 * 1024;

export const MAX_STORAGE_GB = 5;

const IS_PRODUCTION = process.env.NODE_ENV === "production";

const STORAGE_LOCK_NAME = IS_PRODUCTION
  ? "eddylopez_storage_production"
  : "eddylopez_storage_development";

const STORAGE_LOCK_TIMEOUT = 30;

// ======================================================
// DIRECTORIOS FÍSICOS
// ======================================================

export const STORAGE_DIRECTORIES = {
  imagenes: IS_PRODUCTION
    ? "/var/www/EddyLopez/imagenes"
    : path.join(process.cwd(), "public", "images-srv"),

  videos: IS_PRODUCTION
    ? "/var/www/EddyLopez/videos"
    : path.join(process.cwd(), "public", "videos-srv"),

  inmuebles: IS_PRODUCTION
    ? "/var/www/EddyLopez/inmuebles"
    : path.join(process.cwd(), "public", "inmuebles-srv"),
};

// ======================================================
// OBTENER CÓDIGO DE ERROR
// ======================================================

function obtenerCodigoError(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error
  ) {
    return error.code;
  }

  return null;
}

// ======================================================
// CALCULAR TAMAÑO DE UN DIRECTORIO
// ======================================================

export async function getDirectorySize(
  directory: string
): Promise<number> {

  let totalSize = 0;
  let entries;

  try {
    entries = await readdir(directory, {
      withFileTypes: true,
    });

  } catch (error) {

    if (obtenerCodigoError(error) === "ENOENT") {
      return 0;
    }

    throw error;
  }

  for (const entry of entries) {

    const fullPath = path.join(
      directory,
      entry.name
    );

    if (entry.isDirectory()) {

      totalSize += await getDirectorySize(fullPath);

    } else if (entry.isFile()) {

      try {

        const fileStat = await stat(fullPath);

        totalSize += fileStat.size;

      } catch (error) {

        if (obtenerCodigoError(error) !== "ENOENT") {
          throw error;
        }
      }
    }
  }

  return totalSize;
}

// ======================================================
// OBTENER ESTADÍSTICAS GENERALES
// ======================================================

export async function obtenerEstadisticasAlmacenamiento() {

  const [
    imagenesBytes,
    videosBytes,
    inmueblesBytes,
  ] = await Promise.all([

    getDirectorySize(STORAGE_DIRECTORIES.imagenes),

    getDirectorySize(STORAGE_DIRECTORIES.videos),

    getDirectorySize(STORAGE_DIRECTORIES.inmuebles),

  ]);

  const totalBytes =
    imagenesBytes +
    videosBytes +
    inmueblesBytes;

  const availableBytes = Math.max(
    0,
    MAX_STORAGE_BYTES - totalBytes
  );

  const porcentajeUtilizado =
    (totalBytes / MAX_STORAGE_BYTES) * 100;

  return {

    usedStorageBytes: totalBytes,

    usedStorageGB:
      (totalBytes / (1024 ** 3)).toFixed(3),

    maxStorageBytes: MAX_STORAGE_BYTES,

    maxStorageGB: MAX_STORAGE_GB,

    availableStorageBytes: availableBytes,

    availableStorageGB:
      (availableBytes / (1024 ** 3)).toFixed(3),

    porcentajeUtilizado:
      Number(porcentajeUtilizado.toFixed(2)),

    isFull: totalBytes >= MAX_STORAGE_BYTES,

    desglose: {

      imagenes: {
        bytes: imagenesBytes,
        gb: (imagenesBytes / (1024 ** 3)).toFixed(3),
      },

      videos: {
        bytes: videosBytes,
        gb: (videosBytes / (1024 ** 3)).toFixed(3),
      },

      inmuebles: {
        bytes: inmueblesBytes,
        gb: (inmueblesBytes / (1024 ** 3)).toFixed(3),
      },

    },
  };
}

// ======================================================
// COMPROBAR ESPACIO DISPONIBLE
// ======================================================

export async function comprobarEspacioDisponible(
  fileSize: number
) {

  if (
    !Number.isSafeInteger(fileSize) ||
    fileSize <= 0
  ) {
    throw new Error("Tamaño de archivo inválido.");
  }

  const estadisticas =
    await obtenerEstadisticasAlmacenamiento();

  const permitido =
    estadisticas.usedStorageBytes + fileSize
    <= MAX_STORAGE_BYTES;

  return {
    permitido,
    ...estadisticas,
  };
}

// ======================================================
// ERROR DE BLOQUEO DE ALMACENAMIENTO
// ======================================================

export class StorageLockError extends Error {

  constructor() {

    super(
      "El almacenamiento está ocupado. Intenta nuevamente."
    );

    this.name = "StorageLockError";
  }
}

// ======================================================
// EJECUTAR OPERACIÓN CON BLOQUEO COMPARTIDO
// ======================================================

export async function conBloqueoAlmacenamiento<T>(
  operacion: () => Promise<T>
): Promise<T> {

  const connection = await dbInmuebles.getConnection();

  let bloqueoAdquirido = false;
  let destruirConexion = false;

  try {

    // SOLICITAR BLOQUEO EXCLUSIVO

    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT GET_LOCK(?, ?) AS adquirido",
      [
        STORAGE_LOCK_NAME,
        STORAGE_LOCK_TIMEOUT,
      ]
    );

    if (Number(rows[0]?.adquirido) !== 1) {
      throw new StorageLockError();
    }

    bloqueoAdquirido = true;

    // EJECUTAR OPERACIÓN PROTEGIDA

    return await operacion();

  } catch (error) {

    if (!bloqueoAdquirido) {
      destruirConexion = true;
    }

    throw error;

  } finally {

    // LIBERAR BLOQUEO

    if (bloqueoAdquirido) {

      try {

        const [rows] =
          await connection.execute<RowDataPacket[]>(
            "SELECT RELEASE_LOCK(?) AS liberado",
            [STORAGE_LOCK_NAME]
          );

        if (Number(rows[0]?.liberado) !== 1) {
          destruirConexion = true;
        }

      } catch (error) {

        destruirConexion = true;

        console.error(
          "Error al liberar bloqueo de almacenamiento:",
          error
        );
      }
    }

    // DEVOLVER O CERRAR CONEXIÓN

    if (destruirConexion) {
      connection.destroy();
    } else {
      connection.release();
    }
  }
}
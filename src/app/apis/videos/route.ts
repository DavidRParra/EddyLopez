import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { mkdir, unlink, access, open } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import mysql from "mysql2/promise";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { verificarSesion, SESSION_COOKIE } from "@/app/lib/auth";
import {
  STORAGE_DIRECTORIES,
  comprobarEspacioDisponible,
  obtenerEstadisticasAlmacenamiento,
} from "@/app/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ======================================================
// CONEXIÓN A MYSQL
// ======================================================

const pool = mysql.createPool({
  host: process.env.DB_SERVER,
  user: process.env.DB_USER_LOGIN,
  password: process.env.DB_PASSWORD_LOGIN,
  database: process.env.DB_DATABASE_LOGIN,
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// ======================================================
// CONFIGURACIÓN DE ALMACENAMIENTO
// ======================================================

const UPLOAD_DIR = STORAGE_DIRECTORIES.videos;

const PUBLIC_PATH = "/videos-srv";

// LÍMITE INDIVIDUAL DE 200 MB

const MAX_FILE_SIZE = 200 * 1024 * 1024;

// ======================================================
// INTERFACES
// ======================================================

interface VideoRow extends RowDataPacket {
  id: number;
  title: string;
  file_name: string;
  file_path: string;
  file_size: number;
  user_id: number;
  created_at: Date | string;
  username?: string | null;
}

// ======================================================
// FUNCIONES AUXILIARES
// ======================================================

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    {
      success: false,
      error: message,
      message,
    },
    { status }
  );
}

async function validarAdministrador(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  return verificarSesion(token);
}

function respuestaNoAutorizada() {
  return errorResponse(
    "Sesión inválida o expirada. Inicia sesión nuevamente.",
    401
  );
}

// ======================================================
// VALIDAR RUTAS FÍSICAS
// ======================================================

function getStoredFilePath(fileName: string) {
  if (
    typeof fileName !== "string" ||
    !fileName ||
    fileName === "." ||
    fileName === ".." ||
    fileName.includes("/") ||
    fileName.includes("\\") ||
    fileName.includes("\0") ||
    path.basename(fileName) !== fileName
  ) {
    throw new Error("Nombre de archivo no válido.");
  }

  return path.join(UPLOAD_DIR, fileName);
}

function obtenerRutaVideo(video: VideoRow) {
  if (
    typeof video.file_name !== "string" ||
    video.file_path !== `${PUBLIC_PATH}/${video.file_name}`
  ) {
    throw new Error("Ruta de video inválida.");
  }

  return getStoredFilePath(video.file_name);
}

// ======================================================
// VALIDACIONES
// ======================================================

function isValidId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d+$/.test(value) &&
    Number(value) > 0 &&
    Number.isSafeInteger(Number(value))
  );
}

function isValidTitle(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= 255
  );
}

function isFile(
  value: FormDataEntryValue | null
): value is File {
  return (
    value !== null &&
    typeof value !== "string" &&
    typeof value.arrayBuffer === "function" &&
    typeof value.size === "number"
  );
}

// ======================================================
// VALIDAR FORMATO DE VIDEO
// ======================================================

async function validarVideo(file: File): Promise<boolean> {
  const extension = path.extname(file.name).toLowerCase();

  const allowedExtensions = [
    ".mp4",
    ".webm",
    ".mov",
    ".m4v",
    ".avi",
  ];

  if (
    file.size <= 0 ||
    file.size > MAX_FILE_SIZE ||
    !allowedExtensions.includes(extension) ||
    !file.type.startsWith("video/")
  ) {
    return false;
  }

  // LEER ÚNICAMENTE LOS PRIMEROS BYTES

  const header = Buffer.from(
    await file.slice(0, 64).arrayBuffer()
  );

  if (header.length < 12) {
    return false;
  }

  // MP4, MOV Y M4V

  if ([".mp4", ".mov", ".m4v"].includes(extension)) {
    return header.toString("ascii", 4, 8) === "ftyp";
  }

  // WEBM

  if (extension === ".webm") {
    return (
      header[0] === 0x1a &&
      header[1] === 0x45 &&
      header[2] === 0xdf &&
      header[3] === 0xa3
    );
  }

  // AVI

  if (extension === ".avi") {
    return (
      header.toString("ascii", 0, 4) === "RIFF" &&
      header.toString("ascii", 8, 12) === "AVI "
    );
  }

  return false;
}

// ======================================================
// GUARDAR VIDEO FÍSICO
// ======================================================

async function guardarArchivo(file: File) {
  const extension = path.extname(file.name).toLowerCase();

  const fileName = `${randomUUID()}${extension}`;

  const filePath = getStoredFilePath(fileName);

  await mkdir(UPLOAD_DIR, { recursive: true });

  const buffer = Buffer.from(await file.arrayBuffer());

  // CREAR SIN SOBRESCRIBIR ARCHIVOS EXISTENTES

  const handle = await open(filePath, "wx");

  try {
    await handle.writeFile(buffer);

    await handle.close();

  } catch (error) {
    await handle.close().catch(() => {});

    await unlink(filePath).catch(() => {});

    throw error;
  }

  return {
    fileName,
    filePath,
    relativePath: `${PUBLIC_PATH}/${fileName}`,
  };
}

// ======================================================
// GET: CONSULTAR VIDEOS
// ACCESO PÚBLICO
// ======================================================

export async function GET(request: NextRequest) {
  try {
    const sesion = await validarAdministrador(request);

    const sql = sesion
      ? `SELECT
          v.id,
          v.title,
          v.file_name,
          v.file_path,
          v.file_size,
          v.user_id,
          v.created_at,
          a.username
        FROM videos v
        LEFT JOIN admins a ON a.id = v.user_id
        ORDER BY v.created_at DESC`
      : `SELECT
          v.id,
          v.title,
          v.file_name,
          v.file_path,
          v.file_size,
          v.created_at
        FROM videos v
        ORDER BY v.created_at DESC`;

    const [rows] = await pool.query<RowDataPacket[]>(sql);

    // RESPUESTA PÚBLICA

    if (!sesion) {
      return NextResponse.json(
        {
          success: true,
          videos: rows,
        },
        {
          headers: {
            "Cache-Control": "private, no-store",
          },
        }
      );
    }

    // OBTENER ALMACENAMIENTO GENERAL COMPARTIDO

    const estadisticas =
      await obtenerEstadisticasAlmacenamiento();

    // RESPUESTA ADMINISTRATIVA

    return NextResponse.json(
      {
        success: true,
        videos: rows,
        ...estadisticas,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );

  } catch (error) {
    console.error("Error al obtener videos:", error);

    return errorResponse(
      "Error al obtener las publicaciones.",
      500
    );
  }
}

// ======================================================
// POST: SUBIR VIDEO
// REQUIERE AUTENTICACIÓN
// ======================================================

export async function POST(request: NextRequest) {
  const sesion = await validarAdministrador(request);

  if (!sesion) {
    return respuestaNoAutorizada();
  }

  let savedFilePath: string | null = null;

  try {
    const formData = await request.formData();

    const fileValue = formData.get("file");
    const titleValue = formData.get("title");

    // VALIDAR FORMULARIO

    if (
      !isFile(fileValue) ||
      !isValidTitle(titleValue)
    ) {
      return errorResponse(
        "Introduce un título y selecciona un video válido."
      );
    }

    const file = fileValue;
    const title = titleValue.trim();

    // VALIDAR TAMAÑO INDIVIDUAL

    if (file.size > MAX_FILE_SIZE) {
      return errorResponse(
        "El video no puede superar los 200 MB.",
        413
      );
    }

    // VALIDAR FORMATO

    if (!(await validarVideo(file))) {
      return errorResponse(
        "El archivo debe ser un video válido en formato MP4, WEBM, MOV, M4V o AVI."
      );
    }

    // OBTENER ADMINISTRADOR DESDE LA SESIÓN

    const [adminRows] = await pool.query<RowDataPacket[]>(
      `SELECT id
       FROM admins
       WHERE username = ?
       LIMIT 2`,
      [sesion.username]
    );

    if (adminRows.length !== 1) {
      return errorResponse(
        "No se pudo identificar al administrador.",
        403
      );
    }

    const userId = Number(adminRows[0].id);

    // COMPROBAR ALMACENAMIENTO GENERAL COMPARTIDO

    const almacenamiento =
      await comprobarEspacioDisponible(file.size);

    if (!almacenamiento.permitido) {
      return errorResponse(
        `No hay suficiente almacenamiento. Uso general: ${almacenamiento.usedStorageGB} GB de ${almacenamiento.maxStorageGB} GB. Espacio disponible: ${almacenamiento.availableStorageGB} GB.`
      );
    }

    // GUARDAR ARCHIVO FÍSICO

    const archivo = await guardarArchivo(file);

    savedFilePath = archivo.filePath;

    // REGISTRAR VIDEO EN MYSQL

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO videos (
        title,
        file_name,
        file_path,
        file_size,
        user_id
      ) VALUES (?, ?, ?, ?, ?)`,
      [
        title,
        archivo.fileName,
        archivo.relativePath,
        file.size,
        userId,
      ]
    );

    savedFilePath = null;

    return NextResponse.json(
      {
        success: true,
        message: "Publicación de video creada exitosamente.",
        id: result.insertId,
      },
      { status: 201 }
    );

  } catch (error) {

    // LIMPIAR ARCHIVO SI FALLA EL REGISTRO

    if (savedFilePath) {
      await unlink(savedFilePath).catch((cleanupError) => {
        console.error(
          "No se pudo limpiar el archivo:",
          cleanupError
        );
      });
    }

    console.error("Error al subir video:", error);

    return errorResponse(
      "Error en el servidor al subir el archivo.",
      500
    );
  }
}

// ======================================================
// PUT: EDITAR O REEMPLAZAR VIDEO
// REQUIERE AUTENTICACIÓN
// ======================================================

export async function PUT(request: NextRequest) {
  const sesion = await validarAdministrador(request);

  if (!sesion) {
    return respuestaNoAutorizada();
  }

  let newFilePath: string | null = null;

  try {
    const formData = await request.formData();

    const idValue = formData.get("id");
    const titleValue = formData.get("title");
    const fileValue = formData.get("file");

    // VALIDAR FORMULARIO

    if (
      !isValidId(idValue) ||
      !isValidTitle(titleValue)
    ) {
      return errorResponse(
        "El ID y un título válido son obligatorios."
      );
    }

    if (
      fileValue !== null &&
      !isFile(fileValue)
    ) {
      return errorResponse(
        "El archivo enviado no es válido."
      );
    }

    const id = Number(idValue);
    const title = titleValue.trim();

    const file = isFile(fileValue)
      ? fileValue
      : null;

    // CONSULTAR VIDEO EXISTENTE

    const [rows] = await pool.query<VideoRow[]>(
      "SELECT * FROM videos WHERE id = ? LIMIT 1",
      [id]
    );

    if (rows.length === 0) {
      return errorResponse(
        "Video no encontrado.",
        404
      );
    }

    const currentVideo = rows[0];

    let newFileName = currentVideo.file_name;
    let updatedFilePath = currentVideo.file_path;
    let newFileSize = Number(currentVideo.file_size);

    let oldFilePath: string | null = null;

    // REEMPLAZAR ARCHIVO SI SE ENVÍA UNO NUEVO

    if (file && file.size > 0) {

      // VALIDAR TAMAÑO INDIVIDUAL

      if (file.size > MAX_FILE_SIZE) {
        return errorResponse(
          "El video no puede superar los 200 MB.",
          413
        );
      }

      // VALIDAR FORMATO

      if (!(await validarVideo(file))) {
        return errorResponse(
          "El archivo de video no es válido."
        );
      }

      // COMPROBAR ARCHIVO ANTERIOR

      try {
        oldFilePath = obtenerRutaVideo(currentVideo);

        await access(oldFilePath);

      } catch (error) {
        console.error(
          "No se puede acceder al video anterior:",
          error
        );

        return errorResponse(
          "El video anterior no está disponible en este entorno. No se realizó el reemplazo.",
          409
        );
      }

      // COMPROBAR ALMACENAMIENTO GENERAL COMPARTIDO
      // CONSERVAR EL VIDEO ORIGINAL HASTA GUARDAR EL NUEVO

      const almacenamiento =
        await comprobarEspacioDisponible(file.size);

      if (!almacenamiento.permitido) {
        return errorResponse(
          `No hay suficiente espacio para reemplazar el video. Espacio disponible: ${almacenamiento.availableStorageGB} GB.`
        );
      }

      // GUARDAR NUEVO VIDEO

      const archivo = await guardarArchivo(file);

      newFileName = archivo.fileName;
      newFilePath = archivo.filePath;
      updatedFilePath = archivo.relativePath;
      newFileSize = file.size;
    }

    // ACTUALIZAR MYSQL

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE videos
       SET
         title = ?,
         file_name = ?,
         file_path = ?,
         file_size = ?
       WHERE id = ?
         AND file_name = ?
         AND title = ?`,
      [
        title,
        newFileName,
        updatedFilePath,
        newFileSize,
        id,
        currentVideo.file_name,
        currentVideo.title,
      ]
    );

    if (result.affectedRows === 0) {

      if (newFilePath) {
        await unlink(newFilePath);

        newFilePath = null;
      }

      return errorResponse(
        "El video fue modificado o eliminado. Actualiza el listado e intenta nuevamente.",
        409
      );
    }

    const archivoReemplazado = newFilePath !== null;

    newFilePath = null;

    // ELIMINAR ARCHIVO ANTERIOR

    let oldFileDeleted = true;

    if (archivoReemplazado && oldFilePath) {
      try {
        await unlink(oldFilePath);

      } catch (error) {
        oldFileDeleted = false;

        console.error(
          "No se pudo eliminar el video anterior:",
          error
        );
      }
    }

    return NextResponse.json({
      success: true,

      message: oldFileDeleted
        ? "Publicación actualizada correctamente."
        : "Publicación actualizada, pero el archivo anterior requiere limpieza manual.",

      oldFileDeleted,
    });

  } catch (error) {

    // LIMPIAR NUEVO ARCHIVO SI FALLA LA ACTUALIZACIÓN

    if (newFilePath) {
      await unlink(newFilePath).catch((cleanupError) => {
        console.error(
          "No se pudo limpiar el nuevo archivo:",
          cleanupError
        );
      });
    }

    console.error("Error al actualizar video:", error);

    return errorResponse(
      "Error al actualizar la publicación.",
      500
    );
  }
}

// ======================================================
// DELETE: ELIMINAR VIDEO
// REQUIERE AUTENTICACIÓN
// ======================================================

export async function DELETE(request: NextRequest) {
  const sesion = await validarAdministrador(request);

  if (!sesion) {
    return respuestaNoAutorizada();
  }

  try {
    const { searchParams } = new URL(request.url);

    const idValue = searchParams.get("id");

    // VALIDAR ID

    if (!isValidId(idValue)) {
      return errorResponse(
        "Se requiere un ID de video válido."
      );
    }

    const id = Number(idValue);

    // CONSULTAR VIDEO

    const [rows] = await pool.query<VideoRow[]>(
      "SELECT * FROM videos WHERE id = ? LIMIT 1",
      [id]
    );

    if (rows.length === 0) {
      return errorResponse(
        "Publicación no encontrada.",
        404
      );
    }

    const video = rows[0];

    // VALIDAR RUTA FÍSICA

    let filePath: string;

    try {
      filePath = obtenerRutaVideo(video);

      await access(filePath);

    } catch (error) {
      console.error(
        "No se puede acceder al archivo físico:",
        error
      );

      return errorResponse(
        "El video no está disponible físicamente en este entorno. No se eliminó la publicación.",
        409
      );
    }

    // ELIMINAR REGISTRO EN MYSQL

    const [result] = await pool.execute<ResultSetHeader>(
      `DELETE FROM videos
       WHERE id = ?
         AND file_name = ?`,
      [id, video.file_name]
    );

    if (result.affectedRows === 0) {
      return errorResponse(
        "El video fue modificado o eliminado previamente.",
        409
      );
    }

    // ELIMINAR ARCHIVO FÍSICO

    let fileDeleted = true;

    try {
      await unlink(filePath);

    } catch (error) {
      fileDeleted = false;

      console.error(
        "El registro se eliminó, pero no se pudo eliminar el archivo:",
        error
      );
    }

    return NextResponse.json({
      success: true,

      message: fileDeleted
        ? "Publicación y archivo eliminados correctamente."
        : "El registro se eliminó, pero el archivo físico requiere limpieza manual.",

      fileDeleted,
    });

  } catch (error) {
    console.error("Error al eliminar video:", error);

    return errorResponse(
      "Error al eliminar la publicación.",
      500
    );
  }
}
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { mkdir, writeFile, unlink, access } from "fs/promises";
import { randomUUID } from "crypto";
import path from "path";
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

const UPLOAD_DIR = STORAGE_DIRECTORIES.imagenes;

const MAX_FILE_SIZE = 10 * 1024 * 1024;

// ======================================================
// TIPOS
// ======================================================

interface ImageRow extends RowDataPacket {
  id: number;
  title: string;
  file_name: string;
  file_path: string;
  file_size: number;
  ubicacion: string;
  orden: number;
  user_id: number;
  created_at: Date | string;
  username?: string | null;
}

// ======================================================
// FUNCIONES AUXILIARES
// ======================================================

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    {
      success: false,
      error: message,
      message,
    },
    { status }
  );
}

// ======================================================
// VALIDAR SESIÓN ADMINISTRATIVA
// ======================================================

async function validarAdministrador(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;

  return verificarSesion(token);
}

function respuestaNoAutorizada() {
  return errorResponse(
    "Sesión inválida o expirada. Inicia sesión nuevamente.",
    401
  );
}

// ======================================================
// VALIDAR RUTAS DE ARCHIVOS
// ======================================================

function getStoredFilePath(fileName: string) {
  if (
    !fileName ||
    fileName === "." ||
    fileName === ".." ||
    path.basename(fileName) !== fileName ||
    fileName.includes("/") ||
    fileName.includes("\\") ||
    fileName.includes("\0")
  ) {
    throw new Error("Nombre de archivo no válido.");
  }

  return path.join(UPLOAD_DIR, fileName);
}

function obtenerRutaImagen(image: ImageRow) {
  if (image.file_path !== `/images-srv/${image.file_name}`) {
    throw new Error("Ruta de imagen inválida.");
  }

  return getStoredFilePath(image.file_name);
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

function isValidUbicacion(value: unknown): value is string {
  return (
    typeof value === "string" &&
    ["carrusel", "portafolio"].includes(
      value.trim().toLowerCase()
    )
  );
}

function isValidOrden(value: unknown): boolean {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return true;
  }

  if (typeof value !== "string") {
    return false;
  }

  const num = Number(value);

  return (
    /^\d+$/.test(value) &&
    Number.isSafeInteger(num) &&
    num >= 0 &&
    num <= 2147483647
  );
}

function isFile(value: FormDataEntryValue | null): value is File {
  return (
    value !== null &&
    typeof value !== "string" &&
    typeof value.arrayBuffer === "function" &&
    typeof value.size === "number"
  );
}

// ======================================================
// VALIDAR CONTENIDO DE IMÁGENES
// ======================================================

async function validarImagen(file: File) {
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return null;
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  const extension = path.extname(file.name).toLowerCase();

  const esJpeg =
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  const esPng = buffer.subarray(0, 8).equals(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  );

  const esWebp =
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";

  const esAvif =
    buffer.length >= 16 &&
    buffer.toString("ascii", 4, 8) === "ftyp" &&
    ["avif", "avis"].includes(
      buffer.toString("ascii", 8, 12)
    );

  if (
    esJpeg &&
    [".jpg", ".jpeg"].includes(extension) &&
    file.type === "image/jpeg"
  ) {
    return { buffer, extension: ".jpg" };
  }

  if (
    esPng &&
    extension === ".png" &&
    file.type === "image/png"
  ) {
    return { buffer, extension: ".png" };
  }

  if (
    esWebp &&
    extension === ".webp" &&
    file.type === "image/webp"
  ) {
    return { buffer, extension: ".webp" };
  }

  if (
    esAvif &&
    extension === ".avif" &&
    file.type === "image/avif"
  ) {
    return { buffer, extension: ".avif" };
  }

  return null;
}

// ======================================================
// GET: CONSULTAR IMÁGENES
// ======================================================

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const ubicacion = searchParams.get("ubicacion");

    const sesion = await validarAdministrador(req);

    if (ubicacion !== null && !isValidUbicacion(ubicacion)) {
      return errorResponse("Ubicación inválida.", 400);
    }

    // CONSULTAR INFORMACIÓN SEGÚN EL TIPO DE ACCESO

    let query = `
      SELECT
        i.id,
        i.title,
        i.file_name,
        i.file_path,
        i.file_size,
        i.ubicacion,
        i.orden,
        i.created_at
        ${sesion ? ", i.user_id, a.username" : ""}
      FROM imagenes i
      ${sesion ? "LEFT JOIN admins a ON a.id = i.user_id" : ""}
    `;

    const params: string[] = [];

    if (ubicacion) {
      query += " WHERE i.ubicacion = ?";
      params.push(ubicacion.trim().toLowerCase());
    }

    query += `
      ORDER BY
        i.ubicacion ASC,
        i.orden ASC,
        i.created_at DESC
    `;

    const [rows] = await pool.execute<RowDataPacket[]>(
      query,
      params
    );

    const images = rows.map((image) => ({
      ...image,
      file_size: Number(image.file_size),
      orden: Number(image.orden),
    }));

    // RESPUESTA PÚBLICA

    if (!sesion) {
      return NextResponse.json(
        {
          success: true,
          images,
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
        images,
        ...estadisticas,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );

  } catch (error) {
    console.error("Error al obtener imágenes:", error);

    return errorResponse(
      "Error al obtener las imágenes.",
      500
    );
  }
}

// ======================================================
// POST: SUBIR NUEVA IMAGEN
// ======================================================

export async function POST(req: NextRequest) {

  // VERIFICAR SESIÓN

  const sesion = await validarAdministrador(req);

  if (!sesion) {
    return respuestaNoAutorizada();
  }

  let savedFilePath: string | null = null;

  try {
    const formData = await req.formData();

    const fileValue = formData.get("file");
    const titleValue = formData.get("title");
    const ubicacionValue = formData.get("ubicacion");
    const ordenValue = formData.get("orden");

    // VALIDAR FORMULARIO

    if (
      !isFile(fileValue) ||
      !isValidTitle(titleValue) ||
      !isValidUbicacion(ubicacionValue) ||
      !isValidOrden(ordenValue)
    ) {
      return errorResponse(
        "Verifica el título, el archivo, la ubicación y el orden.",
        400
      );
    }

    const file = fileValue;
    const title = titleValue.trim();
    const ubicacion = ubicacionValue.trim().toLowerCase();
    const orden = ordenValue ? Number(ordenValue) : 0;

    // VALIDAR TAMAÑO

    if (file.size > MAX_FILE_SIZE) {
      return errorResponse(
        "La imagen supera el límite de 10 MB.",
        400
      );
    }

    // VALIDAR CONTENIDO

    const imagenValidada = await validarImagen(file);

    if (!imagenValidada) {
      return errorResponse(
        "Selecciona una imagen válida JPG, JPEG, PNG, WEBP o AVIF.",
        400
      );
    }

    // OBTENER ADMINISTRADOR DESDE LA SESIÓN

    const [adminRows] = await pool.execute<RowDataPacket[]>(
      `SELECT id
       FROM admins
       WHERE username = ?
       LIMIT 2`,
      [sesion.username]
    );

    if (adminRows.length !== 1) {
      return errorResponse(
        "No se pudo identificar al administrador de la sesión.",
        401
      );
    }

    const userId = Number(adminRows[0].id);

    // COMPROBAR ALMACENAMIENTO GENERAL

    const almacenamiento =
      await comprobarEspacioDisponible(file.size);

    if (!almacenamiento.permitido) {
      return errorResponse(
        `No hay suficiente almacenamiento. Uso general: ${almacenamiento.usedStorageGB} GB de ${almacenamiento.maxStorageGB} GB. Espacio disponible: ${almacenamiento.availableStorageGB} GB.`,
        400
      );
    }

    // GUARDAR ARCHIVO FÍSICO

    await mkdir(UPLOAD_DIR, { recursive: true });

    const fileName =
      `${randomUUID()}${imagenValidada.extension}`;

    savedFilePath = getStoredFilePath(fileName);

    await writeFile(
      savedFilePath,
      imagenValidada.buffer,
      { flag: "wx" }
    );

    const relativePath = `/images-srv/${fileName}`;

    // REGISTRAR IMAGEN EN MYSQL

    await pool.execute<ResultSetHeader>(
      `INSERT INTO imagenes
       (
         title,
         file_name,
         file_path,
         file_size,
         ubicacion,
         orden,
         user_id
       )
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        fileName,
        relativePath,
        file.size,
        ubicacion,
        orden,
        userId,
      ]
    );

    savedFilePath = null;

    return NextResponse.json(
      {
        success: true,
        message: "Imagen subida exitosamente.",
      },
      { status: 201 }
    );

  } catch (error) {

    // LIMPIAR ARCHIVO SI FALLA EL REGISTRO

    if (savedFilePath) {
      await unlink(savedFilePath).catch((cleanupError) => {
        console.error(
          "Error al limpiar archivo:",
          cleanupError
        );
      });
    }

    console.error("Error al subir imagen:", error);

    return errorResponse(
      "Error en el servidor al subir el archivo.",
      500
    );
  }
}

// ======================================================
// PUT: ACTUALIZAR IMAGEN
// ======================================================

export async function PUT(req: NextRequest) {

  // VERIFICAR SESIÓN

  const sesion = await validarAdministrador(req);

  if (!sesion) {
    return respuestaNoAutorizada();
  }

  let newFilePath: string | null = null;

  try {
    const formData = await req.formData();

    const idValue = formData.get("id");
    const titleValue = formData.get("title");
    const ubicacionValue = formData.get("ubicacion");
    const ordenValue = formData.get("orden");
    const fileValue = formData.get("file");

    // VALIDAR DATOS

    if (
      !isValidId(idValue) ||
      !isValidTitle(titleValue) ||
      !isValidUbicacion(ubicacionValue) ||
      !isValidOrden(ordenValue)
    ) {
      return errorResponse(
        "El ID, el título, la ubicación y el orden deben ser válidos.",
        400
      );
    }

    if (
      fileValue !== null &&
      typeof fileValue === "string"
    ) {
      return errorResponse(
        "El archivo enviado no es válido.",
        400
      );
    }

    const id = Number(idValue);
    const title = titleValue.trim();
    const ubicacion = ubicacionValue.trim().toLowerCase();
    const orden = ordenValue ? Number(ordenValue) : 0;
    const file = isFile(fileValue) ? fileValue : null;

    // CONSULTAR IMAGEN EXISTENTE

    const [rows] = await pool.execute<ImageRow[]>(
      "SELECT * FROM imagenes WHERE id = ? LIMIT 1",
      [id]
    );

    if (rows.length === 0) {
      return errorResponse("Imagen no encontrada.", 404);
    }

    const currentImage = rows[0];

    let newFileName = currentImage.file_name;
    let updatedFilePath = currentImage.file_path;
    let newFileSize = Number(currentImage.file_size);

    let oldFilePath: string | null = null;

    // REEMPLAZAR ARCHIVO SI SE ENVÍA UNO NUEVO

    if (file && file.size > 0) {

      if (file.size > MAX_FILE_SIZE) {
        return errorResponse(
          "La imagen supera el límite de 10 MB.",
          400
        );
      }

      const imagenValidada = await validarImagen(file);

      if (!imagenValidada) {
        return errorResponse(
          "Selecciona una imagen válida JPG, JPEG, PNG, WEBP o AVIF.",
          400
        );
      }

      // COMPROBAR ARCHIVO ORIGINAL

      try {
        oldFilePath = obtenerRutaImagen(currentImage);

        await access(oldFilePath);

      } catch (error) {
        console.error(
          "Archivo original no disponible:",
          error
        );

        return errorResponse(
          "La imagen original no está disponible en este entorno. No se realizaron cambios.",
          409
        );
      }

      // COMPROBAR ALMACENAMIENTO GENERAL
      // CONSERVAR LA IMAGEN ORIGINAL HASTA GUARDAR LA NUEVA

      const almacenamiento =
        await comprobarEspacioDisponible(file.size);

      if (!almacenamiento.permitido) {
        return errorResponse(
          `No hay suficiente espacio para reemplazar la imagen. Espacio disponible: ${almacenamiento.availableStorageGB} GB.`,
          400
        );
      }

      // GUARDAR NUEVA IMAGEN

      await mkdir(UPLOAD_DIR, { recursive: true });

      newFileName =
        `${randomUUID()}${imagenValidada.extension}`;

      newFilePath = getStoredFilePath(newFileName);

      await writeFile(
        newFilePath,
        imagenValidada.buffer,
        { flag: "wx" }
      );

      updatedFilePath = `/images-srv/${newFileName}`;
      newFileSize = file.size;
    }

    // ACTUALIZAR REGISTRO
    // COMPROBAR QUE EL ARCHIVO NO HAYA CAMBIADO

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE imagenes
       SET
         title = ?,
         file_name = ?,
         file_path = ?,
         file_size = ?,
         ubicacion = ?,
         orden = ?
       WHERE id = ?
         AND file_name = ?`,
      [
        title,
        newFileName,
        updatedFilePath,
        newFileSize,
        ubicacion,
        orden,
        id,
        currentImage.file_name,
      ]
    );

    if (result.affectedRows === 0) {

      if (newFilePath) {
        await unlink(newFilePath).catch(console.error);
        newFilePath = null;
      }

      const [existentes] = await pool.execute<ImageRow[]>(
        "SELECT * FROM imagenes WHERE id = ? LIMIT 1",
        [id]
      );

      if (
        existentes.length > 0 &&
        !oldFilePath &&
        existentes[0].file_name === currentImage.file_name &&
        existentes[0].title === title &&
        existentes[0].ubicacion === ubicacion &&
        Number(existentes[0].orden) === orden
      ) {
        return NextResponse.json({
          success: true,
          message: "La imagen no requiere cambios.",
        });
      }

      return errorResponse(
        "La imagen fue modificada o eliminada. Recarga el listado.",
        409
      );
    }

    newFilePath = null;

    // ELIMINAR ARCHIVO ANTERIOR

    let oldFileDeleted = true;

    if (oldFilePath) {
      try {
        await unlink(oldFilePath);

      } catch (error) {
        oldFileDeleted = false;

        console.error(
          "No se pudo eliminar el archivo anterior:",
          error
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: oldFileDeleted
        ? "Imagen actualizada correctamente."
        : "Imagen actualizada, pero el archivo anterior requiere revisión.",
      oldFileDeleted,
    });

  } catch (error) {

    if (newFilePath) {
      await unlink(newFilePath).catch(console.error);
    }

    console.error("Error al actualizar imagen:", error);

    return errorResponse(
      "Error al actualizar la imagen.",
      500
    );
  }
}

// ======================================================
// DELETE: ELIMINAR IMAGEN
// ======================================================

export async function DELETE(req: NextRequest) {

  // VERIFICAR SESIÓN

  const sesion = await validarAdministrador(req);

  if (!sesion) {
    return respuestaNoAutorizada();
  }

  try {
    const { searchParams } = new URL(req.url);

    const idValue = searchParams.get("id");

    if (!isValidId(idValue)) {
      return errorResponse(
        "Se requiere un ID de imagen válido.",
        400
      );
    }

    const id = Number(idValue);

    // CONSULTAR IMAGEN

    const [rows] = await pool.execute<ImageRow[]>(
      "SELECT * FROM imagenes WHERE id = ? LIMIT 1",
      [id]
    );

    if (rows.length === 0) {
      return errorResponse("Imagen no encontrada.", 404);
    }

    const image = rows[0];

    let filePath: string;

    // COMPROBAR DISPONIBILIDAD DEL ARCHIVO

    try {
      filePath = obtenerRutaImagen(image);

      await access(filePath);

    } catch (error) {
      console.error("Archivo no disponible:", error);

      return errorResponse(
        "La imagen no está disponible en este entorno. No se eliminó el registro.",
        409
      );
    }

    // ELIMINAR REGISTRO

    const [result] = await pool.execute<ResultSetHeader>(
      `DELETE FROM imagenes
       WHERE id = ?
         AND file_name = ?`,
      [id, image.file_name]
    );

    if (result.affectedRows === 0) {
      return errorResponse(
        "La imagen fue modificada o eliminada. Recarga el listado.",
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
        ? "Imagen y archivo eliminados correctamente."
        : "El registro se eliminó, pero el archivo físico requiere limpieza manual.",
      fileDeleted,
    });

  } catch (error) {
    console.error("Error al eliminar imagen:", error);

    return errorResponse(
      "Error al eliminar la imagen.",
      500
    );
  }
}
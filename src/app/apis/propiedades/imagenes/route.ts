import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { mkdir, unlink, access, open } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import dbInmuebles from "@/app/lib/db-inmuebles";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { verificarSesion, SESSION_COOKIE } from "@/app/lib/auth";
import { comprobarEspacioDisponible } from "@/app/lib/storage";

import {
  INMUEBLES_UPLOAD_DIR,
  INMUEBLES_PUBLIC_PATH,
  INMUEBLES_MAX_FILE_SIZE,
  obtenerRutaImagenInmueble,
} from "@/app/lib/storage-inmuebles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ======================================================
// FUNCIONES AUXILIARES
// ======================================================

function respuestaError(message: string, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

function idValido(id: unknown): id is number {
  return (
    typeof id === "number" &&
    Number.isSafeInteger(id) &&
    id > 0
  );
}

async function validarAdministrador(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  return verificarSesion(token);
}

function respuestaNoAutorizada() {
  return respuestaError(
    "Sesión inválida o expirada. Inicia sesión nuevamente.",
    401
  );
}

// ======================================================
// GET: CONSULTAR FOTOGRAFÍAS
// ======================================================

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const propiedadId = Number(
      searchParams.get("propiedad_id")
    );

    if (!idValido(propiedadId)) {
      return respuestaError("ID de propiedad inválido.");
    }

    // COMPROBAR SI ES ADMINISTRADOR

    const sesion = await validarAdministrador(request);

    // CONSULTAR FOTOGRAFÍAS SEGÚN EL TIPO DE ACCESO

    const [rows] = await dbInmuebles.execute<RowDataPacket[]>(
      `SELECT i.*
       FROM imagenes_propiedades i
       INNER JOIN propiedades p
         ON p.id = i.propiedad_id
       WHERE i.propiedad_id = ?
         AND (? = 1 OR p.estado = 'disponible')
       ORDER BY i.orden ASC, i.id ASC`,
      [propiedadId, sesion ? 1 : 0]
    );

    const imagenes = rows.map((imagen) => ({
      ...imagen,
      es_portada: Boolean(imagen.es_portada),
      orden: Number(imagen.orden),
    }));

    return NextResponse.json(
      {
        success: true,
        imagenes,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );

  } catch (error) {
    console.error("Error al consultar imágenes:", error);

    return respuestaError(
      "Error al consultar imágenes.",
      500
    );
  }
}

// ======================================================
// POST: SUBIR FOTOGRAFÍAS
// ======================================================

export async function POST(request: NextRequest) {

  // VERIFICAR SESIÓN

  const sesion = await validarAdministrador(request);

  if (!sesion) {
    return respuestaNoAutorizada();
  }

  let savedFilePath: string | null = null;

  try {
    const formData = await request.formData();

    const file = formData.get("file");

    const propiedadId = Number(
      formData.get("propiedad_id")
    );

    // VALIDAR PROPIEDAD

    if (!idValido(propiedadId)) {
      return respuestaError("ID de propiedad inválido.");
    }

    // VALIDAR ARCHIVO

    if (!(file instanceof File) || file.size === 0) {
      return respuestaError("Selecciona una imagen.");
    }

    const formatosPermitidos = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!formatosPermitidos.includes(file.type)) {
      return respuestaError("Formato de imagen inválido.");
    }

    // VALIDAR TAMAÑO INDIVIDUAL

    if (file.size > INMUEBLES_MAX_FILE_SIZE) {
      return respuestaError("La imagen supera los 10 MB.");
    }

    // COMPROBAR QUE LA PROPIEDAD EXISTA

    const [propiedades] =
      await dbInmuebles.execute<RowDataPacket[]>(
        "SELECT id FROM propiedades WHERE id = ?",
        [propiedadId]
      );

    if (propiedades.length === 0) {
      return respuestaError("Propiedad no encontrada.", 404);
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // VALIDAR CONTENIDO DEL ARCHIVO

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

    const extension =
      esJpeg && file.type === "image/jpeg"
        ? ".jpg"
        : esPng && file.type === "image/png"
          ? ".png"
          : esWebp && file.type === "image/webp"
            ? ".webp"
            : null;

    if (!extension) {
      return respuestaError("Contenido de imagen inválido.");
    }

    // ==================================================
    // COMPROBAR ALMACENAMIENTO GENERAL COMPARTIDO
    // ==================================================

    const almacenamiento =
      await comprobarEspacioDisponible(file.size);

    if (!almacenamiento.permitido) {
      return respuestaError(
        `No hay suficiente almacenamiento. Uso general: ${almacenamiento.usedStorageGB} GB de ${almacenamiento.maxStorageGB} GB. Espacio disponible: ${almacenamiento.availableStorageGB} GB.`
      );
    }

    // GENERAR NOMBRE ÚNICO

    const fileName =
      `inmueble-${propiedadId}-${randomUUID()}${extension}`;

    // CREAR DIRECTORIO DE INMUEBLES

    await mkdir(INMUEBLES_UPLOAD_DIR, {
      recursive: true,
    });

    // GUARDAR ARCHIVO SIN SOBRESCRIBIR OTROS

    const filePath = path.join(
      INMUEBLES_UPLOAD_DIR,
      fileName
    );

    const handle = await open(filePath, "wx");

    savedFilePath = filePath;

    try {
      await handle.writeFile(buffer);
    } finally {
      await handle.close();
    }

    // GENERAR URL PÚBLICA

    const url = `${INMUEBLES_PUBLIC_PATH}/${fileName}`;

    // REGISTRAR IMAGEN EN MYSQL

    const connection = await dbInmuebles.getConnection();

    let imagenId: number;
    let esPortada: boolean;

    try {
      await connection.beginTransaction();

      // BLOQUEAR PROPIEDAD

      const [propiedad] =
        await connection.execute<RowDataPacket[]>(
          "SELECT id FROM propiedades WHERE id = ? FOR UPDATE",
          [propiedadId]
        );

      if (propiedad.length === 0) {
        throw new Error("La propiedad ya no existe.");
      }

      // CONSULTAR FOTOGRAFÍAS EXISTENTES

      const [imagenes] =
        await connection.execute<RowDataPacket[]>(
          `SELECT COUNT(*) AS total,
                  COALESCE(MAX(orden), -1) AS ultimoOrden
           FROM imagenes_propiedades
           WHERE propiedad_id = ?`,
          [propiedadId]
        );

      // ASIGNAR PORTADA AUTOMÁTICAMENTE

      esPortada = Number(imagenes[0].total) === 0;

      const orden = Number(imagenes[0].ultimoOrden) + 1;

      // INSERTAR REGISTRO

      const [result] =
        await connection.execute<ResultSetHeader>(
          `INSERT INTO imagenes_propiedades
           (propiedad_id, url, es_portada, orden)
           VALUES (?, ?, ?, ?)`,
          [
            propiedadId,
            url,
            esPortada ? 1 : 0,
            orden,
          ]
        );

      imagenId = result.insertId;

      await connection.commit();

    } catch (error) {
      await connection.rollback();

      throw error;

    } finally {
      connection.release();
    }

    savedFilePath = null;

    return NextResponse.json(
      {
        success: true,
        message: "Imagen subida correctamente.",
        id: imagenId,
        url,
        es_portada: esPortada,
      },
      { status: 201 }
    );

  } catch (error) {

    // ELIMINAR ARCHIVO SI FALLA EL REGISTRO

    if (savedFilePath) {
      await unlink(savedFilePath).catch((cleanupError) => {
        console.error(
          "Error al limpiar archivo no registrado:",
          cleanupError
        );
      });
    }

    console.error("Error al subir imagen:", error);

    return respuestaError(
      "Error al subir la imagen.",
      500
    );
  }
}

// ======================================================
// PUT: CAMBIAR FOTOGRAFÍA DE PORTADA
// ======================================================

export async function PUT(request: NextRequest) {

  // VERIFICAR SESIÓN

  const sesion = await validarAdministrador(request);

  if (!sesion) {
    return respuestaNoAutorizada();
  }

  try {
    const body = await request.json().catch(() => null);

    const id = body?.id;
    const propiedadId = body?.propiedad_id;

    if (!idValido(id) || !idValido(propiedadId)) {
      return respuestaError("Identificadores inválidos.");
    }

    const connection = await dbInmuebles.getConnection();

    try {
      await connection.beginTransaction();

      // BLOQUEAR PROPIEDAD

      const [propiedades] =
        await connection.execute<RowDataPacket[]>(
          "SELECT id FROM propiedades WHERE id = ? FOR UPDATE",
          [propiedadId]
        );

      if (propiedades.length === 0) {
        await connection.rollback();

        return respuestaError(
          "Propiedad no encontrada.",
          404
        );
      }

      // COMPROBAR QUE LA IMAGEN PERTENEZCA A LA PROPIEDAD

      const [imagenes] =
        await connection.execute<RowDataPacket[]>(
          `SELECT id FROM imagenes_propiedades
           WHERE id = ? AND propiedad_id = ?`,
          [id, propiedadId]
        );

      if (imagenes.length === 0) {
        await connection.rollback();

        return respuestaError(
          "Imagen no encontrada.",
          404
        );
      }

      // QUITAR PORTADA ACTUAL

      await connection.execute(
        `UPDATE imagenes_propiedades
         SET es_portada = 0
         WHERE propiedad_id = ?`,
        [propiedadId]
      );

      // ASIGNAR NUEVA PORTADA

      await connection.execute(
        `UPDATE imagenes_propiedades
         SET es_portada = 1
         WHERE id = ? AND propiedad_id = ?`,
        [id, propiedadId]
      );

      await connection.commit();

      return NextResponse.json({
        success: true,
        message: "Portada actualizada correctamente.",
      });

    } catch (error) {
      await connection.rollback();

      throw error;

    } finally {
      connection.release();
    }

  } catch (error) {
    console.error("Error al cambiar portada:", error);

    return respuestaError(
      "Error al cambiar la portada.",
      500
    );
  }
}

// ======================================================
// PATCH: GUARDAR ORDEN DE FOTOGRAFÍAS
// ======================================================

export async function PATCH(request: NextRequest) {

  // VERIFICAR SESIÓN

  const sesion = await validarAdministrador(request);

  if (!sesion) {
    return respuestaNoAutorizada();
  }

  try {
    const body = await request.json().catch(() => null);

    const propiedadId = body?.propiedad_id;
    const ids = body?.imagenes;

    // VALIDAR DATOS RECIBIDOS

    if (
      !idValido(propiedadId) ||
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.some((id) => !idValido(id))
    ) {
      return respuestaError(
        "Datos de ordenamiento inválidos."
      );
    }

    // EVITAR IDENTIFICADORES DUPLICADOS

    if (new Set(ids).size !== ids.length) {
      return respuestaError(
        "Existen imágenes duplicadas."
      );
    }

    const connection = await dbInmuebles.getConnection();

    try {
      await connection.beginTransaction();

      // BLOQUEAR PROPIEDAD

      const [propiedades] =
        await connection.execute<RowDataPacket[]>(
          "SELECT id FROM propiedades WHERE id = ? FOR UPDATE",
          [propiedadId]
        );

      if (propiedades.length === 0) {
        await connection.rollback();

        return respuestaError(
          "Propiedad no encontrada.",
          404
        );
      }

      // CONSULTAR FOTOGRAFÍAS REALES

      const [imagenes] =
        await connection.execute<RowDataPacket[]>(
          `SELECT id
           FROM imagenes_propiedades
           WHERE propiedad_id = ?`,
          [propiedadId]
        );

      const idsExistentes = new Set(
        imagenes.map((imagen) => Number(imagen.id))
      );

      // COMPROBAR QUE TODAS PERTENEZCAN A LA PROPIEDAD

      if (
        ids.length !== imagenes.length ||
        ids.some((id) => !idsExistentes.has(id))
      ) {
        await connection.rollback();

        return respuestaError(
          "La galería ha cambiado. Recarga las fotografías.",
          409
        );
      }

      // ACTUALIZAR ORDEN

      for (let orden = 0; orden < ids.length; orden++) {

        await connection.execute(
          `UPDATE imagenes_propiedades
           SET orden = ?
           WHERE id = ? AND propiedad_id = ?`,
          [orden, ids[orden], propiedadId]
        );
      }

      await connection.commit();

      return NextResponse.json({
        success: true,
        message: "Orden actualizado correctamente.",
      });

    } catch (error) {
      await connection.rollback();

      throw error;

    } finally {
      connection.release();
    }

  } catch (error) {
    console.error("Error al ordenar fotografías:", error);

    return respuestaError(
      "Error al guardar el orden.",
      500
    );
  }
}

// ======================================================
// DELETE: ELIMINAR FOTOGRAFÍA
// ======================================================

export async function DELETE(request: NextRequest) {

  // VERIFICAR SESIÓN

  const sesion = await validarAdministrador(request);

  if (!sesion) {
    return respuestaNoAutorizada();
  }

  try {
    const { searchParams } = new URL(request.url);

    const id = Number(searchParams.get("id"));

    const propiedadId = Number(
      searchParams.get("propiedad_id")
    );

    if (!idValido(id) || !idValido(propiedadId)) {
      return respuestaError("Identificadores inválidos.");
    }

    const connection = await dbInmuebles.getConnection();

    let filePath: string;

    try {
      await connection.beginTransaction();

      // BLOQUEAR PROPIEDAD

      const [propiedades] =
        await connection.execute<RowDataPacket[]>(
          "SELECT id FROM propiedades WHERE id = ? FOR UPDATE",
          [propiedadId]
        );

      if (propiedades.length === 0) {
        await connection.rollback();

        return respuestaError(
          "Propiedad no encontrada.",
          404
        );
      }

      // BUSCAR FOTOGRAFÍA

      const [imagenes] =
        await connection.execute<RowDataPacket[]>(
          `SELECT * FROM imagenes_propiedades
           WHERE id = ? AND propiedad_id = ?`,
          [id, propiedadId]
        );

      if (imagenes.length === 0) {
        await connection.rollback();

        return respuestaError(
          "Imagen no encontrada.",
          404
        );
      }

      const imagen = imagenes[0];

      // OBTENER RUTA FÍSICA
      // COMPATIBLE CON IMÁGENES ANTIGUAS Y NUEVAS

      const rutaImagen = obtenerRutaImagenInmueble(
        imagen.url,
        propiedadId
      );

      if (!rutaImagen) {
        await connection.rollback();

        return respuestaError(
          "Ruta de imagen inválida."
        );
      }

      filePath = rutaImagen;

      // COMPROBAR DISPONIBILIDAD DEL ARCHIVO FÍSICO

      try {
        await access(filePath);

      } catch (error) {
        await connection.rollback();

        console.error(
          "No se puede acceder al archivo:",
          filePath,
          error
        );

        return respuestaError(
          "La fotografía no está disponible en este entorno. No se eliminó el registro.",
          409
        );
      }

      // ELIMINAR REGISTRO

      await connection.execute(
        `DELETE FROM imagenes_propiedades
         WHERE id = ? AND propiedad_id = ?`,
        [id, propiedadId]
      );

      // ASIGNAR OTRA PORTADA SI ES NECESARIO

      if (Boolean(imagen.es_portada)) {

        const [restantes] =
          await connection.execute<RowDataPacket[]>(
            `SELECT id FROM imagenes_propiedades
             WHERE propiedad_id = ?
             ORDER BY orden ASC, id ASC
             LIMIT 1`,
            [propiedadId]
          );

        if (restantes.length > 0) {

          await connection.execute(
            `UPDATE imagenes_propiedades
             SET es_portada = 0
             WHERE propiedad_id = ?`,
            [propiedadId]
          );

          await connection.execute(
            `UPDATE imagenes_propiedades
             SET es_portada = 1
             WHERE id = ? AND propiedad_id = ?`,
            [restantes[0].id, propiedadId]
          );
        }
      }

      await connection.commit();

    } catch (error) {
      await connection.rollback();

      throw error;

    } finally {
      connection.release();
    }

    // ELIMINAR ARCHIVO FÍSICO

    let fileDeleted = true;

    try {
      await unlink(filePath);

    } catch (error) {
      fileDeleted = false;

      console.error(
        "No se pudo eliminar el archivo:",
        error
      );
    }

    return NextResponse.json({
      success: true,
      message: fileDeleted
        ? "Imagen eliminada correctamente."
        : "Registro eliminado, pero el archivo físico requiere revisión.",
      fileDeleted,
    });

  } catch (error) {
    console.error("Error al eliminar imagen:", error);

    return respuestaError(
      "Error al eliminar imagen.",
      500
    );
  }
}
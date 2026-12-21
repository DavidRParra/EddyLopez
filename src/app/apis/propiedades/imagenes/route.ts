import { NextResponse } from "next/server";
import { mkdir, writeFile, unlink } from "fs/promises";
import { randomUUID } from "crypto";
import path from "path";
import dbInmuebles from "@/app/lib/db-inmuebles";
import type { RowDataPacket, ResultSetHeader } from "mysql2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOAD_DIR =
  process.env.NODE_ENV === "development"
    ? path.join(process.cwd(), "public", "images-srv")
    : "/var/www/EddyLopez/imagenes";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

// ======================================================
// GET: CONSULTAR FOTOGRAFÍAS
// ======================================================

export async function GET(request: Request) {

  try {

    const { searchParams } = new URL(request.url);
    const propiedadId = Number(searchParams.get("propiedad_id"));

    if (!Number.isSafeInteger(propiedadId) || propiedadId <= 0) {
      return NextResponse.json(
        { success: false, message: "ID de propiedad inválido." },
        { status: 400 }
      );
    }

    const [rows] = await dbInmuebles.execute<RowDataPacket[]>(
      `SELECT * FROM imagenes_propiedades
       WHERE propiedad_id = ?
       ORDER BY orden ASC, id ASC`,
      [propiedadId]
    );

    const imagenes = rows.map((imagen) => ({
      ...imagen,
      es_portada: Boolean(imagen.es_portada),
      orden: Number(imagen.orden),
    }));

    return NextResponse.json({
      success: true,
      imagenes,
    });

  } catch (error) {

    console.error("Error al consultar imágenes:", error);

    return NextResponse.json(
      { success: false, message: "Error al consultar imágenes." },
      { status: 500 }
    );

  }
}

// ======================================================
// POST: SUBIR FOTOGRAFÍAS
// ======================================================

export async function POST(request: Request) {

  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { success: false, message: "Operación no habilitada." },
      { status: 403 }
    );
  }

  let savedFilePath: string | null = null;

  try {

    const formData = await request.formData();

    const file = formData.get("file");
    const propiedadId = Number(formData.get("propiedad_id"));

    // VALIDAR PROPIEDAD

    if (!Number.isSafeInteger(propiedadId) || propiedadId <= 0) {
      return NextResponse.json(
        { success: false, message: "ID de propiedad inválido." },
        { status: 400 }
      );
    }

    // VALIDAR ARCHIVO

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { success: false, message: "Selecciona una imagen." },
        { status: 400 }
      );
    }

    const formatosPermitidos = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!formatosPermitidos.includes(file.type)) {
      return NextResponse.json(
        { success: false, message: "Formato de imagen inválido." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, message: "La imagen supera los 10 MB." },
        { status: 400 }
      );
    }

    // COMPROBAR QUE LA PROPIEDAD EXISTA

    const [propiedades] = await dbInmuebles.execute<RowDataPacket[]>(
      "SELECT id FROM propiedades WHERE id = ?",
      [propiedadId]
    );

    if (propiedades.length === 0) {
      return NextResponse.json(
        { success: false, message: "Propiedad no encontrada." },
        { status: 404 }
      );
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
      esJpeg && file.type === "image/jpeg" ? ".jpg" :
      esPng && file.type === "image/png" ? ".png" :
      esWebp && file.type === "image/webp" ? ".webp" :
      null;

    if (!extension) {
      return NextResponse.json(
        { success: false, message: "Contenido de imagen inválido." },
        { status: 400 }
      );
    }

    // GUARDAR ARCHIVO FÍSICO

    const fileName = `inmueble-${propiedadId}-${randomUUID()}${extension}`;

    await mkdir(UPLOAD_DIR, { recursive: true });

    savedFilePath = path.join(UPLOAD_DIR, fileName);

    await writeFile(savedFilePath, buffer);

    const url = `/images-srv/${fileName}`;

    // REGISTRAR IMAGEN EN MYSQL

    const connection = await dbInmuebles.getConnection();

    let imagenId: number;
    let esPortada: boolean;

    try {

      await connection.beginTransaction();

      const [propiedad] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM propiedades WHERE id = ? FOR UPDATE",
        [propiedadId]
      );

      if (propiedad.length === 0) {
        throw new Error("La propiedad ya no existe.");
      }

      const [imagenes] = await connection.execute<RowDataPacket[]>(
        `SELECT COUNT(*) AS total,
                COALESCE(MAX(orden), -1) AS ultimoOrden
         FROM imagenes_propiedades
         WHERE propiedad_id = ?`,
        [propiedadId]
      );

      esPortada = Number(imagenes[0].total) === 0;

      const orden = Number(imagenes[0].ultimoOrden) + 1;

      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO imagenes_propiedades
         (propiedad_id, url, es_portada, orden)
         VALUES (?, ?, ?, ?)`,
        [propiedadId, url, esPortada ? 1 : 0, orden]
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

    if (savedFilePath) {
      await unlink(savedFilePath).catch(() => {});
    }

    console.error("Error al subir imagen:", error);

    return NextResponse.json(
      { success: false, message: "Error al subir la imagen." },
      { status: 500 }
    );

  }
}

// ======================================================
// PUT: CAMBIAR FOTOGRAFÍA DE PORTADA
// ======================================================

export async function PUT(request: Request) {

  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { success: false, message: "Operación no habilitada." },
      { status: 403 }
    );
  }

  try {

    const body = await request.json();

    const id = body.id;
    const propiedadId = body.propiedad_id;

    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      !Number.isSafeInteger(propiedadId) ||
      propiedadId <= 0
    ) {
      return NextResponse.json(
        { success: false, message: "Identificadores inválidos." },
        { status: 400 }
      );
    }

    const connection = await dbInmuebles.getConnection();

    try {

      await connection.beginTransaction();

      const [propiedades] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM propiedades WHERE id = ? FOR UPDATE",
        [propiedadId]
      );

      if (propiedades.length === 0) {

        await connection.rollback();

        return NextResponse.json(
          { success: false, message: "Propiedad no encontrada." },
          { status: 404 }
        );
      }

      const [imagenes] = await connection.execute<RowDataPacket[]>(
        `SELECT id FROM imagenes_propiedades
         WHERE id = ? AND propiedad_id = ?`,
        [id, propiedadId]
      );

      if (imagenes.length === 0) {

        await connection.rollback();

        return NextResponse.json(
          { success: false, message: "Imagen no encontrada." },
          { status: 404 }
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

    return NextResponse.json(
      { success: false, message: "Error al cambiar la portada." },
      { status: 500 }
    );

  }
}

// ======================================================
// PATCH: GUARDAR ORDEN DE FOTOGRAFÍAS
// ======================================================

export async function PATCH(request: Request) {

  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { success: false, message: "Operación no habilitada." },
      { status: 403 }
    );
  }

  try {

    const body = await request.json().catch(() => null);

    const propiedadId = body?.propiedad_id;
    const ids = body?.imagenes;

    // VALIDAR DATOS RECIBIDOS

    if (
      !Number.isSafeInteger(propiedadId) ||
      propiedadId <= 0 ||
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.some((id) => !Number.isSafeInteger(id) || id <= 0)
    ) {

      return NextResponse.json(
        { success: false, message: "Datos de ordenamiento inválidos." },
        { status: 400 }
      );

    }

    // EVITAR IDENTIFICADORES DUPLICADOS

    if (new Set(ids).size !== ids.length) {

      return NextResponse.json(
        { success: false, message: "Existen imágenes duplicadas." },
        { status: 400 }
      );

    }

    const connection = await dbInmuebles.getConnection();

    try {

      await connection.beginTransaction();

      // BLOQUEAR PROPIEDAD

      const [propiedades] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM propiedades WHERE id = ? FOR UPDATE",
        [propiedadId]
      );

      if (propiedades.length === 0) {

        await connection.rollback();

        return NextResponse.json(
          { success: false, message: "Propiedad no encontrada." },
          { status: 404 }
        );

      }

      // CONSULTAR FOTOGRAFÍAS REALES

      const [imagenes] = await connection.execute<RowDataPacket[]>(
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

        return NextResponse.json(
          {
            success: false,
            message: "La galería ha cambiado. Recarga las fotografías.",
          },
          { status: 409 }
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

    return NextResponse.json(
      { success: false, message: "Error al guardar el orden." },
      { status: 500 }
    );

  }
}

// ======================================================
// DELETE: ELIMINAR FOTOGRAFÍA
// ======================================================

export async function DELETE(request: Request) {

  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { success: false, message: "Operación no habilitada." },
      { status: 403 }
    );
  }

  try {

    const { searchParams } = new URL(request.url);

    const id = Number(searchParams.get("id"));
    const propiedadId = Number(searchParams.get("propiedad_id"));

    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      !Number.isSafeInteger(propiedadId) ||
      propiedadId <= 0
    ) {
      return NextResponse.json(
        { success: false, message: "Identificadores inválidos." },
        { status: 400 }
      );
    }

    const connection = await dbInmuebles.getConnection();

    let filePath: string;

    try {

      await connection.beginTransaction();

      // BLOQUEAR PROPIEDAD

      const [propiedades] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM propiedades WHERE id = ? FOR UPDATE",
        [propiedadId]
      );

      if (propiedades.length === 0) {

        await connection.rollback();

        return NextResponse.json(
          { success: false, message: "Propiedad no encontrada." },
          { status: 404 }
        );

      }

      // BUSCAR FOTOGRAFÍA

      const [imagenes] = await connection.execute<RowDataPacket[]>(
        `SELECT * FROM imagenes_propiedades
         WHERE id = ? AND propiedad_id = ?`,
        [id, propiedadId]
      );

      if (imagenes.length === 0) {

        await connection.rollback();

        return NextResponse.json(
          { success: false, message: "Imagen no encontrada." },
          { status: 404 }
        );

      }

      const imagen = imagenes[0];

      // VALIDAR RUTA DEL ARCHIVO

      const fileName = path.basename(imagen.url);

      const formatoValido =
        /^inmueble-\d+-[a-f0-9-]{36}\.(jpg|png|webp)$/i;

      if (
        !formatoValido.test(fileName) ||
        !fileName.startsWith(`inmueble-${propiedadId}-`) ||
        imagen.url !== `/images-srv/${fileName}`
      ) {

        await connection.rollback();

        return NextResponse.json(
          { success: false, message: "Ruta de imagen inválida." },
          { status: 400 }
        );

      }

      filePath = path.join(UPLOAD_DIR, fileName);

      // ELIMINAR REGISTRO

      await connection.execute(
        `DELETE FROM imagenes_propiedades
         WHERE id = ? AND propiedad_id = ?`,
        [id, propiedadId]
      );

      // ASIGNAR OTRA PORTADA SI ES NECESARIO

      if (Boolean(imagen.es_portada)) {

        const [restantes] = await connection.execute<RowDataPacket[]>(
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

      console.error("No se pudo eliminar el archivo:", error);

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

    return NextResponse.json(
      { success: false, message: "Error al eliminar imagen." },
      { status: 500 }
    );

  }
}
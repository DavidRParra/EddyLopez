import { NextResponse } from "next/server";
import dbInmuebles from "@/app/lib/db-inmuebles";
import type { RowDataPacket, ResultSetHeader } from "mysql2";

// TIPOS DE CATÁLOGOS PERMITIDOS

type Catalogo = "ubicaciones" | "tipos_propiedad";

interface OpcionCatalogo extends RowDataPacket {
  id: number;
  nombre: string;
  activo: number;
  creado_en: Date;
}

// CONFIGURACIÓN DE CADA CATÁLOGO

const configuraciones = {
  ubicaciones: {
    tabla: "ubicaciones",
    relacion: "ubicacion_id",
    campoAnterior: "ciudad_sector",
  },
  tipos_propiedad: {
    tabla: "tipos_propiedad",
    relacion: "tipo_propiedad_id",
    campoAnterior: "tipo_propiedad",
  },
} as const;

// NORMALIZAR NOMBRE

function normalizarNombre(nombre: unknown): string {
  if (typeof nombre !== "string") {
    return "";
  }

  return nombre.trim().replace(/\s+/g, " ");
}

// VALIDAR ID

function idValido(id: unknown): id is number {
  return (
    typeof id === "number" &&
    Number.isSafeInteger(id) &&
    id > 0
  );
}

// CONTROL TEMPORAL DE SEGURIDAD

function operacionBloqueada() {
  return process.env.NODE_ENV !== "development";
}

// MANEJAR ERRORES

function manejarError(error: unknown) {
  console.error("Error en catálogo:", error);

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ER_DUP_ENTRY"
  ) {
    return NextResponse.json(
      {
        success: false,
        message: "Ya existe una opción con ese nombre.",
      },
      { status: 409 }
    );
  }

  return NextResponse.json(
    {
      success: false,
      message: "Error interno del servidor.",
    },
    { status: 500 }
  );
}

// ======================================================
// CREAR CONTROLADORES DEL CATÁLOGO
// ======================================================

export function crearCatalogo(catalogo: Catalogo) {

  const { tabla, relacion, campoAnterior } =
    configuraciones[catalogo];

  // ====================================================
  // GET: CONSULTAR OPCIONES
  // ====================================================

  async function GET(request: Request) {

    try {

      const { searchParams } = new URL(request.url);

      const incluirInactivos =
        searchParams.get("todos") === "true";

      if (incluirInactivos && operacionBloqueada()) {
        return NextResponse.json(
          {
            success: false,
            message: "Operación no habilitada.",
          },
          { status: 403 }
        );
      }

      const [rows] =
        await dbInmuebles.execute<OpcionCatalogo[]>(
          `SELECT id, nombre, activo, creado_en
           FROM ${tabla}
           ${incluirInactivos ? "" : "WHERE activo = 1"}
           ORDER BY nombre ASC`
        );

      const opciones = rows.map((opcion) => ({
        id: opcion.id,
        nombre: opcion.nombre,
        activo: Boolean(opcion.activo),
        creado_en: opcion.creado_en,
      }));

      return NextResponse.json({
        success: true,
        [catalogo]: opciones,
      });

    } catch (error) {

      return manejarError(error);

    }
  }

  // ====================================================
  // POST: REGISTRAR NUEVA OPCIÓN
  // ====================================================

  async function POST(request: Request) {

    if (operacionBloqueada()) {
      return NextResponse.json(
        {
          success: false,
          message: "Operación no habilitada.",
        },
        { status: 403 }
      );
    }

    try {

      const body = await request.json().catch(() => null);

      const nombre = normalizarNombre(body?.nombre);

      if (!nombre || nombre.length > 100) {
        return NextResponse.json(
          {
            success: false,
            message: "El nombre debe tener entre 1 y 100 caracteres.",
          },
          { status: 400 }
        );
      }

      const [result] =
        await dbInmuebles.execute<ResultSetHeader>(
          `INSERT INTO ${tabla} (nombre, activo)
           VALUES (?, 1)`,
          [nombre]
        );

      return NextResponse.json(
        {
          success: true,
          message: "Opción registrada correctamente.",
          id: result.insertId,
          nombre,
          activo: true,
        },
        { status: 201 }
      );

    } catch (error) {

      return manejarError(error);

    }
  }

  // ====================================================
  // PUT: EDITAR NOMBRE
  // ====================================================

  async function PUT(request: Request) {

    if (operacionBloqueada()) {
      return NextResponse.json(
        {
          success: false,
          message: "Operación no habilitada.",
        },
        { status: 403 }
      );
    }

    try {

      const body = await request.json().catch(() => null);

      const id = body?.id;
      const nombre = normalizarNombre(body?.nombre);

      if (!idValido(id)) {
        return NextResponse.json(
          {
            success: false,
            message: "ID inválido.",
          },
          { status: 400 }
        );
      }

      if (!nombre || nombre.length > 100) {
        return NextResponse.json(
          {
            success: false,
            message: "El nombre debe tener entre 1 y 100 caracteres.",
          },
          { status: 400 }
        );
      }

      const connection = await dbInmuebles.getConnection();

      try {

        await connection.beginTransaction();

        // CONSULTAR OPCIÓN EXISTENTE

        const [opciones] =
          await connection.execute<OpcionCatalogo[]>(
            `SELECT id, nombre
             FROM ${tabla}
             WHERE id = ?
             FOR UPDATE`,
            [id]
          );

        if (opciones.length === 0) {

          await connection.rollback();

          return NextResponse.json(
            {
              success: false,
              message: "Opción no encontrada.",
            },
            { status: 404 }
          );
        }

        const nombreAnterior = opciones[0].nombre;

        // ACTUALIZAR CATÁLOGO

        await connection.execute(
          `UPDATE ${tabla}
           SET nombre = ?
           WHERE id = ?`,
          [nombre, id]
        );

        // SINCRONIZAR COLUMNAS ANTIGUAS
        // DURANTE LA MIGRACIÓN

        await connection.execute(
          `UPDATE propiedades
           SET ${campoAnterior} = ?
           WHERE ${relacion} = ?
           OR (
             ${relacion} IS NULL
             AND CONVERT(TRIM(${campoAnterior}) USING utf8mb4)
                 COLLATE utf8mb4_unicode_ci = ?
           )`,
          [nombre, id, nombreAnterior]
        );

        await connection.commit();

        return NextResponse.json({
          success: true,
          message: "Opción actualizada correctamente.",
        });

      } catch (error) {

        await connection.rollback();

        throw error;

      } finally {

        connection.release();

      }

    } catch (error) {

      return manejarError(error);

    }
  }

  // ====================================================
  // PATCH: ACTIVAR O DESACTIVAR OPCIÓN
  // ====================================================

  async function PATCH(request: Request) {

    if (operacionBloqueada()) {
      return NextResponse.json(
        {
          success: false,
          message: "Operación no habilitada.",
        },
        { status: 403 }
      );
    }

    try {

      const body = await request.json().catch(() => null);

      const id = body?.id;
      const activo = body?.activo;

      if (!idValido(id) || typeof activo !== "boolean") {
        return NextResponse.json(
          {
            success: false,
            message: "Datos inválidos.",
          },
          { status: 400 }
        );
      }

      const [result] =
        await dbInmuebles.execute<ResultSetHeader>(
          `UPDATE ${tabla}
           SET activo = ?
           WHERE id = ?`,
          [activo ? 1 : 0, id]
        );

      if (result.affectedRows === 0) {

        const [opciones] =
          await dbInmuebles.execute<OpcionCatalogo[]>(
            `SELECT id FROM ${tabla} WHERE id = ?`,
            [id]
          );

        if (opciones.length === 0) {
          return NextResponse.json(
            {
              success: false,
              message: "Opción no encontrada.",
            },
            { status: 404 }
          );
        }

      }

      return NextResponse.json({
        success: true,
        message: activo
          ? "Opción activada correctamente."
          : "Opción desactivada correctamente.",
      });

    } catch (error) {

      return manejarError(error);

    }
  }

  return {
    GET,
    POST,
    PUT,
    PATCH,
  };
}
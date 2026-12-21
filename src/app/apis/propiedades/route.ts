import { NextResponse } from "next/server";
import dbInmuebles from "@/app/lib/db-inmuebles";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { sanitizarDescripcion } from "@/app/lib/sanitizar-descripcion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ======================================================
// INTERFACES
// ======================================================

interface OpcionCatalogo extends RowDataPacket {
  id: number;
  nombre: string;
  activo: number;
}

interface PropiedadExistente extends RowDataPacket {
  id: number;
  codigo: string;
  ubicacion_id: number | null;
  tipo_propiedad_id: number | null;
  ciudad_sector: string;
  tipo_propiedad: string;
}

// ======================================================
// FUNCIONES AUXILIARES
// ======================================================

function respuestaError(message: string, status = 400) {
  return NextResponse.json(
    {
      success: false,
      message,
    },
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

function operacionBloqueada() {
  return process.env.NODE_ENV !== "development";
}

function textoValido(valor: unknown, maxLength: number) {
  return (
    typeof valor === "string" &&
    valor.trim().length > 0 &&
    valor.trim().length <= maxLength
  );
}

function enteroOpcionalValido(valor: unknown) {
  return (
    valor == null ||
    (
      typeof valor === "number" &&
      Number.isInteger(valor) &&
      valor >= 0 &&
      valor <= 2147483647
    )
  );
}

function decimalOpcionalValido(valor: unknown, maximo: number) {
  return (
    valor == null ||
    (
      typeof valor === "number" &&
      Number.isFinite(valor) &&
      valor >= 0 &&
      valor <= maximo
    )
  );
}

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
// GET: CONSULTAR PROPIEDADES DISPONIBLES
// ======================================================

export async function GET() {
  try {
    const [rows] = await dbInmuebles.query<RowDataPacket[]>(
      `SELECT
        p.*,

        COALESCE(u.nombre, p.ciudad_sector) AS ciudad_sector,

        COALESCE(t.nombre, p.tipo_propiedad) AS tipo_propiedad,

        (
          SELECT i.url
          FROM imagenes_propiedades i
          WHERE i.propiedad_id = p.id
          ORDER BY i.es_portada DESC, i.orden ASC, i.id ASC
          LIMIT 1
        ) AS portada

      FROM propiedades p

      LEFT JOIN ubicaciones u
        ON p.ubicacion_id = u.id

      LEFT JOIN tipos_propiedad t
        ON p.tipo_propiedad_id = t.id

      WHERE p.estado = 'disponible'

      ORDER BY p.destacada DESC, p.creado_en DESC`
    );

    const propiedades = rows.map((propiedad) => ({
      ...propiedad,

      precio: Number(propiedad.precio),

      banos: propiedad.banos !== null
        ? Number(propiedad.banos)
        : null,

      tamano: propiedad.tamano !== null
        ? Number(propiedad.tamano)
        : null,

      destacada: Boolean(propiedad.destacada),
    }));

    return NextResponse.json({
      success: true,
      propiedades,
    });

  } catch (error) {
    console.error("Error al obtener propiedades:", error);

    return respuestaError(
      "Error al obtener las propiedades.",
      500
    );
  }
}

// ======================================================
// FUNCIÓN COMPARTIDA: REGISTRAR Y ACTUALIZAR
// ======================================================

async function guardarPropiedad(
  request: Request,
  editar: boolean
) {

  // PERMITIR ESCRITURAS ÚNICAMENTE EN DESARROLLO

  if (operacionBloqueada()) {
    return respuestaError(
      "Operación no habilitada.",
      403
    );
  }

  try {
    const body = await request.json().catch(() => null);

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return respuestaError("Datos del formulario inválidos.");
    }

    const {
      id,
      codigo,
      slug,
      nombre,
      ubicacion_id,
      tipo_propiedad_id,
      direccion,
      descripcion,
      habitaciones,
      banos,
      parqueos,
      niveles,
      tamano,
      unidad_tamano,
      moneda,
      precio,
      tipo,
      estado,
      destacada,
    } = body;

    // ==================================================
    // VALIDAR ID DE PROPIEDAD
    // ==================================================

    if (editar && !idValido(id)) {
      return respuestaError("ID de propiedad inválido.");
    }

    // ==================================================
    // VALIDAR CAMPOS OBLIGATORIOS
    // ==================================================

    if (
      !textoValido(codigo, 50) ||
      !textoValido(slug, 200) ||
      !textoValido(nombre, 100) ||
      !textoValido(direccion, 255)
    ) {
      return respuestaError(
        "Completa correctamente los campos obligatorios."
      );
    }

    // VALIDAR FORMATO DEL SLUG

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim())) {
      return respuestaError("El formato del slug es inválido.");
    }

    // ==================================================
    // VALIDAR IDENTIFICADORES DE CATÁLOGOS
    // ==================================================

    if (!idValido(ubicacion_id)) {
      return respuestaError("Selecciona una ubicación válida.");
    }

    if (!idValido(tipo_propiedad_id)) {
      return respuestaError(
        "Selecciona un tipo de propiedad válido."
      );
    }

    // ==================================================
    // VALIDAR PRECIO
    // ==================================================

    if (
      typeof precio !== "number" ||
      !Number.isFinite(precio) ||
      precio <= 0 ||
      precio > 999999999999.99
    ) {
      return respuestaError("Introduce un precio válido.");
    }

    // ==================================================
    // VALIDAR INFORMACIÓN COMERCIAL
    // ==================================================

    const estadoFinal = estado ?? "disponible";

    if (
      !["USD", "DOP"].includes(moneda) ||
      !["venta", "alquiler"].includes(tipo) ||
      !["disponible", "vendido", "alquilado"].includes(estadoFinal)
    ) {
      return respuestaError(
        "Moneda, operación o estado inválido."
      );
    }

    if (
      destacada !== undefined &&
      typeof destacada !== "boolean"
    ) {
      return respuestaError(
        "El valor de propiedad destacada es inválido."
      );
    }

    // ==================================================
    // VALIDAR CARACTERÍSTICAS
    // ==================================================

    if (
      !enteroOpcionalValido(habitaciones) ||
      !enteroOpcionalValido(parqueos) ||
      !enteroOpcionalValido(niveles) ||
      !decimalOpcionalValido(banos, 99.9) ||
      !decimalOpcionalValido(tamano, 99999999.99)
    ) {
      return respuestaError(
        "Las características numéricas son inválidas."
      );
    }

    // ==================================================
    // VALIDAR DESCRIPCIÓN
    // ==================================================

    if (
      descripcion != null &&
      (
        typeof descripcion !== "string" ||
        Buffer.byteLength(descripcion, "utf8") > 65535
      )
    ) {
      return respuestaError(
        "La descripción es inválida o demasiado larga."
      );
    }

    // ==================================================
    // SANITIZAR DESCRIPCIÓN HTML
    // ==================================================

    const descripcionSegura = sanitizarDescripcion(descripcion);

    // VALIDAR TAMAÑO DESPUÉS DE SANITIZAR

    if (
      descripcionSegura !== null &&
      Buffer.byteLength(descripcionSegura, "utf8") > 65535
    ) {
      return respuestaError(
        "La descripción con formato es demasiado extensa."
      );
    }

    // ==================================================
    // VALIDAR UNIDAD DE TAMAÑO
    // ==================================================

    const unidadFinal = unidad_tamano ?? "m²";

    if (!["m²", "ft²", "tareas"].includes(unidadFinal)) {
      return respuestaError("Unidad de tamaño inválida.");
    }

    // ==================================================
    // INICIAR CONEXIÓN Y TRANSACCIÓN
    // ==================================================

    const connection = await dbInmuebles.getConnection();

    try {
      await connection.beginTransaction();

      // ================================================
      // CONSULTAR Y BLOQUEAR UBICACIÓN
      // ================================================

      const [ubicaciones] = await connection.execute<OpcionCatalogo[]>(
        `SELECT id, nombre, activo
         FROM ubicaciones
         WHERE id = ?
         FOR UPDATE`,
        [ubicacion_id]
      );

      if (ubicaciones.length === 0) {
        await connection.rollback();

        return respuestaError(
          "La ubicación seleccionada no existe."
        );
      }

      const ubicacion = ubicaciones[0];

      // ================================================
      // CONSULTAR Y BLOQUEAR TIPO DE PROPIEDAD
      // ================================================

      const [tipos] = await connection.execute<OpcionCatalogo[]>(
        `SELECT id, nombre, activo
         FROM tipos_propiedad
         WHERE id = ?
         FOR UPDATE`,
        [tipo_propiedad_id]
      );

      if (tipos.length === 0) {
        await connection.rollback();

        return respuestaError(
          "El tipo de propiedad seleccionado no existe."
        );
      }

      const tipoPropiedad = tipos[0];

      // ================================================
      // CONSULTAR PROPIEDAD EXISTENTE SI ES EDICIÓN
      // ================================================

      let propiedadActual: PropiedadExistente | null = null;

      if (editar) {
        const [propiedades] =
          await connection.execute<PropiedadExistente[]>(
            `SELECT
              id,
              codigo,
              ubicacion_id,
              tipo_propiedad_id,
              ciudad_sector,
              tipo_propiedad
             FROM propiedades
             WHERE id = ?
             FOR UPDATE`,
            [id]
          );

        if (propiedades.length === 0) {
          await connection.rollback();

          return respuestaError(
            "Propiedad no encontrada.",
            404
          );
        }

        propiedadActual = propiedades[0];
      }

      // ================================================
      // VALIDAR UBICACIÓN ACTIVA
      // ================================================

      const conservaUbicacion =
        propiedadActual !== null &&
        (
          propiedadActual.ubicacion_id === ubicacion_id ||
          (
            propiedadActual.ubicacion_id === null &&
            propiedadActual.ciudad_sector === ubicacion.nombre
          )
        );

      if (
        !Boolean(ubicacion.activo) &&
        !conservaUbicacion
      ) {
        await connection.rollback();

        return respuestaError(
          "La ubicación seleccionada está inactiva.",
          409
        );
      }

      // ================================================
      // VALIDAR TIPO DE PROPIEDAD ACTIVO
      // ================================================

      const conservaTipo =
        propiedadActual !== null &&
        (
          propiedadActual.tipo_propiedad_id === tipo_propiedad_id ||
          (
            propiedadActual.tipo_propiedad_id === null &&
            propiedadActual.tipo_propiedad === tipoPropiedad.nombre
          )
        );

      if (
        !Boolean(tipoPropiedad.activo) &&
        !conservaTipo
      ) {
        await connection.rollback();

        return respuestaError(
          "El tipo de propiedad seleccionado está inactivo.",
          409
        );
      }

      // ================================================
      // PREPARAR DATOS
      // ================================================

      const valores = [
        codigo.trim(),
        slug.trim(),
        nombre.trim(),

        // NOMBRES OBTENIDOS DIRECTAMENTE DE MYSQL

        tipoPropiedad.nombre,
        ubicacion.nombre,
        direccion.trim(),

        // DESCRIPCIÓN HTML SANITIZADA

        descripcionSegura,

        habitaciones ?? null,
        banos ?? null,
        parqueos ?? null,
        niveles ?? null,
        tamano ?? null,
        unidadFinal,
        moneda,
        precio,
        tipo,
        estadoFinal,
        destacada === true ? 1 : 0,

        // RELACIONES DE CATÁLOGOS

        ubicacion.id,
        tipoPropiedad.id,
      ];

      // ================================================
      // ACTUALIZAR PROPIEDAD
      // ================================================

      if (editar) {
        await connection.execute<ResultSetHeader>(
          `UPDATE propiedades SET

            codigo = ?,
            slug = ?,
            nombre = ?,
            tipo_propiedad = ?,
            ciudad_sector = ?,
            direccion = ?,
            descripcion = ?,
            habitaciones = ?,
            banos = ?,
            parqueos = ?,
            niveles = ?,
            tamano = ?,
            unidad_tamano = ?,
            moneda = ?,
            precio = ?,
            tipo = ?,
            estado = ?,
            destacada = ?,
            ubicacion_id = ?,
            tipo_propiedad_id = ?

          WHERE id = ?`,
          [...valores, id]
        );

        await connection.commit();

        return NextResponse.json({
          success: true,
          message: "Propiedad actualizada correctamente.",
          id,
        });
      }

      // ================================================
      // REGISTRAR NUEVA PROPIEDAD
      // ================================================

      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO propiedades (

          codigo,
          slug,
          nombre,
          tipo_propiedad,
          ciudad_sector,
          direccion,
          descripcion,
          habitaciones,
          banos,
          parqueos,
          niveles,
          tamano,
          unidad_tamano,
          moneda,
          precio,
          tipo,
          estado,
          destacada,
          ubicacion_id,
          tipo_propiedad_id

        ) VALUES (
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?
        )`,
        valores
      );

      await connection.commit();

      return NextResponse.json(
        {
          success: true,
          message: "Propiedad registrada correctamente.",
          id: result.insertId,
        },
        { status: 201 }
      );

    } catch (error) {
      await connection.rollback();
      throw error;

    } finally {
      connection.release();
    }

  } catch (error) {
    console.error(
      editar
        ? "Error al actualizar propiedad:"
        : "Error al registrar propiedad:",
      error
    );

    const codigoError = obtenerCodigoError(error);

    if (codigoError === "ER_DUP_ENTRY") {
      return respuestaError(
        "El código o slug ya está registrado.",
        409
      );
    }

    if (codigoError === "ER_NO_REFERENCED_ROW_2") {
      return respuestaError(
        "La ubicación o el tipo de propiedad ya no existe.",
        409
      );
    }

    if (
      codigoError === "ER_LOCK_DEADLOCK" ||
      codigoError === "ER_LOCK_WAIT_TIMEOUT"
    ) {
      return respuestaError(
        "Los datos están siendo modificados. Intenta guardar nuevamente.",
        409
      );
    }

    return respuestaError(
      editar
        ? "Error al actualizar la propiedad."
        : "Error al registrar la propiedad.",
      500
    );
  }
}

// ======================================================
// POST: REGISTRAR PROPIEDAD
// ======================================================

export async function POST(request: Request) {
  return guardarPropiedad(request, false);
}

// ======================================================
// PUT: ACTUALIZAR PROPIEDAD
// ======================================================

export async function PUT(request: Request) {
  return guardarPropiedad(request, true);
}

// ======================================================
// DELETE: ELIMINAR PROPIEDAD CON DOBLE VERIFICACIÓN
// ======================================================

export async function DELETE(request: Request) {

  // PERMITIR ÚNICAMENTE EN DESARROLLO

  if (operacionBloqueada()) {
    return respuestaError(
      "Operación no habilitada.",
      403
    );
  }

  // OBTENER ID

  const { searchParams } = new URL(request.url);

  const id = Number(searchParams.get("id"));

  if (!idValido(id)) {
    return respuestaError("ID inválido.");
  }

  // OBTENER DATOS DE CONFIRMACIÓN

  const body = await request.json().catch(() => null);

  // PRIMERA VERIFICACIÓN

  if (
    !body ||
    body.confirmado !== true ||
    typeof body.codigo !== "string" ||
    !body.codigo.trim()
  ) {
    return respuestaError(
      "Debes confirmar la eliminación e introducir el código."
    );
  }

  // DIRECTORIO LOCAL

  const directorio = path.join(
    process.cwd(),
    "public",
    "images-srv"
  );

  const archivos: string[] = [];

  try {
    const connection = await dbInmuebles.getConnection();

    try {

      // INICIAR TRANSACCIÓN

      await connection.beginTransaction();

      // CONSULTAR Y BLOQUEAR PROPIEDAD

      const [propiedades] =
        await connection.execute<RowDataPacket[]>(
          `SELECT id, codigo
           FROM propiedades
           WHERE id = ?
           FOR UPDATE`,
          [id]
        );

      if (propiedades.length === 0) {
        await connection.rollback();

        return respuestaError(
          "Propiedad no encontrada.",
          404
        );
      }

      // SEGUNDA VERIFICACIÓN

      if (propiedades[0].codigo !== body.codigo) {
        await connection.rollback();

        return respuestaError(
          "El código de confirmación no coincide."
        );
      }

      // CONSULTAR FOTOGRAFÍAS

      const [imagenes] =
        await connection.execute<RowDataPacket[]>(
          `SELECT id, url
           FROM imagenes_propiedades
           WHERE propiedad_id = ?`,
          [id]
        );

      // VALIDAR RUTAS DE ARCHIVOS

      const patron = new RegExp(
        `^/images-srv/inmueble-${id}-[a-f0-9-]{36}\\.(jpg|jpeg|png|webp)$`,
        "i"
      );

      for (const imagen of imagenes) {
        if (
          typeof imagen.url !== "string" ||
          !patron.test(imagen.url)
        ) {
          await connection.rollback();

          return respuestaError(
            "La propiedad contiene una ruta de imagen inválida.",
            409
          );
        }

        archivos.push(
          path.join(
            directorio,
            path.basename(imagen.url)
          )
        );
      }

      // ELIMINAR REGISTROS DE FOTOGRAFÍAS

      await connection.execute<ResultSetHeader>(
        "DELETE FROM imagenes_propiedades WHERE propiedad_id = ?",
        [id]
      );

      // ELIMINAR PROPIEDAD

      await connection.execute<ResultSetHeader>(
        "DELETE FROM propiedades WHERE id = ?",
        [id]
      );

      // CONFIRMAR TRANSACCIÓN

      await connection.commit();

    } catch (error) {
      await connection.rollback();
      throw error;

    } finally {
      connection.release();
    }

    // ELIMINAR ARCHIVOS FÍSICOS

    let archivosEliminados = 0;
    let archivosNoEncontrados = 0;

    const archivosFallidos: string[] = [];

    for (const archivo of archivos) {
      try {
        await unlink(archivo);

        archivosEliminados++;

      } catch (error) {
        if (obtenerCodigoError(error) === "ENOENT") {
          archivosNoEncontrados++;

        } else {
          archivosFallidos.push(
            path.basename(archivo)
          );

          console.error(
            "Error al eliminar archivo:",
            error
          );
        }
      }
    }

    // RESPUESTA FINAL

    return NextResponse.json({
      success: true,

      message:
        archivosFallidos.length > 0 ||
        archivosNoEncontrados > 0

          ? "Propiedad eliminada, pero algunos archivos requieren revisión."

          : "Propiedad eliminada correctamente.",

      archivosEliminados,
      archivosNoEncontrados,
      archivosFallidos,
    });

  } catch (error) {
    console.error(
      "Error al eliminar propiedad:",
      error
    );

    return respuestaError(
      "Error al eliminar la propiedad.",
      500
    );
  }
}
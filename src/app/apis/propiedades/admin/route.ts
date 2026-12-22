import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import dbInmuebles from "@/app/lib/db-inmuebles";
import type { RowDataPacket } from "mysql2";

import {
  verificarSesion,
  SESSION_COOKIE,
} from "@/app/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ======================================================
// GET: CONSULTAR PROPIEDADES ADMINISTRATIVAS
// ======================================================

export async function GET(request: NextRequest) {

  // OBTENER TOKEN DE LA COOKIE

  const token = request.cookies.get(SESSION_COOKIE)?.value;

  // VERIFICAR SESIÓN ADMINISTRATIVA

  const sesion = await verificarSesion(token);

  // BLOQUEAR ACCESO SIN AUTENTICACIÓN

  if (!sesion) {
    return NextResponse.json(
      {
        success: false,
        message: "Sesión inválida o expirada. Inicia sesión nuevamente.",
      },
      { status: 401 }
    );
  }

  try {

    // CONSULTAR PROPIEDADES

    const [rows] = await dbInmuebles.execute<RowDataPacket[]>(
      `SELECT p.*,
        (
          SELECT i.url
          FROM imagenes_propiedades i
          WHERE i.propiedad_id = p.id
          ORDER BY i.es_portada DESC, i.orden ASC, i.id ASC
          LIMIT 1
        ) AS portada,
        (
          SELECT COUNT(*)
          FROM imagenes_propiedades i
          WHERE i.propiedad_id = p.id
        ) AS total_imagenes
      FROM propiedades p
      ORDER BY p.creado_en DESC`
    );

    // CONVERTIR DATOS

    const propiedades = rows.map((propiedad) => ({
      ...propiedad,
      precio: Number(propiedad.precio),
      banos: propiedad.banos === null ? null : Number(propiedad.banos),
      tamano: propiedad.tamano === null ? null : Number(propiedad.tamano),
      destacada: Boolean(propiedad.destacada),
      total_imagenes: Number(propiedad.total_imagenes),
    }));

    // RESPUESTA EXITOSA

    return NextResponse.json(
      {
        success: true,
        propiedades,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );

  } catch (error) {

    console.error("Error al consultar propiedades:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Error al consultar propiedades.",
      },
      { status: 500 }
    );
  }
}
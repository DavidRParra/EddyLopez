import { NextResponse } from "next/server";
import dbInmuebles from "@/app/lib/db-inmuebles";
import type { RowDataPacket } from "mysql2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { success: false, message: "Operación no habilitada." },
      { status: 403 }
    );
  }

  try {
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

    const propiedades = rows.map((propiedad) => ({
      ...propiedad,
      precio: Number(propiedad.precio),
      banos: propiedad.banos === null ? null : Number(propiedad.banos),
      tamano: propiedad.tamano === null ? null : Number(propiedad.tamano),
      destacada: Boolean(propiedad.destacada),
      total_imagenes: Number(propiedad.total_imagenes),
    }));

    return NextResponse.json({
      success: true,
      propiedades,
    });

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
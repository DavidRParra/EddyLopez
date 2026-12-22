import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verificarSesion, SESSION_COOKIE } from "@/app/lib/auth";
import { obtenerEstadisticasAlmacenamiento } from "@/app/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const sesion = await verificarSesion(token);

  if (!sesion) {
    return NextResponse.json(
      {
        success: false,
        error: "Sesión inválida o expirada.",
        message: "Inicia sesión nuevamente.",
      },
      { status: 401 }
    );
  }

  try {
    const estadisticas = await obtenerEstadisticasAlmacenamiento();

    return NextResponse.json(
      {
        success: true,
        ...estadisticas,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );

  } catch (error) {
    console.error("Error al calcular el almacenamiento:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Error al calcular el almacenamiento.",
        message: "No se pudo consultar el almacenamiento.",
      },
      { status: 500 }
    );
  }
}
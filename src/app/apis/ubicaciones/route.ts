import { crearCatalogo } from "@/app/lib/catalogos-inmuebles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const catalogo = crearCatalogo("ubicaciones");

export const GET = catalogo.GET;
export const POST = catalogo.POST;
export const PUT = catalogo.PUT;
export const PATCH = catalogo.PATCH;
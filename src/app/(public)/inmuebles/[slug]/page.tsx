import Link from "next/link";
import { notFound } from "next/navigation";
import dbInmuebles from "@/app/lib/db-inmuebles";
import type { RowDataPacket } from "mysql2";
import { sanitizarDescripcion } from "@/app/lib/sanitizar-descripcion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// TIPADO DE LA PROPIEDAD

interface PropiedadDetalle extends RowDataPacket {
  id: number;
  codigo: string;
  slug: string;
  nombre: string;
  tipo_propiedad: string;
  direccion: string;
  ciudad_sector: string;
  descripcion: string | null;
  habitaciones: number | null;
  banos: number | string | null;
  parqueos: number | null;
  niveles: number | null;
  tamano: number | string | null;
  unidad_tamano: string;
  precio: number | string;
  moneda: "USD" | "DOP";
  tipo: "venta" | "alquiler";
  estado: "disponible" | "vendido" | "alquilado";
  destacada: boolean | number;
  imagen: string | null;
}

// FORMATEAR PRECIO

function formatearPrecio(propiedad: {
  precio: number;
  moneda: "USD" | "DOP";
}) {
  return new Intl.NumberFormat("es-DO", {
    style: "currency",
    currency: propiedad.moneda,
    maximumFractionDigits: 2,
  }).format(propiedad.precio);
}

// PREPARAR DESCRIPCIÓN

function prepararDescripcion(descripcion: string | null) {

  if (!descripcion?.trim()) {
    return null;
  }

  const contieneHTML = /<\/?[a-z][^>]*>/i.test(descripcion);

  // COMPATIBILIDAD CON DESCRIPCIONES ANTERIORES

  if (!contieneHTML) {

    const textoSeguro = descripcion
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n");

    const contenido = `<p>${textoSeguro.replace(/\n/g, "<br>")}</p>`;

    return sanitizarDescripcion(contenido);
  }

  // SANITIZAR ANTES DE MOSTRAR EL HTML

  return sanitizarDescripcion(descripcion);
}

// PÁGINA DE DETALLE

export default async function InmuebleDetallePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {

  const { slug } = await params;
  const identificador = slug.toLowerCase();

  // CONSULTAR PROPIEDAD EN MYSQL

  const [propiedades] = await dbInmuebles.execute<PropiedadDetalle[]>(
    `SELECT p.*,

      COALESCE(u.nombre, p.ciudad_sector) AS ciudad_sector,

      COALESCE(t.nombre, p.tipo_propiedad) AS tipo_propiedad,

      (
        SELECT i.url
        FROM imagenes_propiedades i
        WHERE i.propiedad_id = p.id
        ORDER BY i.es_portada DESC, i.orden ASC, i.id ASC
        LIMIT 1
      ) AS imagen

    FROM propiedades p

    LEFT JOIN ubicaciones u
      ON p.ubicacion_id = u.id

    LEFT JOIN tipos_propiedad t
      ON p.tipo_propiedad_id = t.id

    WHERE p.estado = 'disponible'
      AND (
        LOWER(p.slug) = ?
        OR LOWER(p.codigo) = ?
        OR CAST(p.id AS CHAR) = ?
      )

    ORDER BY
      CASE
        WHEN LOWER(p.slug) = ? THEN 0
        WHEN LOWER(p.codigo) = ? THEN 1
        ELSE 2
      END

    LIMIT 1`,
    [
      identificador,
      identificador,
      identificador,
      identificador,
      identificador,
    ]
  );

  // VALIDAR QUE EXISTA LA PROPIEDAD

  if (propiedades.length === 0) {
    notFound();
  }

  const resultado = propiedades[0];

  // CONVERTIR DATOS NUMÉRICOS

  const propiedad = {
    ...resultado,

    precio: Number(resultado.precio),

    destacada: Boolean(resultado.destacada),

    tamano:
      resultado.tamano !== null
        ? Number(resultado.tamano)
        : null,

    banos:
      resultado.banos !== null
        ? Number(resultado.banos)
        : null,
  };

  // PREPARAR DESCRIPCIÓN SEGURA

  const descripcionSegura = prepararDescripcion(
    propiedad.descripcion
  );

  return (

    <main className="min-h-screen bg-slate-50 text-slate-900">

      <div className="mx-auto max-w-[1400px] px-6 py-12 sm:px-10 lg:px-14">

        {/* VOLVER AL CATÁLOGO */}

        <Link
          href="/inmuebles"
          className="inline-flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-6 py-3.5 text-lg font-bold text-slate-800 shadow-xs transition hover:border-slate-300 hover:bg-slate-100"
        >
          ← Volver a propiedades
        </Link>

        <article className="mt-8 overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-sm">

          {/* FOTO PRINCIPAL */}

          <div className="relative h-80 w-full bg-slate-200 sm:h-[500px] lg:h-[580px]">

            {propiedad.imagen ? (

              <img
                src={propiedad.imagen}
                alt={propiedad.nombre}
                className="h-full w-full object-cover"
              />

            ) : (

              <div className="h-full w-full flex items-center justify-center text-slate-500 text-xl font-medium">

                Fotografía no disponible

              </div>

            )}

            <div className="absolute top-6 left-6 flex flex-wrap gap-3">

              <span className="rounded-xl bg-slate-900/85 px-5 py-2.5 text-base font-semibold text-white backdrop-blur-xs sm:text-lg">

                {propiedad.tipo_propiedad}

              </span>

              <span
                className={`rounded-xl px-5 py-2.5 text-base font-bold capitalize sm:text-lg ${
                  propiedad.tipo === "venta"
                    ? "bg-emerald-600 text-white"
                    : "bg-amber-500 text-slate-950"
                }`}
              >

                {propiedad.tipo}

              </span>

              {propiedad.destacada && (

                <span className="rounded-xl bg-white/95 px-5 py-2.5 text-base font-bold text-slate-900 shadow-xs sm:text-lg">

                  Destacada

                </span>

              )}

            </div>

          </div>

          {/* INFORMACIÓN COMPLETA */}

          <div className="p-8 sm:p-12 lg:p-14">

            <div className="flex flex-col justify-between gap-6 border-b-2 border-slate-100 pb-8 lg:flex-row lg:items-center">

              <div>

                <div className="flex flex-wrap items-center gap-4 text-lg text-slate-500">

                  <span className="font-semibold text-slate-700">

                    {propiedad.ciudad_sector}

                  </span>

                  <span>·</span>

                  <span className="font-mono text-base text-slate-400">

                    Código: {propiedad.codigo}

                  </span>

                </div>

                <h1 className="mt-3 text-4xl font-black tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">

                  {propiedad.nombre}

                </h1>

                <p className="mt-3 text-xl text-slate-600">

                  {propiedad.direccion}

                </p>

              </div>

              {/* PRECIO */}

              <div className="rounded-2xl bg-slate-900 px-8 py-5 text-white">

                <span className="block text-sm font-medium uppercase tracking-wider text-slate-300">

                  Precio ({propiedad.moneda})

                </span>

                <strong className="mt-1 block text-3xl font-black sm:text-4xl">

                  {formatearPrecio(propiedad)}

                </strong>

              </div>

            </div>

            {/* FICHA TÉCNICA */}

            <div className="mt-10 grid grid-cols-2 gap-6 rounded-3xl border-2 border-slate-100 bg-slate-50 p-7 sm:grid-cols-3 lg:grid-cols-5">

              <div>

                <span className="block text-sm font-medium text-slate-500 sm:text-base">

                  Habitaciones

                </span>

                <strong className="mt-1 block text-2xl font-extrabold text-slate-900 sm:text-3xl">

                  {propiedad.habitaciones ?? "N/A"}

                </strong>

              </div>

              <div>

                <span className="block text-sm font-medium text-slate-500 sm:text-base">

                  Baños

                </span>

                <strong className="mt-1 block text-2xl font-extrabold text-slate-900 sm:text-3xl">

                  {propiedad.banos ?? "N/A"}

                </strong>

              </div>

              <div>

                <span className="block text-sm font-medium text-slate-500 sm:text-base">

                  Parqueos

                </span>

                <strong className="mt-1 block text-2xl font-extrabold text-slate-900 sm:text-3xl">

                  {propiedad.parqueos ?? "N/A"}

                </strong>

              </div>

              <div>

                <span className="block text-sm font-medium text-slate-500 sm:text-base">

                  Niveles

                </span>

                <strong className="mt-1 block text-2xl font-extrabold text-slate-900 sm:text-3xl">

                  {propiedad.niveles ?? "N/A"}

                </strong>

              </div>

              <div>

                <span className="block text-sm font-medium text-slate-500 sm:text-base">

                  Tamaño

                </span>

                <strong className="mt-1 block text-2xl font-extrabold text-slate-900 sm:text-3xl">

                  {propiedad.tamano !== null
                    ? `${propiedad.tamano.toLocaleString("en-US")} ${propiedad.unidad_tamano}`
                    : "N/A"}

                </strong>

              </div>

            </div>

            {/* DESCRIPCIÓN ENRIQUECIDA */}

            <section className="mt-10">

              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">

                Descripción de la propiedad

              </h2>

              {descripcionSegura ? (

                <div
                  className="mt-6 max-w-none break-words text-lg leading-relaxed text-slate-700 sm:text-xl [&_p]:my-3 [&_h2]:mt-8 [&_h2]:mb-4 [&_h2]:text-3xl [&_h2]:font-bold [&_h2]:text-[#002861] [&_h3]:mt-6 [&_h3]:mb-3 [&_h3]:text-2xl [&_h3]:font-bold [&_h3]:text-slate-900 [&_h4]:mt-5 [&_h4]:mb-2 [&_h4]:text-xl [&_h4]:font-bold [&_strong]:font-bold [&_strong]:text-slate-900 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-8 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-8 [&_li]:my-2 [&_li>p]:my-0 [&_a]:text-[#002861] [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:my-5 [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-5 [&_blockquote]:italic [&_hr]:my-6 [&_hr]:border-slate-200 [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-slate-100 [&_pre]:p-4 [&_code]:text-base"
                  dangerouslySetInnerHTML={{
                    __html: descripcionSegura,
                  }}
                />

              ) : (

                <p className="mt-4 text-xl leading-relaxed text-slate-500">

                  Descripción no disponible.

                </p>

              )}

            </section>

          </div>

        </article>

      </div>

    </main>

  );

}
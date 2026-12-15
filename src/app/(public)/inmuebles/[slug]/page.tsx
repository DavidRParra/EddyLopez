import Link from "next/link";
import { notFound } from "next/navigation";
import { PROPIEDADES_MOCK, formatearPrecio } from "../../../../data/propiedades-mock";

export default async function InmuebleDetallePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const identificador = decodeURIComponent(slug).toLowerCase();

  const propiedad = PROPIEDADES_MOCK.find(
    (p) =>
      p.slug.toLowerCase() === identificador ||
      p.codigo.toLowerCase() === identificador ||
      String(p.id) === identificador
  );

  if (!propiedad) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-[1400px] px-6 py-12 sm:px-10 lg:px-14">
        <Link
          href="/inmuebles"
          className="inline-flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-6 py-3.5 text-lg font-bold text-slate-800 shadow-xs transition hover:border-slate-300 hover:bg-slate-100"
        >
          ← Volver a propiedades
        </Link>

        <article className="mt-8 overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-sm">
          {/* Foto principal ampliada */}
          <div className="relative h-80 w-full bg-slate-200 sm:h-[500px] lg:h-[580px]">
            <img
              src={propiedad.imagen}
              alt={propiedad.nombre}
              className="h-full w-full object-cover"
            />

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

          {/* Información completa del inmueble */}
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

              <div className="rounded-2xl bg-slate-900 px-8 py-5 text-white">
                <span className="block text-sm font-medium uppercase tracking-wider text-slate-300">
                  Precio ({propiedad.moneda})
                </span>
                <strong className="mt-1 block text-3xl font-black sm:text-4xl">
                  {formatearPrecio(propiedad)}
                </strong>
              </div>
            </div>

            {/* Ficha técnica */}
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

            {/* Descripción */}
            <div className="mt-10">
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Descripción de la propiedad
              </h2>
              <p className="mt-4 text-xl leading-relaxed text-slate-700">
                {propiedad.descripcion}
              </p>
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}
"use client";

import React, { useMemo, useState, useEffect } from "react";
import Link from "next/link";

// ======================================================
// TIPADO DE PROPIEDADES
// ======================================================

interface PropiedadPublica {
  id: number;
  codigo: string;
  slug: string;
  nombre: string;
  tipo_propiedad: string;
  tipo_propiedad_id: number | null;
  ciudad_sector: string;
  ubicacion_id: number | null;
  direccion: string;
  tipo: "venta" | "alquiler";
  moneda: "USD" | "DOP";
  precio: number;
  habitaciones: number | null;
  banos: number | null;
  parqueos: number | null;
  niveles: number | null;
  tamano: number | null;
  unidad_tamano: string;
  portada: string | null;
  destacada: boolean;
  descripcion: string | null;
  estado: "disponible" | "vendido" | "alquilado";
}

interface OpcionFiltro {
  id: string;
  nombre: string;
}

// ======================================================
// FORMATEAR PRECIO
// ======================================================

function formatearPrecio(prop: PropiedadPublica) {

  const prefijo = prop.moneda === "USD" ? "US$" : "RD$";

  const monto = prop.precio.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });

  return `${prefijo} ${monto}`;

}

// ======================================================
// NORMALIZAR TEXTO PARA LAS BÚSQUEDAS
// ======================================================

function normalizarTexto(texto: string) {

  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

}

// ======================================================
// IDENTIFICADORES DE LOS FILTROS
// ======================================================

function obtenerIdUbicacion(prop: PropiedadPublica) {

  return prop.ubicacion_id != null
    ? String(prop.ubicacion_id)
    : `ubicacion-${normalizarTexto(prop.ciudad_sector)}`;

}

function obtenerIdTipo(prop: PropiedadPublica) {

  return prop.tipo_propiedad_id != null
    ? String(prop.tipo_propiedad_id)
    : `tipo-${normalizarTexto(prop.tipo_propiedad)}`;

}

// ======================================================
// PÁGINA PRINCIPAL
// ======================================================

export default function PropiedadesPage() {

  // ESTADOS DE LAS PROPIEDADES

  const [propiedades, setPropiedades] = useState<PropiedadPublica[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reintento, setReintento] = useState(0);

  // ESTADOS DE LOS FILTROS

  const [busquedaNombre, setBusquedaNombre] = useState("");
  const [ciudadSeleccionada, setCiudadSeleccionada] = useState("todas");
  const [tipoInmuebleSeleccionado, setTipoInmuebleSeleccionado] = useState("todos");
  const [operacionSeleccionada, setOperacionSeleccionada] = useState("todas");

  // ======================================================
  // CONSULTAR PROPIEDADES DESDE LA API
  // ======================================================

  useEffect(() => {

    const controller = new AbortController();

    async function cargarPropiedades() {

      setLoading(true);
      setError("");

      try {

        const response = await fetch("/apis/propiedades", {
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await response.json();

        if (
          !response.ok ||
          !data.success ||
          !Array.isArray(data.propiedades)
        ) {

          throw new Error(
            data.message || "No se pudieron cargar las propiedades."
          );

        }

        if (controller.signal.aborted) return;

        const disponibles: PropiedadPublica[] =
          data.propiedades.filter(
            (prop: PropiedadPublica) => prop.estado === "disponible"
          );

        setPropiedades(disponibles);

      } catch (error) {

        if (controller.signal.aborted) return;

        setError(
          error instanceof Error
            ? error.message
            : "Error al cargar las propiedades."
        );

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }

      }

    }

    cargarPropiedades();

    return () => controller.abort();

  }, [reintento]);

  // ======================================================
  // GENERAR UBICACIONES DINÁMICAMENTE
  // ======================================================

  const ciudades = useMemo(() => {

    const opciones = new Map<string, OpcionFiltro>();

    propiedades.forEach((prop) => {

      const id = obtenerIdUbicacion(prop);

      opciones.set(id, {
        id,
        nombre: prop.ciudad_sector,
      });

    });

    return Array.from(opciones.values()).sort(
      (a, b) => a.nombre.localeCompare(b.nombre, "es")
    );

  }, [propiedades]);

  // ======================================================
  // GENERAR TIPOS DE INMUEBLES DINÁMICAMENTE
  // ======================================================

  const tiposInmueble = useMemo(() => {

    const opciones = new Map<string, OpcionFiltro>();

    propiedades.forEach((prop) => {

      const id = obtenerIdTipo(prop);

      opciones.set(id, {
        id,
        nombre: prop.tipo_propiedad,
      });

    });

    return Array.from(opciones.values()).sort(
      (a, b) => a.nombre.localeCompare(b.nombre, "es")
    );

  }, [propiedades]);

  // ======================================================
  // FILTRAR PROPIEDADES
  // ======================================================

  const propiedadesFiltradas = useMemo(() => {

    const termino = normalizarTexto(busquedaNombre);

    return propiedades.filter((prop) => {

      const coincideNombre =
        !termino ||
        normalizarTexto(prop.nombre).includes(termino);

      const coincideCiudad =
        ciudadSeleccionada === "todas" ||
        obtenerIdUbicacion(prop) === ciudadSeleccionada;

      const coincideTipo =
        tipoInmuebleSeleccionado === "todos" ||
        obtenerIdTipo(prop) === tipoInmuebleSeleccionado;

      const coincideOperacion =
        operacionSeleccionada === "todas" ||
        prop.tipo === operacionSeleccionada;

      return (
        coincideNombre &&
        coincideCiudad &&
        coincideTipo &&
        coincideOperacion
      );

    });

  }, [
    propiedades,
    busquedaNombre,
    ciudadSeleccionada,
    tipoInmuebleSeleccionado,
    operacionSeleccionada,
  ]);

  // ======================================================
  // LIMPIAR FILTROS
  // ======================================================

  const limpiarFiltros = () => {

    setBusquedaNombre("");
    setCiudadSeleccionada("todas");
    setTipoInmuebleSeleccionado("todos");
    setOperacionSeleccionada("todas");

  };

  // ======================================================
  // INTERFAZ
  // ======================================================

  return (

    <main className="min-h-screen bg-slate-50 text-slate-900">

      {/* ENCABEZADO */}

      <section className="border-b-2 border-slate-200 bg-white">

        <div className="mx-auto max-w-[1600px] px-6 py-14 sm:px-10 lg:px-14">

          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">

            <div>

              <p className="text-base font-bold uppercase tracking-widest text-[#002861] sm:text-lg">

                Eddy López · Catálogo Inmobiliario

              </p>

              <h1 className="mt-2 text-5xl font-extrabold tracking-tight text-slate-900 sm:text-6xl lg:text-7xl">

                Propiedades Disponibles

              </h1>

              <p className="mt-4 max-w-3xl text-lg text-slate-600 sm:text-xl">

                Explora apartamentos, villas, casas y solares. Busca por nombre o
                filtra por ubicación y tipo de inmueble.

              </p>

            </div>

            {/* CONTADOR DE PROPIEDADES */}

            <div aria-live="polite" className="rounded-2xl border-2 border-slate-200 bg-slate-50 px-6 py-4 text-lg text-slate-700 sm:text-xl">

              {loading ? (

                <span>Cargando propiedades...</span>

              ) : error ? (

                <span>Propiedades no disponibles</span>

              ) : (

                <>

                  Mostrando{" "}

                  <span className="font-extrabold text-slate-900">

                    {propiedadesFiltradas.length}

                  </span>{" "}

                  de{" "}

                  <span className="font-extrabold text-slate-900">

                    {propiedades.length}

                  </span>{" "}

                  propiedades

                </>

              )}

            </div>

          </div>

          {/* BARRA DE BÚSQUEDA Y FILTROS */}

          <div className="mt-10 rounded-3xl border-2 border-slate-200 bg-slate-50/90 p-7 shadow-sm sm:p-8">

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">

              {/* BUSCADOR POR NOMBRE */}

              <div className="lg:col-span-5">

                <label htmlFor="buscar-nombre" className="mb-2.5 block text-base font-semibold text-slate-700 sm:text-lg">

                  Buscar por nombre de propiedad

                </label>

                <div className="relative">

                  <input
                    id="buscar-nombre"
                    type="text"
                    value={busquedaNombre}
                    onChange={(e) => setBusquedaNombre(e.target.value)}
                    placeholder="Ej. Apartamento, Villa..."
                    disabled={loading || !!error}
                    className="w-full rounded-2xl border-2 border-slate-300 bg-white py-4 pr-12 pl-5 text-lg text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10 focus:outline-none sm:text-xl disabled:opacity-60"
                  />

                  {busquedaNombre && (

                    <button
                      type="button"
                      onClick={() => setBusquedaNombre("")}
                      aria-label="Limpiar búsqueda"
                      className="absolute top-1/2 right-4 -translate-y-1/2 rounded-xl px-3 py-1.5 text-lg font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    >

                      ✕

                    </button>

                  )}

                </div>

              </div>

              {/* FILTRO CIUDAD / SECTOR */}

              <div className="lg:col-span-3">

                <label htmlFor="filtro-ciudad" className="mb-2.5 block text-base font-semibold text-slate-700 sm:text-lg">

                  Ciudad / Sector

                </label>

                <select
                  id="filtro-ciudad"
                  value={ciudadSeleccionada}
                  onChange={(e) => setCiudadSeleccionada(e.target.value)}
                  disabled={loading || !!error}
                  className="w-full rounded-2xl border-2 border-slate-300 bg-white px-5 py-4 text-lg text-slate-900 focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10 focus:outline-none sm:text-xl disabled:opacity-60"
                >

                  <option value="todas">

                    Todas las ubicaciones

                  </option>

                  {ciudades.map((ciudad) => (

                    <option key={ciudad.id} value={ciudad.id}>

                      {ciudad.nombre}

                    </option>

                  ))}

                </select>

              </div>

              {/* FILTRO TIPO DE INMUEBLE */}

              <div className="lg:col-span-2">

                <label htmlFor="filtro-tipo" className="mb-2.5 block text-base font-semibold text-slate-700 sm:text-lg">

                  Tipo de inmueble

                </label>

                <select
                  id="filtro-tipo"
                  value={tipoInmuebleSeleccionado}
                  onChange={(e) => setTipoInmuebleSeleccionado(e.target.value)}
                  disabled={loading || !!error}
                  className="w-full rounded-2xl border-2 border-slate-300 bg-white px-5 py-4 text-lg text-slate-900 focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10 focus:outline-none sm:text-xl disabled:opacity-60"
                >

                  <option value="todos">

                    Todos

                  </option>

                  {tiposInmueble.map((tipo) => (

                    <option key={tipo.id} value={tipo.id}>

                      {tipo.nombre}

                    </option>

                  ))}

                </select>

              </div>

              {/* FILTRO OPERACIÓN */}

              <div className="lg:col-span-2">

                <label htmlFor="filtro-operacion" className="mb-2.5 block text-base font-semibold text-slate-700 sm:text-lg">

                  Operación

                </label>

                <select
                  id="filtro-operacion"
                  value={operacionSeleccionada}
                  onChange={(e) => setOperacionSeleccionada(e.target.value)}
                  disabled={loading || !!error}
                  className="w-full rounded-2xl border-2 border-slate-300 bg-white px-5 py-4 text-lg text-slate-900 focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10 focus:outline-none sm:text-xl disabled:opacity-60"
                >

                  <option value="todas">

                    Venta y Alquiler

                  </option>

                  <option value="venta">

                    En Venta

                  </option>

                  <option value="alquiler">

                    En Alquiler

                  </option>

                </select>

              </div>

            </div>

            {/* LIMPIAR FILTROS */}

            {(busquedaNombre ||
              ciudadSeleccionada !== "todas" ||
              tipoInmuebleSeleccionado !== "todos" ||
              operacionSeleccionada !== "todas") && (

                <div className="mt-6 flex items-center justify-between border-t-2 border-slate-200/80 pt-5 text-base text-slate-600 sm:text-lg">

                  <span>

                    Filtros activos aplicados

                  </span>

                  <button
                    type="button"
                    onClick={limpiarFiltros}
                    className="font-bold text-slate-900 underline underline-offset-4 hover:text-[#002861] cursor-pointer"
                  >

                    Limpiar filtros

                  </button>

                </div>

              )}

          </div>

        </div>

      </section>

      {/* LISTADO DE PROPIEDADES */}

      <section className="mx-auto max-w-[1600px] px-6 py-14 sm:px-10 lg:px-14">

        {/* ESTADO DE CARGA */}

        {loading ? (

          <div role="status" className="rounded-3xl border-2 border-slate-200 bg-white p-20 text-center">

            <div className="mx-auto mb-6 h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-[#002861]" />

            <h2 className="text-3xl font-bold text-slate-900">

              Cargando propiedades

            </h2>

            <p className="mt-3 text-xl text-slate-500">

              Consultando los inmuebles disponibles.

            </p>

          </div>

        ) : error ? (

          /* ESTADO DE ERROR */

          <div role="alert" className="rounded-3xl border-2 border-slate-200 bg-white p-20 text-center">

            <h2 className="text-3xl font-bold text-slate-900">

              No se pudieron cargar las propiedades

            </h2>

            <p className="mt-3 text-xl text-slate-500">

              Intenta nuevamente en unos momentos.

            </p>

            <button
              type="button"
              onClick={() => setReintento((anterior) => anterior + 1)}
              className="mt-8 rounded-2xl bg-slate-900 px-8 py-4 text-lg font-semibold text-white hover:bg-slate-800"
            >

              Intentar nuevamente

            </button>

          </div>

        ) : propiedadesFiltradas.length === 0 ? (

          /* SIN RESULTADOS */

          <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white p-20 text-center">

            <h2 className="text-3xl font-bold text-slate-900">

              No se encontraron propiedades

            </h2>

            <p className="mt-3 text-xl text-slate-500">

              {propiedades.length === 0
                ? "Actualmente no hay inmuebles disponibles."
                : "Intenta cambiar el texto de búsqueda o restablecer los filtros."}

            </p>

            {propiedades.length > 0 && (

              <button
                type="button"
                onClick={limpiarFiltros}
                className="mt-8 rounded-2xl bg-slate-900 px-8 py-4 text-lg font-semibold text-white hover:bg-slate-800"
              >

                Ver todas las propiedades

              </button>

            )}

          </div>

        ) : (

          /* TARJETAS DE PROPIEDADES */

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">

            {propiedadesFiltradas.map((prop) => (

              <Link
                key={prop.id}
                href={`/inmuebles/${encodeURIComponent(prop.slug)}`}
                className="group flex flex-col overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:border-slate-300 hover:shadow-xl"
              >

                {/* IMAGEN */}

                <div className="relative h-80 w-full overflow-hidden bg-slate-200 sm:h-96">

                  {prop.portada ? (

                    <img
                      src={prop.portada}
                      alt={prop.nombre}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />

                  ) : (

                    <div className="flex h-full w-full items-center justify-center text-lg font-medium text-slate-500">

                      Fotografía no disponible

                    </div>

                  )}

                  <div className="absolute top-5 left-5 flex gap-3">

                    <span className="rounded-xl bg-slate-900/85 px-4 py-2 text-base font-semibold text-white backdrop-blur-xs">

                      {prop.tipo_propiedad}

                    </span>

                    <span className={`rounded-xl px-4 py-2 text-base font-bold capitalize ${
                      prop.tipo === "venta"
                        ? "bg-emerald-600 text-white"
                        : "bg-amber-500 text-slate-950"
                    }`}>

                      {prop.tipo}

                    </span>

                  </div>

                  {prop.destacada && (

                    <span className="absolute top-5 right-5 rounded-xl bg-white/95 px-4 py-2 text-sm font-bold text-slate-900 shadow-sm">

                      Destacada

                    </span>

                  )}

                </div>

                {/* CONTENIDO DE LA TARJETA */}

                <div className="flex flex-1 flex-col justify-between p-8 sm:p-9">

                  <div>

                    <div className="flex items-center justify-between gap-4 text-base text-slate-500 sm:text-lg">

                      <span className="font-medium">

                        {prop.ciudad_sector}

                      </span>

                      <span className="font-mono text-base text-slate-400">

                        {prop.codigo}

                      </span>

                    </div>

                    <h2 className="mt-3 text-2xl font-extrabold text-slate-900 group-hover:text-[#043f92] sm:text-3xl">

                      {prop.nombre}

                    </h2>

                    <p className="mt-2 line-clamp-1 text-base text-slate-500 sm:text-lg">

                      {prop.direccion}

                    </p>

                    <p className="mt-5 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">

                      {formatearPrecio(prop)}

                    </p>

                  </div>

                  {/* CARACTERÍSTICAS */}

                  <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t-2 border-slate-100 pt-6 text-base text-slate-600 sm:text-lg">

                    <div className="flex flex-wrap items-center gap-x-7 gap-y-3">

                      {prop.habitaciones !== null && (

                        <span>

                          <strong className="font-bold text-slate-900">

                            {prop.habitaciones}

                          </strong>{" "}

                          Hab.

                        </span>

                      )}

                      {prop.banos !== null && (

                        <span>

                          <strong className="font-bold text-slate-900">

                            {prop.banos}

                          </strong>{" "}

                          Baños

                        </span>

                      )}

                      {prop.parqueos !== null && (

                        <span>

                          <strong className="font-bold text-slate-900">

                            {prop.parqueos}

                          </strong>{" "}

                          Parq.

                        </span>

                      )}

                      {prop.tamano !== null && (

                        <span>

                          <strong className="font-bold text-slate-900">

                            {prop.tamano.toLocaleString("en-US")}

                          </strong>{" "}

                          {prop.unidad_tamano}

                        </span>

                      )}

                    </div>

                    <span className="font-bold text-[#002861] group-hover:underline">

                      Ver detalle →

                    </span>

                  </div>

                </div>

              </Link>

            ))}

          </div>

        )}

      </section>

    </main>

  );

}
"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { PROPIEDADES_MOCK, formatearPrecio } from "../../../data/propiedades-mock";

export default function PropiedadesPage() {
  const [busquedaNombre, setBusquedaNombre] = useState("");
  const [ciudadSeleccionada, setCiudadSeleccionada] = useState("todas");
  const [tipoInmuebleSeleccionado, setTipoInmuebleSeleccionado] = useState("todos");
  const [operacionSeleccionada, setOperacionSeleccionada] = useState("todas");

  const ciudades = useMemo(
    () => Array.from(new Set(PROPIEDADES_MOCK.map((p) => p.ciudad_sector))).sort(),
    []
  );

  const tiposInmueble = useMemo(
    () => Array.from(new Set(PROPIEDADES_MOCK.map((p) => p.tipo_propiedad))).sort(),
    []
  );

  const propiedadesFiltradas = useMemo(() => {
    const termino = busquedaNombre.trim().toLowerCase();

    return PROPIEDADES_MOCK.filter((prop) => {
      const coincideNombre =
        !termino || prop.nombre.toLowerCase().includes(termino);
      const coincideCiudad =
        ciudadSeleccionada === "todas" ||
        prop.ciudad_sector === ciudadSeleccionada;
      const coincideTipo =
        tipoInmuebleSeleccionado === "todos" ||
        prop.tipo_propiedad === tipoInmuebleSeleccionado;
      const coincideOperacion =
        operacionSeleccionada === "todas" || prop.tipo === operacionSeleccionada;

      return (
        coincideNombre &&
        coincideCiudad &&
        coincideTipo &&
        coincideOperacion
      );
    });
  }, [
    busquedaNombre,
    ciudadSeleccionada,
    tipoInmuebleSeleccionado,
    operacionSeleccionada,
  ]);

  const limpiarFiltros = () => {
    setBusquedaNombre("");
    setCiudadSeleccionada("todas");
    setTipoInmuebleSeleccionado("todos");
    setOperacionSeleccionada("todas");
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      {/* Encabezado */}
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

            <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 px-6 py-4 text-lg text-slate-700 sm:text-xl">
              Mostrando{" "}
              <span className="font-extrabold text-slate-900">
                {propiedadesFiltradas.length}
              </span>{" "}
              de{" "}
              <span className="font-extrabold text-slate-900">
                {PROPIEDADES_MOCK.length}
              </span>{" "}
              propiedades
            </div>
          </div>

          {/* Barra de búsqueda por nombre + Filtros superiores */}
          <div className="mt-10 rounded-3xl border-2 border-slate-200 bg-slate-50/90 p-7 shadow-sm sm:p-8">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Buscador por nombre */}
              <div className="lg:col-span-5">
                <label
                  htmlFor="buscar-nombre"
                  className="mb-2.5 block text-base font-semibold text-slate-700 sm:text-lg"
                >
                  Buscar por nombre de propiedad
                </label>
                <div className="relative">
                  <input
                    id="buscar-nombre"
                    type="text"
                    value={busquedaNombre}
                    onChange={(e) => setBusquedaNombre(e.target.value)}
                    placeholder="Ej. Brisas del Atlántico, Villa Coral..."
                    className="w-full rounded-2xl border-2 border-slate-300 bg-white py-4 pr-12 pl-5 text-lg text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10 focus:outline-none sm:text-xl"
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

              {/* Filtro Ciudad / Sector */}
              <div className="lg:col-span-3">
                <label
                  htmlFor="filtro-ciudad"
                  className="mb-2.5 block text-base font-semibold text-slate-700 sm:text-lg"
                >
                  Ciudad / Sector
                </label>
                <select
                  id="filtro-ciudad"
                  value={ciudadSeleccionada}
                  onChange={(e) => setCiudadSeleccionada(e.target.value)}
                  className="w-full rounded-2xl border-2 border-slate-300 bg-white px-5 py-4 text-lg text-slate-900 focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10 focus:outline-none sm:text-xl"
                >
                  <option value="todas">Todas las ubicaciones</option>
                  {ciudades.map((ciudad) => (
                    <option key={ciudad} value={ciudad}>
                      {ciudad}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filtro Tipo de inmueble */}
              <div className="lg:col-span-2">
                <label
                  htmlFor="filtro-tipo"
                  className="mb-2.5 block text-base font-semibold text-slate-700 sm:text-lg"
                >
                  Tipo de inmueble
                </label>
                <select
                  id="filtro-tipo"
                  value={tipoInmuebleSeleccionado}
                  onChange={(e) => setTipoInmuebleSeleccionado(e.target.value)}
                  className="w-full rounded-2xl border-2 border-slate-300 bg-white px-5 py-4 text-lg text-slate-900 focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10 focus:outline-none sm:text-xl"
                >
                  <option value="todos">Todos</option>
                  {tiposInmueble.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {tipo}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filtro Operación (Venta / Alquiler) */}
              <div className="lg:col-span-2">
                <label
                  htmlFor="filtro-operacion"
                  className="mb-2.5 block text-base font-semibold text-slate-700 sm:text-lg"
                >
                  Operación
                </label>
                <select
                  id="filtro-operacion"
                  value={operacionSeleccionada}
                  onChange={(e) => setOperacionSeleccionada(e.target.value)}
                  className="w-full rounded-2xl border-2 border-slate-300 bg-white px-5 py-4 text-lg text-slate-900 focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10 focus:outline-none sm:text-xl"
                >
                  <option value="todas">Venta y Alquiler</option>
                  <option value="venta">En Venta</option>
                  <option value="alquiler">En Alquiler</option>
                </select>
              </div>
            </div>

            {(busquedaNombre ||
              ciudadSeleccionada !== "todas" ||
              tipoInmuebleSeleccionado !== "todos" ||
              operacionSeleccionada !== "todas") && (
              <div className="mt-6 flex items-center justify-between border-t-2 border-slate-200/80 pt-5 text-base text-slate-600 sm:text-lg">
                <span>Filtros activos aplicados</span>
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

      {/* Listado de propiedades */}
      <section className="mx-auto max-w-[1600px] px-6 py-14 sm:px-10 lg:px-14">
        {propiedadesFiltradas.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white p-20 text-center">
            <h2 className="text-3xl font-bold text-slate-900">
              No se encontraron propiedades
            </h2>
            <p className="mt-3 text-xl text-slate-500">
              Intenta cambiar el texto de búsqueda o restablecer los filtros.
            </p>
            <button
              type="button"
              onClick={limpiarFiltros}
              className="mt-8 rounded-2xl bg-slate-900 px-8 py-4 text-lg font-semibold text-white hover:bg-slate-800"
            >
              Ver todas las propiedades
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
            {propiedadesFiltradas.map((prop) => (
              <Link
                key={prop.id}
                href={`/inmuebles/${prop.slug}`}
                className="group flex flex-col overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:border-slate-300 hover:shadow-xl"
              >
                {/* Imagen */}
                <div className="relative h-80 w-full overflow-hidden bg-slate-200 sm:h-96">
                  <img
                    src={prop.imagen}
                    alt={prop.nombre}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />

                  <div className="absolute top-5 left-5 flex gap-3">
                    <span className="rounded-xl bg-slate-900/85 px-4 py-2 text-base font-semibold text-white backdrop-blur-xs">
                      {prop.tipo_propiedad}
                    </span>
                    <span
                      className={`rounded-xl px-4 py-2 text-base font-bold capitalize ${
                        prop.tipo === "venta"
                          ? "bg-emerald-600 text-white"
                          : "bg-amber-500 text-slate-950"
                      }`}
                    >
                      {prop.tipo}
                    </span>
                  </div>

                  {prop.destacada && (
                    <span className="absolute top-5 right-5 rounded-xl bg-white/95 px-4 py-2 text-sm font-bold text-slate-900 shadow-sm">
                      Destacada
                    </span>
                  )}
                </div>

                {/* Contenido de la tarjeta */}
                <div className="flex flex-1 flex-col justify-between p-8 sm:p-9">
                  <div>
                    <div className="flex items-center justify-between gap-4 text-base text-slate-500 sm:text-lg">
                      <span className="font-medium">{prop.ciudad_sector}</span>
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

                  {/* Características */}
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
"use client";

import { useState, useEffect, useCallback } from "react";
import { FaHome, FaPlus, FaEdit, FaTrash, FaImages } from "react-icons/fa";
import type { Propiedad } from "@/app/types/propiedades";
import PropertyForm from "@/components/inmuebles/PropertyForm";
import PropertyImages from "@/components/inmuebles/PropertyImages";
import PropertyDelete from "@/components/inmuebles/PropertyDelete";

interface PropiedadAdmin extends Propiedad {
  portada: string | null;
  total_imagenes: number;
}

export default function AdminPropertiesSection() {

  // ESTADOS
  const [propiedades, setPropiedades] = useState<PropiedadAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [advertencia, setAdvertencia] = useState("");

  const [isFormOpen, setIsFormOpen] = useState(false);

  const [propiedadSeleccionada, setPropiedadSeleccionada] =
    useState<PropiedadAdmin | null>(null);

  const [propiedadGaleria, setPropiedadGaleria] =
    useState<PropiedadAdmin | null>(null);

  const [propiedadEliminar, setPropiedadEliminar] =
    useState<PropiedadAdmin | null>(null);

  // CONSULTAR PROPIEDADES
  const fetchPropiedades = useCallback(async () => {

    try {

      setLoading(true);
      setError("");

      const response = await fetch("/apis/propiedades/admin", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Error al consultar propiedades."
        );
      }

      setPropiedades(data.propiedades);

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Error al cargar las propiedades."
      );

    } finally {

      setLoading(false);

    }

  }, []);

  useEffect(() => {
    fetchPropiedades();
  }, [fetchPropiedades]);

  // ABRIR FORMULARIO DE REGISTRO
  const abrirNuevoInmueble = () => {
    setPropiedadSeleccionada(null);
    setIsFormOpen(true);
  };

  // ABRIR FORMULARIO DE EDICIÓN
  const abrirEditarInmueble = (propiedad: PropiedadAdmin) => {
    setPropiedadSeleccionada(propiedad);
    setIsFormOpen(true);
  };

  // CERRAR FORMULARIO
  const cerrarFormulario = () => {
    setIsFormOpen(false);
    setPropiedadSeleccionada(null);
  };

  // ABRIR GALERÍA
  const abrirGaleria = (propiedad: PropiedadAdmin) => {
    setPropiedadGaleria(propiedad);
  };

  // CERRAR GALERÍA
  const cerrarGaleria = () => {
    setPropiedadGaleria(null);
  };

  // ABRIR MODAL DE ELIMINACIÓN
  const abrirEliminar = (propiedad: PropiedadAdmin) => {
    setAdvertencia("");
    setPropiedadEliminar(propiedad);
  };

  // CERRAR MODAL DE ELIMINACIÓN
  const cerrarEliminar = () => {
    setPropiedadEliminar(null);
  };

  // ACTUALIZAR LISTADO DESPUÉS DE ELIMINAR
  const eliminarSuccess = async (mensaje?: string) => {

    await fetchPropiedades();

    if (mensaje) {
      setAdvertencia(mensaje);
    }
  };

  // ESTADÍSTICAS
  const disponibles = propiedades.filter(
    (p) => p.estado === "disponible"
  ).length;

  const vendidas = propiedades.filter(
    (p) => p.estado === "vendido"
  ).length;

  const alquiladas = propiedades.filter(
    (p) => p.estado === "alquilado"
  ).length;

  return (

    <section className="w-full my-10">

      {/* =========================
          CABECERA
      ========================== */}

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">

        <div>

          <h2 className="text-2xl font-bold text-[#002861] flex items-center gap-3">
            <FaHome /> Administración de Inmuebles
          </h2>

          <p className="text-gray-600 mt-1">
            Gestiona las propiedades publicadas en el catálogo.
          </p>

        </div>

        <button type="button" onClick={abrirNuevoInmueble} className="bg-[#002861] hover:bg-[#003b8c] text-white px-5 py-3 rounded-xl flex items-center gap-2 font-medium cursor-pointer transition">
          <FaPlus /> Nuevo inmueble
        </button>

      </div>

      {/* =========================
          ESTADÍSTICAS
      ========================== */}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">

        {[
          {
            titulo: "Total",
            cantidad: propiedades.length,
            color: "text-[#002861]",
          },
          {
            titulo: "Disponibles",
            cantidad: disponibles,
            color: "text-green-600",
          },
          {
            titulo: "Vendidas",
            cantidad: vendidas,
            color: "text-red-600",
          },
          {
            titulo: "Alquiladas",
            cantidad: alquiladas,
            color: "text-blue-600",
          },
        ].map((item) => (

          <div key={item.titulo} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">

            <p className="text-gray-500 font-medium">
              {item.titulo}
            </p>

            <p className={`text-3xl font-bold mt-2 ${item.color}`}>
              {item.cantidad}
            </p>

          </div>

        ))}

      </div>

      {/* =========================
          MENSAJES
      ========================== */}

      {error && (

        <div role="alert" className="bg-red-100 text-red-700 border-l-4 border-red-500 p-4 rounded-lg mb-6">
          {error}
        </div>

      )}

      {advertencia && (

        <div role="alert" className="bg-yellow-100 text-yellow-800 border-l-4 border-yellow-500 p-4 rounded-lg mb-6 flex justify-between items-center gap-3">

          <p>{advertencia}</p>

          <button type="button" onClick={() => setAdvertencia("")} className="font-bold cursor-pointer">
            Cerrar
          </button>

        </div>

      )}

      {/* =========================
          TABLA DE PROPIEDADES
      ========================== */}

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">

        <div className="px-6 py-5 border-b border-gray-200">

          <h3 className="text-xl font-bold text-[#002861]">
            Propiedades registradas ({propiedades.length})
          </h3>

        </div>

        <div className="max-h-120 overflow-auto">

          <table className="w-full text-left border-collapse">

            <thead className="sticky top-0 bg-gray-100 text-gray-700 text-sm uppercase z-10">

              <tr>
                <th className="p-4">Propiedad</th>
                <th className="p-4">Código</th>
                <th className="p-4">Precio</th>
                <th className="p-4">Operación</th>
                <th className="p-4">Estado</th>
                <th className="p-4">Fotos</th>
                <th className="p-4 text-center">Acciones</th>
              </tr>

            </thead>

            <tbody className="divide-y divide-gray-200">

              {loading ? (

                <tr>

                  <td colSpan={7} className="p-10 text-center text-gray-500">
                    Cargando propiedades...
                  </td>

                </tr>

              ) : propiedades.length === 0 ? (

                <tr>

                  <td colSpan={7} className="p-10 text-center text-gray-500">

                    {error
                      ? "No se pudieron cargar las propiedades."
                      : "No hay propiedades registradas."}

                  </td>

                </tr>

              ) : (

                propiedades.map((propiedad) => (

                  <tr key={propiedad.id} className="hover:bg-gray-50 transition">

                    {/* PORTADA Y NOMBRE */}

                    <td className="p-4">

                      <div className="flex items-center gap-4 min-w-64">

                        {propiedad.portada ? (

                          <img
                            src={propiedad.portada}
                            alt={propiedad.nombre}
                            className="w-20 h-16 rounded-lg object-cover shrink-0"
                          />

                        ) : (

                          <div className="w-20 h-16 bg-gray-100 rounded-lg flex items-center justify-center shrink-0">

                            <FaHome className="text-gray-400 text-2xl" />

                          </div>

                        )}

                        <div>

                          <p className="font-bold text-gray-900">
                            {propiedad.nombre}
                          </p>

                          <p className="text-sm text-gray-500">
                            {propiedad.ciudad_sector}
                          </p>

                          {propiedad.destacada && (

                            <span className="inline-block mt-1 text-xs font-medium bg-yellow-100 text-yellow-700 px-2 py-1 rounded-md">
                              Destacada
                            </span>

                          )}

                        </div>

                      </div>

                    </td>

                    {/* CÓDIGO */}

                    <td className="p-4 text-sm text-gray-700">
                      {propiedad.codigo}
                    </td>

                    {/* PRECIO */}

                    <td className="p-4 font-semibold whitespace-nowrap text-gray-900">

                      {new Intl.NumberFormat("es-DO", {
                        style: "currency",
                        currency: propiedad.moneda,
                        currencyDisplay: "code",
                        maximumFractionDigits: 2,
                      }).format(propiedad.precio)}

                    </td>

                    {/* OPERACIÓN */}

                    <td className="p-4 capitalize text-gray-700">
                      {propiedad.tipo}
                    </td>

                    {/* ESTADO */}

                    <td className="p-4">

                      <span className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${
                        propiedad.estado === "disponible"
                          ? "bg-green-100 text-green-700"
                          : propiedad.estado === "vendido"
                          ? "bg-red-100 text-red-700"
                          : "bg-blue-100 text-blue-700"
                      }`}>

                        {propiedad.estado}

                      </span>

                    </td>

                    {/* CANTIDAD DE FOTOGRAFÍAS */}

                    <td className="p-4 text-center text-gray-700">
                      {propiedad.total_imagenes}
                    </td>

                    {/* ACCIONES */}

                    <td className="p-4">

                      <div className="flex justify-center gap-2">

                        {/* EDITAR */}

                        <button type="button" onClick={() => abrirEditarInmueble(propiedad)} title="Editar inmueble" aria-label="Editar inmueble" className="bg-blue-50 text-blue-600 p-3 rounded-xl hover:bg-blue-100 cursor-pointer transition">
                          <FaEdit />
                        </button>

                        {/* ADMINISTRAR FOTOGRAFÍAS */}

                        <button type="button" onClick={() => abrirGaleria(propiedad)} title="Administrar fotografías" aria-label="Administrar fotografías" className="bg-gray-100 text-[#002861] p-3 rounded-xl hover:bg-blue-100 cursor-pointer transition">
                          <FaImages />
                        </button>

                        {/* ELIMINAR */}

                        <button type="button" onClick={() => abrirEliminar(propiedad)} title="Eliminar inmueble" aria-label="Eliminar inmueble" className="bg-red-50 text-red-600 p-3 rounded-xl hover:bg-red-100 cursor-pointer transition">
                          <FaTrash />
                        </button>

                      </div>

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

      </div>

      {/* =========================
          MODAL DE REGISTRO Y EDICIÓN
      ========================== */}

      {isFormOpen && (

        <PropertyForm
          propiedad={propiedadSeleccionada}
          onClose={cerrarFormulario}
          onSuccess={fetchPropiedades}
        />

      )}

      {/* =========================
          MODAL DE FOTOGRAFÍAS
      ========================== */}

      {propiedadGaleria && (

        <PropertyImages
          propiedadId={propiedadGaleria.id}
          nombre={propiedadGaleria.nombre}
          onClose={cerrarGaleria}
          onSuccess={fetchPropiedades}
        />

      )}

      {/* =========================
          MODAL DE ELIMINACIÓN
      ========================== */}

      {propiedadEliminar && (

        <PropertyDelete
          propiedadId={propiedadEliminar.id}
          nombre={propiedadEliminar.nombre}
          codigo={propiedadEliminar.codigo}
          totalImagenes={propiedadEliminar.total_imagenes}
          onClose={cerrarEliminar}
          onSuccess={eliminarSuccess}
        />

      )}

    </section>

  );
} 
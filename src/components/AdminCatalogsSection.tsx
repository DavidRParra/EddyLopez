"use client";

import { useState, useEffect, useCallback, useRef, type FormEvent } from "react";

import {
  FaMapMarkerAlt,
  FaBuilding,
  FaPlus,
  FaEdit,
  FaTimes,
  FaSave,
  FaToggleOn,
  FaToggleOff,
} from "react-icons/fa";

// TIPOS

interface OpcionCatalogo {
  id: number;
  nombre: string;
  activo: boolean;
  creado_en: string;
}

type TipoCatalogo = "ubicaciones" | "tipos_propiedad";

interface CatalogoProps {
  tipo: TipoCatalogo;
}

// CONFIGURACIÓN

const configuraciones = {
  ubicaciones: {
    titulo: "Ubicaciones",
    singular: "ubicación",
    api: "/apis/ubicaciones",
    placeholder: "Ej. Santo Domingo Este",
    icono: FaMapMarkerAlt,
  },
  tipos_propiedad: {
    titulo: "Tipos de inmuebles",
    singular: "tipo de inmueble",
    api: "/apis/tipos-propiedad",
    placeholder: "Ej. Apartamento",
    icono: FaBuilding,
  },
};

// COMPONENTE REUTILIZABLE

function CatalogoSection({ tipo }: CatalogoProps) {

  const config = configuraciones[tipo];
  const Icono = config.icono;

  // ESTADOS

  const [opciones, setOpciones] = useState<OpcionCatalogo[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [errorModal, setErrorModal] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [opcionEditar, setOpcionEditar] = useState<OpcionCatalogo | null>(null);
  const [nombre, setNombre] = useState("");
  const [busqueda, setBusqueda] = useState("");

  const operationRef = useRef(false);

  // ======================================================
  // CONSULTAR CATÁLOGO
  // ======================================================

  const fetchOpciones = useCallback(async () => {

    setLoading(true);

    try {

      const response = await fetch(
        `${config.api}?todos=true`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Error al consultar el catálogo."
        );
      }

      if (!Array.isArray(data[tipo])) {
        throw new Error("Respuesta del catálogo inválida.");
      }

      setOpciones(data[tipo]);

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Error al cargar los datos."
      );

    } finally {

      setLoading(false);

    }

  }, [config.api, tipo]);

  useEffect(() => {
    fetchOpciones();
  }, [fetchOpciones]);

  // ======================================================
  // ABRIR MODAL PARA REGISTRAR
  // ======================================================

  function abrirNuevo() {

    if (operationRef.current) return;

    setOpcionEditar(null);
    setNombre("");
    setError("");
    setErrorModal("");
    setMensaje("");
    setModalOpen(true);

  }

  // ======================================================
  // ABRIR MODAL PARA EDITAR
  // ======================================================

  function abrirEditar(opcion: OpcionCatalogo) {

    if (operationRef.current) return;

    setOpcionEditar(opcion);
    setNombre(opcion.nombre);
    setError("");
    setErrorModal("");
    setMensaje("");
    setModalOpen(true);

  }

  // ======================================================
  // CERRAR MODAL
  // ======================================================

  function cerrarModal() {

    if (operationRef.current) return;

    setModalOpen(false);
    setOpcionEditar(null);
    setNombre("");
    setErrorModal("");

  }

  // ======================================================
  // REGISTRAR O EDITAR
  // ======================================================

  async function guardarOpcion(e: FormEvent<HTMLFormElement>) {

    e.preventDefault();

    if (operationRef.current) return;

    const nombreLimpio = nombre.trim().replace(/\s+/g, " ");

    if (!nombreLimpio || nombreLimpio.length > 100) {

      setErrorModal("Introduce un nombre válido.");

      return;

    }

    operationRef.current = true;

    setSaving(true);
    setError("");
    setErrorModal("");
    setMensaje("");

    try {

      const response = await fetch(config.api, {
        method: opcionEditar ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(opcionEditar ? { id: opcionEditar.id } : {}),
          nombre: nombreLimpio,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {

        throw new Error(
          data.message || "No se pudo guardar la opción."
        );

      }

      setMensaje(data.message);
      setModalOpen(false);
      setNombre("");
      setOpcionEditar(null);

      await fetchOpciones();

    } catch (error) {

      setErrorModal(
        error instanceof Error
          ? error.message
          : "Error al guardar."
      );

    } finally {

      operationRef.current = false;
      setSaving(false);

    }

  }

  // ======================================================
  // ACTIVAR O DESACTIVAR
  // ======================================================

  async function cambiarEstado(opcion: OpcionCatalogo) {

    if (operationRef.current) return;

    const nuevoEstado = !opcion.activo;

    const confirmar = window.confirm(
      nuevoEstado
        ? `¿Deseas activar "${opcion.nombre}"?`
        : `¿Deseas desactivar "${opcion.nombre}"? Los inmuebles existentes conservarán esta opción.`
    );

    if (!confirmar) return;

    operationRef.current = true;

    setSaving(true);
    setError("");
    setMensaje("");

    try {

      const response = await fetch(config.api, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: opcion.id,
          activo: nuevoEstado,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {

        throw new Error(
          data.message || "Error al cambiar el estado."
        );

      }

      setMensaje(data.message);

      await fetchOpciones();

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Error al cambiar el estado."
      );

    } finally {

      operationRef.current = false;
      setSaving(false);

    }

  }

  // ======================================================
  // FILTRAR OPCIONES
  // ======================================================

  const opcionesFiltradas = opciones.filter((opcion) =>
    opcion.nombre.toLowerCase().includes(
      busqueda.trim().toLowerCase()
    )
  );

  const activas = opciones.filter(
    (opcion) => opcion.activo
  ).length;

  const inactivas = opciones.length - activas;

  return (

    <section className="w-full bg-white rounded-2xl border border-gray-200 shadow-sm p-5 md:p-6 text-gray-800">

      {/* CABECERA */}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">

        <div>

          <h2 className="text-2xl font-bold text-[#002861] flex items-center gap-3">

            <Icono />

            {config.titulo}

          </h2>

          <p className="text-sm text-gray-500 mt-2">

            Administra las opciones disponibles para registrar inmuebles.

          </p>

        </div>

        <button type="button" onClick={abrirNuevo} disabled={saving || loading} className="flex items-center justify-center gap-2 bg-[#002861] hover:bg-[#003b8c] text-white px-4 py-3 rounded-xl cursor-pointer disabled:opacity-50">

          <FaPlus />

          Añadir {config.singular}

        </button>

      </div>

      {/* ESTADÍSTICAS */}

      <div className="grid grid-cols-3 gap-3 mb-6">

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">

          <p className="text-sm text-gray-500">Total</p>

          <strong className="text-2xl text-[#002861]">
            {opciones.length}
          </strong>

        </div>

        <div className="bg-green-50 border border-green-100 rounded-xl p-4">

          <p className="text-sm text-green-700">Activas</p>

          <strong className="text-2xl text-green-700">
            {activas}
          </strong>

        </div>

        <div className="bg-red-50 border border-red-100 rounded-xl p-4">

          <p className="text-sm text-red-600">Inactivas</p>

          <strong className="text-2xl text-red-600">
            {inactivas}
          </strong>

        </div>

      </div>

      {/* BUSCADOR */}

      <input type="text" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder={`Buscar ${config.singular}...`} aria-label={`Buscar ${config.singular}`} className="w-full border border-gray-300 rounded-xl px-4 py-3 mb-5 outline-none focus:border-[#002861]" />

      {/* MENSAJES */}

      {error && (

        <div role="alert" className="bg-red-100 text-red-700 rounded-xl p-4 mb-5">

          {error}

          <button type="button" disabled={saving || loading} onClick={() => { setError(""); fetchOpciones(); }} className="block underline font-semibold mt-2 cursor-pointer disabled:opacity-50">

            Volver a cargar

          </button>

        </div>

      )}

      {mensaje && (

        <div role="status" className="bg-green-100 text-green-700 rounded-xl p-4 mb-5">

          {mensaje}

        </div>

      )}

      {/* TABLA */}

      {loading ? (

        <p className="text-center text-gray-500 py-8">

          Cargando datos...

        </p>

      ) : (

        <div className="max-h-[265px] overflow-y-auto overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-left text-sm">

            <thead className="bg-gray-100 text-gray-700">

              <tr>

                <th className="px-4 py-4">Nombre</th>

                <th className="px-4 py-4">Estado</th>

                <th className="px-4 py-4 text-center">Acciones</th>

              </tr>

            </thead>

            <tbody>

              {opcionesFiltradas.length === 0 ? (

                <tr>

                  <td colSpan={3} className="text-center text-gray-500 py-10">

                    No se encontraron resultados.

                  </td>

                </tr>

              ) : (

                opcionesFiltradas.map((opcion) => (

                  <tr key={opcion.id} className="border-t border-gray-200 hover:bg-gray-50">

                    <td className="px-4 py-4 font-medium">

                      {opcion.nombre}

                    </td>

                    <td className="px-4 py-4">

                      <span className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${opcion.activo ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>

                        {opcion.activo ? "Activo" : "Inactivo"}

                      </span>

                    </td>

                    <td className="px-4 py-4">

                      <div className="flex justify-center items-center gap-2">

                        <button type="button" onClick={() => abrirEditar(opcion)} disabled={saving} title="Editar" aria-label={`Editar ${opcion.nombre}`} className="bg-blue-50 hover:bg-blue-100 text-[#002861] p-3 rounded-lg cursor-pointer disabled:opacity-50">

                          <FaEdit />

                        </button>

                        <button type="button" onClick={() => cambiarEstado(opcion)} disabled={saving} title={opcion.activo ? "Desactivar" : "Activar"} aria-label={`${opcion.activo ? "Desactivar" : "Activar"} ${opcion.nombre}`} className={`p-2 rounded-lg cursor-pointer disabled:opacity-50 ${opcion.activo ? "text-green-600 hover:bg-green-50" : "text-gray-400 hover:bg-gray-100"}`}>

                          {opcion.activo ? (

                            <FaToggleOn size={28} />

                          ) : (

                            <FaToggleOff size={28} />

                          )}

                        </button>

                      </div>

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

      )}

      {/* MODAL DE REGISTRO Y EDICIÓN */}

      {modalOpen && (

        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">

          <div role="dialog" aria-modal="true" aria-labelledby={`catalogo-${tipo}-titulo`} className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">

            <div className="flex justify-between items-center border-b border-gray-200 px-6 py-5">

              <h3 id={`catalogo-${tipo}-titulo`} className="text-xl font-bold text-[#002861]">

                {opcionEditar ? "Editar" : "Registrar"} {config.singular}

              </h3>

              <button type="button" onClick={cerrarModal} disabled={saving} aria-label="Cerrar formulario" className="text-gray-500 hover:text-red-600 cursor-pointer disabled:opacity-50">

                <FaTimes size={20} />

              </button>

            </div>

            <form onSubmit={guardarOpcion} className="p-6 space-y-5">

              {errorModal && (

                <div role="alert" className="bg-red-100 text-red-700 p-3 rounded-lg">

                  {errorModal}

                </div>

              )}

              <div>

                <label htmlFor={`nombre-${tipo}`} className="block font-semibold text-gray-700 mb-2">

                  Nombre

                </label>

                <input id={`nombre-${tipo}`} type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={config.placeholder} maxLength={100} required autoFocus disabled={saving} className="w-full border border-gray-300 rounded-xl px-4 py-3 outline-none focus:border-[#002861]" />

              </div>

              {opcionEditar && (

                <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 p-3 rounded-lg">

                  Cambiar este nombre también actualizará el nombre asociado a los inmuebles existentes.

                </p>

              )}

              <div className="flex justify-end gap-3 pt-4">

                <button type="button" onClick={cerrarModal} disabled={saving} className="border border-gray-300 text-gray-700 hover:bg-gray-100 rounded-xl px-5 py-3 cursor-pointer disabled:opacity-50">

                  Cancelar

                </button>

                <button type="submit" disabled={saving || !nombre.trim()} className="flex items-center gap-2 bg-[#002861] hover:bg-[#003b8c] text-white rounded-xl px-5 py-3 cursor-pointer disabled:opacity-50">

                  <FaSave />

                  {saving ? "Guardando..." : "Guardar"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </section>

  );

}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export default function AdminCatalogsSection() {

  return (

    <div className="w-full my-8">

      <h2 className="text-3xl font-bold text-center text-[#002861] mb-3">

        Configuración de inmuebles

      </h2>

      <p className="text-center text-gray-500 mb-8">

        Administra las ubicaciones y los tipos de propiedades.

      </p>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        <CatalogoSection tipo="ubicaciones" />

        <CatalogoSection tipo="tipos_propiedad" />

      </div>

    </div>

  );

}
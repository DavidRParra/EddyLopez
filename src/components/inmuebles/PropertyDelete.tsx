"use client";

import { useState, useRef } from "react";
import { FaTrash, FaTimes, FaExclamationTriangle } from "react-icons/fa";

interface PropertyDeleteProps {
  propiedadId: number;
  nombre: string;
  codigo: string;
  totalImagenes: number;
  onClose: () => void;
  onSuccess: (advertencia?: string) => void;
}

export default function PropertyDelete({
  propiedadId,
  nombre,
  codigo,
  totalImagenes,
  onClose,
  onSuccess,
}: PropertyDeleteProps) {

  // ESTADOS
  const [confirmado, setConfirmado] = useState(false);
  const [codigoConfirmacion, setCodigoConfirmacion] = useState("");
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState("");

  const operationRef = useRef(false);

  // DOBLE VERIFICACIÓN
  const puedeEliminar =
    confirmado &&
    codigoConfirmacion === codigo &&
    !eliminando;

  // ELIMINAR INMUEBLE
  async function eliminarInmueble() {

    if (!puedeEliminar || operationRef.current) return;

    operationRef.current = true;

    setEliminando(true);
    setError("");

    try {

      const response = await fetch(
        `/apis/propiedades?id=${propiedadId}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            confirmado,
            codigo: codigoConfirmacion,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Error al eliminar el inmueble."
        );
      }

      const advertencia =
        data.archivosFallidos?.length > 0 ||
        data.archivosNoEncontrados > 0
          ? data.message
          : undefined;

      onSuccess(advertencia);
      onClose();

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Error al eliminar el inmueble."
      );

    } finally {

      operationRef.current = false;
      setEliminando(false);

    }
  }

  return (

    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">

      <div role="dialog" aria-modal="true" aria-labelledby="delete-title" className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl text-gray-800">

        {/* CABECERA */}

        <div className="flex justify-between items-center border-b border-gray-200 px-6 py-5">

          <div className="flex items-center gap-3">

            <div className="bg-red-100 text-red-600 p-4 rounded-full">
              <FaTrash size={22} />
            </div>

            <div>

              <h2 id="delete-title" className="text-xl font-bold text-red-700">
                Eliminar inmueble
              </h2>

              <p className="text-sm text-gray-500">
                Esta acción es irreversible.
              </p>

            </div>

          </div>

          <button type="button" onClick={onClose} disabled={eliminando} aria-label="Cerrar" className="text-gray-500 hover:text-red-600 cursor-pointer disabled:opacity-50">
            <FaTimes size={22} />
          </button>

        </div>

        {/* CONTENIDO */}

        <div className="p-6 space-y-5">

          {/* INFORMACIÓN DEL INMUEBLE */}

          <div className="bg-gray-100 rounded-xl p-4">

            <p className="font-bold text-gray-900">
              {nombre}
            </p>

            <p className="text-sm text-gray-600 mt-1">
              Código: {codigo}
            </p>

            <p className="text-sm text-gray-600 mt-1">
              Fotografías asociadas: {totalImagenes}
            </p>

          </div>

          {/* ADVERTENCIA */}

          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">

            <FaExclamationTriangle className="text-red-600 shrink-0 mt-1" />

            <p className="text-sm text-red-700">
              Se eliminarán permanentemente los datos del inmueble
              y sus fotografías. No podrás recuperar esta información.
            </p>

          </div>

          {/* PRIMERA VERIFICACIÓN */}

          <label className="flex items-start gap-3 cursor-pointer">

            <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} disabled={eliminando} className="w-5 h-5 accent-red-600 mt-1 shrink-0" />

            <span className="text-sm font-medium">
              Entiendo que esta acción es irreversible y deseo continuar.
            </span>

          </label>

          {/* SEGUNDA VERIFICACIÓN */}

          <label className="block">

            <span className="text-sm font-medium">
              Escribe el código{" "}
              <strong className="text-red-600">
                {codigo}
              </strong>{" "}
              para confirmar.
            </span>

            <input type="text" value={codigoConfirmacion} onChange={(e) => setCodigoConfirmacion(e.target.value)} disabled={eliminando} autoComplete="off" placeholder="Código del inmueble" className={`w-full mt-2 px-4 py-3 border rounded-xl outline-none ${
              codigoConfirmacion === codigo
                ? "border-green-500 focus:ring-1 focus:ring-green-500"
                : "border-gray-300 focus:border-red-500"
            }`} />

          </label>

          {codigoConfirmacion.length > 0 && (

            <p className={`text-sm ${
              codigoConfirmacion === codigo
                ? "text-green-600"
                : "text-red-600"
            }`}>

              {codigoConfirmacion === codigo
                ? "El código coincide."
                : "El código no coincide."}

            </p>

          )}

          {/* ERROR */}

          {error && (

            <div role="alert" className="bg-red-100 text-red-700 rounded-lg p-3 text-sm">
              {error}
            </div>

          )}

          {/* BOTONES */}

          <div className="flex flex-col sm:flex-row justify-end gap-3 border-t border-gray-200 pt-5">

            <button type="button" onClick={onClose} disabled={eliminando} className="border border-gray-300 px-5 py-3 rounded-xl hover:bg-gray-100 cursor-pointer disabled:opacity-50">
              Cancelar
            </button>

            <button type="button" onClick={eliminarInmueble} disabled={!puedeEliminar} className="bg-red-600 hover:bg-red-700 text-white px-5 py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">

              {eliminando ? (

                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />

              ) : (

                <FaTrash />

              )}

              {eliminando
                ? "Eliminando..."
                : "Eliminar definitivamente"}

            </button>

          </div>

        </div>

      </div>

    </div>

  );
}
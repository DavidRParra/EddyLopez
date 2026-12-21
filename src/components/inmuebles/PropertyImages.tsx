"use client";

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type ChangeEvent,
  type DragEvent,
} from "react";

import {
  FaTimes,
  FaUpload,
  FaStar,
  FaTrash,
  FaImages,
  FaGripVertical,
  FaArrowLeft,
  FaArrowRight,
  FaSave,
  FaUndo,
} from "react-icons/fa";

interface ImagenPropiedad {
  id: number;
  propiedad_id: number;
  url: string;
  es_portada: boolean;
  orden: number;
}

interface PropertyImagesProps {
  propiedadId: number;
  nombre: string;
  onClose: () => void;
  onSuccess: () => void;
}

const API = "/apis/propiedades/imagenes";
const MAX_FILE_SIZE = 10 * 1024 * 1024;

export default function PropertyImages({
  propiedadId,
  nombre,
  onClose,
  onSuccess,
}: PropertyImagesProps) {

  // ESTADOS

  const [imagenes, setImagenes] = useState<ImagenPropiedad[]>([]);
  const [ordenOriginal, setOrdenOriginal] = useState<ImagenPropiedad[]>([]);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [progreso, setProgreso] = useState("");

  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const operationRef = useRef(false);

  // DETECTAR CAMBIOS EN EL ORDEN

  const hayCambios =
    imagenes.length !== ordenOriginal.length ||
    imagenes.some(
      (imagen, index) => imagen.id !== ordenOriginal[index]?.id
    );

  // ======================================================
  // CONSULTAR FOTOGRAFÍAS
  // ======================================================

  const fetchImagenes = useCallback(async () => {

    try {

      setLoading(true);

      const response = await fetch(
        `${API}?propiedad_id=${propiedadId}`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Error al consultar imágenes."
        );
      }

      setImagenes(data.imagenes);
      setOrdenOriginal(data.imagenes);

      return true;

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Error al cargar las fotografías."
      );

      return false;

    } finally {

      setLoading(false);

    }

  }, [propiedadId]);

  useEffect(() => {
    fetchImagenes();
  }, [fetchImagenes]);

  // ======================================================
  // CERRAR GALERÍA
  // ======================================================

  function cerrarGaleria() {

    if (operationRef.current) return;

    if (hayCambios) {

      const confirmar = window.confirm(
        "Tienes cambios de orden sin guardar. ¿Deseas salir y perderlos?"
      );

      if (!confirmar) return;

    }

    onClose();

  }

  // ======================================================
  // SUBIR FOTOGRAFÍAS
  // ======================================================

  async function subirImagenes(e: ChangeEvent<HTMLInputElement>) {

    const archivos = Array.from(e.target.files ?? []);

    e.target.value = "";

    if (
      archivos.length === 0 ||
      operationRef.current ||
      hayCambios
    ) return;

    setError("");
    setMensaje("");

    const formatosPermitidos = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    const archivoInvalido = archivos.find(
      (archivo) =>
        !formatosPermitidos.includes(archivo.type) ||
        archivo.size > MAX_FILE_SIZE ||
        archivo.size === 0
    );

    if (archivoInvalido) {

      setError(`Archivo inválido: ${archivoInvalido.name}`);

      return;

    }

    operationRef.current = true;
    setProcessing(true);

    let completadas = 0;

    const fallidas: string[] = [];

    try {

      for (const archivo of archivos) {

        setProgreso(
          `Procesando ${completadas + fallidas.length + 1} de ${archivos.length}...`
        );

        try {

          const formData = new FormData();

          formData.append("file", archivo);
          formData.append("propiedad_id", String(propiedadId));

          const response = await fetch(API, {
            method: "POST",
            body: formData,
          });

          const data = await response.json();

          if (!response.ok || !data.success) {
            throw new Error(
              data.message || "Error al subir imagen."
            );
          }

          completadas++;

        } catch (error) {

          fallidas.push(archivo.name);
          console.error(error);

        }

      }

      if (completadas > 0) {
        setMensaje(
          `${completadas} fotografía(s) subida(s) correctamente.`
        );
      }

      if (fallidas.length > 0) {
        setError(
          `No se pudieron subir: ${fallidas.join(", ")}`
        );
      }

      await fetchImagenes();
      onSuccess();

    } finally {

      operationRef.current = false;
      setProcessing(false);
      setProgreso("");

    }

  }

  // ======================================================
  // CAMBIAR PORTADA
  // ======================================================

  async function cambiarPortada(id: number) {

    if (operationRef.current || hayCambios) return;

    operationRef.current = true;

    setProcessing(true);
    setError("");
    setMensaje("");

    try {

      const response = await fetch(API, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id,
          propiedad_id: propiedadId,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Error al cambiar portada."
        );
      }

      setMensaje("Portada actualizada correctamente.");

      await fetchImagenes();
      onSuccess();

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Error al cambiar portada."
      );

    } finally {

      operationRef.current = false;
      setProcessing(false);

    }

  }

  // ======================================================
  // ELIMINAR FOTOGRAFÍA
  // ======================================================

  async function eliminarImagen(id: number) {

    if (operationRef.current || hayCambios) return;

    const confirmar = window.confirm(
      "¿Estás seguro de que deseas eliminar esta fotografía?"
    );

    if (!confirmar) return;

    operationRef.current = true;

    setProcessing(true);
    setError("");
    setMensaje("");

    try {

      const response = await fetch(
        `${API}?id=${id}&propiedad_id=${propiedadId}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Error al eliminar imagen."
        );
      }

      if (data.fileDeleted === false) {

        setError(data.message);

      } else {

        setMensaje("Fotografía eliminada correctamente.");

      }

      await fetchImagenes();
      onSuccess();

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Error al eliminar fotografía."
      );

    } finally {

      operationRef.current = false;
      setProcessing(false);

    }

  }

  // ======================================================
  // REORDENAR FOTOGRAFÍAS
  // ======================================================

  function reordenarImagenes(
    origenId: number,
    destinoId: number
  ) {

    if (operationRef.current || origenId === destinoId) return;

    setMensaje("");

    setImagenes((anteriores) => {

      const origen = anteriores.findIndex(
        (imagen) => imagen.id === origenId
      );

      const destino = anteriores.findIndex(
        (imagen) => imagen.id === destinoId
      );

      if (origen === -1 || destino === -1) {
        return anteriores;
      }

      const nuevasImagenes = [...anteriores];

      const [imagenMovida] = nuevasImagenes.splice(origen, 1);

      nuevasImagenes.splice(destino, 0, imagenMovida);

      return nuevasImagenes.map((imagen, index) => ({
        ...imagen,
        orden: index,
      }));

    });

  }

  // ======================================================
  // MOVER CON BOTONES
  // ======================================================

  function moverImagen(
    id: number,
    direccion: "izquierda" | "derecha"
  ) {

    if (operationRef.current) return;

    const index = imagenes.findIndex(
      (imagen) => imagen.id === id
    );

    if (index === -1) return;

    const nuevoIndex =
      direccion === "izquierda"
        ? index - 1
        : index + 1;

    if (nuevoIndex < 0 || nuevoIndex >= imagenes.length) {
      return;
    }

    reordenarImagenes(
      id,
      imagenes[nuevoIndex].id
    );

  }

  // ======================================================
  // DRAG AND DROP
  // ======================================================

  function iniciarArrastre(
    e: DragEvent<HTMLButtonElement>,
    id: number
  ) {

    if (operationRef.current) {

      e.preventDefault();
      return;

    }

    setDraggedId(id);

    e.dataTransfer.effectAllowed = "move";

    e.dataTransfer.setData(
      "text/plain",
      String(id)
    );

  }

  function sobreImagen(
    e: DragEvent<HTMLDivElement>,
    id: number
  ) {

    if (operationRef.current || draggedId === null) return;

    e.preventDefault();

    e.dataTransfer.dropEffect = "move";

    setDragOverId(id);

  }

  function soltarImagen(
    e: DragEvent<HTMLDivElement>,
    destinoId: number
  ) {

    e.preventDefault();

    if (!operationRef.current && draggedId !== null) {

      reordenarImagenes(draggedId, destinoId);

    }

    setDraggedId(null);
    setDragOverId(null);

  }

  function finalizarArrastre() {

    setDraggedId(null);
    setDragOverId(null);

  }

  // ======================================================
  // GUARDAR ORDEN EN MYSQL
  // ======================================================

  async function guardarOrden() {

    if (!hayCambios || operationRef.current) return;

    operationRef.current = true;

    setProcessing(true);
    setError("");
    setMensaje("");

    try {

      const response = await fetch(API, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          propiedad_id: propiedadId,
          imagenes: imagenes.map((imagen) => imagen.id),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {

        throw new Error(
          data.message || "Error al guardar el orden."
        );

      }

      // GUARDAR COPIA DEL ORDEN CONFIRMADO

      setOrdenOriginal(
        imagenes.map((imagen) => ({ ...imagen }))
      );

      setMensaje("Orden guardado correctamente.");

      await fetchImagenes();
      onSuccess();

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Error al guardar el orden."
      );

    } finally {

      operationRef.current = false;
      setProcessing(false);

    }

  }

  // ======================================================
  // DESHACER CAMBIOS
  // ======================================================

  function deshacerCambios() {

    if (operationRef.current) return;

    setImagenes(
      ordenOriginal.map((imagen) => ({ ...imagen }))
    );

    setError("");
    setMensaje("Cambios de orden descartados.");

  }

  return (

    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">

      <div role="dialog" aria-modal="true" aria-labelledby="property-images-title" className="bg-white rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto shadow-xl text-gray-800">

        {/* =========================
            CABECERA
        ========================== */}

        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center z-10">

          <div>

            <h2 id="property-images-title" className="text-2xl font-bold text-[#002861] flex items-center gap-3">

              <FaImages /> Administrar fotografías

            </h2>

            <p className="text-gray-500 mt-1">
              {nombre}
            </p>

          </div>

          <button type="button" onClick={cerrarGaleria} disabled={processing} aria-label="Cerrar galería" className="text-gray-500 hover:text-red-600 disabled:opacity-50 cursor-pointer">

            <FaTimes size={22} />

          </button>

        </div>

        <div className="p-6 space-y-6">

          {/* =========================
              SUBIR ARCHIVOS
          ========================== */}

          <div className="border-2 border-dashed border-gray-300 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 bg-gray-50">

            <FaUpload className="text-4xl text-[#002861]" />

            <h3 className="font-bold text-lg">
              Subir fotografías
            </h3>

            <p className="text-sm text-gray-500 text-center">
              JPG, PNG y WEBP. Máximo 10 MB por fotografía.
            </p>

            <input ref={inputRef} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={subirImagenes} disabled={processing || loading || hayCambios} className="hidden" />

            <button type="button" onClick={() => inputRef.current?.click()} disabled={processing || loading || hayCambios} className="bg-[#002861] hover:bg-[#003b8c] text-white px-5 py-3 rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">

              {processing
                ? "Procesando..."
                : "Seleccionar archivos"}

            </button>

            {progreso && (

              <p className="text-sm font-medium text-[#002861]">
                {progreso}
              </p>

            )}

          </div>

          {/* =========================
              MENSAJES
          ========================== */}

          {error && (

            <div role="alert" className="bg-red-100 text-red-700 rounded-lg p-4">

              {error}

              <button type="button" disabled={processing || loading} onClick={async () => {
                if (hayCambios && !window.confirm("¿Descartar los cambios y recargar?")) return;
                setError("");
                setMensaje("");
                await fetchImagenes();
              }} className="block mt-2 font-semibold underline cursor-pointer disabled:opacity-50">

                Recargar fotografías

              </button>

            </div>

          )}

          {mensaje && (

            <div role="status" className="bg-green-100 text-green-700 rounded-lg p-4">

              {mensaje}

            </div>

          )}

          {/* =========================
              CABECERA DE GALERÍA
          ========================== */}

          <div>

            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-5">

              <div>

                <h3 className="text-xl font-bold text-[#002861]">

                  Fotografías registradas ({imagenes.length})

                </h3>

                <p className="text-sm text-gray-500 mt-1">

                  Arrastra las fotografías o utiliza las flechas para cambiar su orden.

                </p>

              </div>

              <div className="flex flex-wrap gap-2">

                <button type="button" onClick={deshacerCambios} disabled={!hayCambios || processing || loading} className="flex items-center gap-2 border border-gray-300 text-gray-700 px-4 py-3 rounded-xl hover:bg-gray-100 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">

                  <FaUndo />

                  Deshacer

                </button>

                <button type="button" onClick={guardarOrden} disabled={!hayCambios || processing || loading} className="flex items-center gap-2 bg-[#002861] text-white px-4 py-3 rounded-xl hover:bg-[#003b8c] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">

                  <FaSave />

                  Guardar orden

                </button>

              </div>

            </div>

            {/* CAMBIOS SIN GUARDAR */}

            {hayCambios && (

              <div role="status" className="bg-yellow-100 border border-yellow-200 text-yellow-800 rounded-xl p-4 mb-5">

                Tienes cambios sin guardar. Guarda el nuevo orden o deshaz los cambios antes de subir, eliminar o cambiar la portada.

              </div>

            )}

            {/* =========================
                GALERÍA
            ========================== */}

            {loading ? (

              <p className="text-center text-gray-500 py-10">

                Cargando fotografías...

              </p>

            ) : imagenes.length === 0 ? (

              <div className="flex flex-col items-center justify-center py-12 text-gray-400 gap-3">

                <FaImages size={45} />

                <p>No hay fotografías registradas.</p>

              </div>

            ) : (

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">

                {imagenes.map((imagen, index) => (

                  <div
                    key={imagen.id}
                    onDragOver={(e) => sobreImagen(e, imagen.id)}
                    onDrop={(e) => soltarImagen(e, imagen.id)}
                    className={`rounded-xl overflow-hidden border-2 shadow-sm transition-all ${
                      dragOverId === imagen.id &&
                      draggedId !== imagen.id
                        ? "border-blue-500 ring-4 ring-blue-200"
                        : imagen.es_portada
                        ? "border-[#002861]"
                        : "border-gray-200"
                    } ${
                      draggedId === imagen.id
                        ? "opacity-50"
                        : "opacity-100"
                    }`}
                  >

                    {/* BARRA SUPERIOR */}

                    <div className="flex items-center justify-between px-3 py-2 bg-gray-100 border-b border-gray-200">

                      <div className="flex items-center gap-2">

                        <button
                          type="button"
                          draggable={!processing && !loading}
                          onDragStart={(e) => iniciarArrastre(e, imagen.id)}
                          onDragEnd={finalizarArrastre}
                          disabled={processing || loading}
                          title="Arrastrar fotografía"
                          aria-label={`Arrastrar fotografía ${index + 1}`}
                          className="p-2 text-gray-500 cursor-grab active:cursor-grabbing disabled:opacity-50"
                        >

                          <FaGripVertical />

                        </button>

                        <span className="text-sm font-semibold text-gray-700">

                          Posición {index + 1}

                        </span>

                      </div>

                      {/* FLECHAS DE ORDENAMIENTO */}

                      <div className="flex gap-1">

                        <button type="button" onClick={() => moverImagen(imagen.id, "izquierda")} disabled={processing || index === 0} title="Mover hacia el inicio" aria-label={`Mover fotografía ${index + 1} hacia el inicio`} className="bg-white border border-gray-200 text-[#002861] p-2 rounded-lg hover:bg-blue-100 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed">

                          <FaArrowLeft />

                        </button>

                        <button type="button" onClick={() => moverImagen(imagen.id, "derecha")} disabled={processing || index === imagenes.length - 1} title="Mover hacia el final" aria-label={`Mover fotografía ${index + 1} hacia el final`} className="bg-white border border-gray-200 text-[#002861] p-2 rounded-lg hover:bg-blue-100 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed">

                          <FaArrowRight />

                        </button>

                      </div>

                    </div>

                    {/* FOTOGRAFÍA */}

                    <div className="relative h-48 bg-gray-100">

                      <img src={imagen.url} alt={`Fotografía ${index + 1} de ${nombre}`} draggable={false} className="w-full h-full object-cover" />

                      {imagen.es_portada && (

                        <span className="absolute top-3 left-3 bg-[#002861] text-white text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-2">

                          <FaStar className="text-yellow-400" />

                          Portada

                        </span>

                      )}

                    </div>

                    {/* ACCIONES */}

                    <div className="p-3 flex justify-between items-center gap-2">

                      <button type="button" onClick={() => cambiarPortada(imagen.id)} disabled={processing || imagen.es_portada || hayCambios} className="flex items-center gap-2 text-sm text-[#002861] font-medium hover:text-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">

                        <FaStar className={
                          imagen.es_portada
                            ? "text-yellow-500"
                            : "text-gray-400"
                        } />

                        {imagen.es_portada
                          ? "Portada actual"
                          : "Hacer portada"}

                      </button>

                      <button type="button" onClick={() => eliminarImagen(imagen.id)} disabled={processing || hayCambios} title="Eliminar fotografía" aria-label={`Eliminar fotografía ${index + 1}`} className="bg-red-50 text-red-600 hover:bg-red-100 rounded-lg p-3 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">

                        <FaTrash />

                      </button>

                    </div>

                  </div>

                ))}

              </div>

            )}

          </div>

          {/* =========================
              CERRAR GALERÍA
          ========================== */}

          <div className="flex justify-end border-t border-gray-200 pt-5">

            <button type="button" onClick={cerrarGaleria} disabled={processing} className="bg-[#002861] text-white px-5 py-3 rounded-xl cursor-pointer disabled:opacity-50">

              Cerrar galería

            </button>

          </div>

        </div>

      </div>

    </div>

  );

}
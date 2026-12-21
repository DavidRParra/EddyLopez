"use client";

import { useState, useEffect, type FormEvent } from "react";
import { FaTimes, FaSave } from "react-icons/fa";
import type { Propiedad } from "@/app/types/propiedades";
import RichTextEditor from "@/components/RichTextEditor";
// ======================================================
// INTERFACES
// ======================================================

interface OpcionCatalogo {
  id: number;
  nombre: string;
  activo: boolean;
}

interface PropiedadFormulario extends Propiedad {
  ubicacion_id?: number | null;
  tipo_propiedad_id?: number | null;
}

interface PropertyFormProps {
  propiedad?: PropiedadFormulario | null;
  onClose: () => void;
  onSuccess: () => void;
}

// ======================================================
// ESTILOS
// ======================================================

const claseCampo =
  "w-full border border-gray-300 rounded-lg px-3 py-2 mt-1 text-gray-900 bg-white outline-none focus:border-[#002861] focus:ring-1 focus:ring-[#002861]";

// ======================================================
// GENERAR SLUG
// ======================================================

function generarSlug(nombre: string) {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export default function PropertyForm({
  propiedad,
  onClose,
  onSuccess,
}: PropertyFormProps) {

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // ESTADOS DE LOS CATÁLOGOS

  const [ubicaciones, setUbicaciones] = useState<OpcionCatalogo[]>([]);
  const [tipos, setTipos] = useState<OpcionCatalogo[]>([]);

  const [cargandoCatalogos, setCargandoCatalogos] = useState(true);
  const [errorCatalogos, setErrorCatalogos] = useState("");
  const [reintento, setReintento] = useState(0);

  const [ubicacionId, setUbicacionId] = useState("");
  const [tipoId, setTipoId] = useState("");

  // ======================================================
  // ESTADO DEL FORMULARIO
  // ======================================================

  const [form, setForm] = useState({

    codigo: propiedad?.codigo ?? "",
    nombre: propiedad?.nombre ?? "",
    tipo_propiedad: propiedad?.tipo_propiedad ?? "",
    direccion: propiedad?.direccion ?? "",
    ciudad_sector: propiedad?.ciudad_sector ?? "",
    descripcion: propiedad?.descripcion ?? "",

    habitaciones: String(propiedad?.habitaciones ?? ""),
    banos: String(propiedad?.banos ?? ""),
    parqueos: String(propiedad?.parqueos ?? ""),
    niveles: String(propiedad?.niveles ?? ""),
    tamano: String(propiedad?.tamano ?? ""),

    unidad_tamano: propiedad?.unidad_tamano ?? "m²",
    precio: String(propiedad?.precio ?? ""),
    moneda: propiedad?.moneda ?? "USD",
    tipo: propiedad?.tipo ?? "venta",
    estado: propiedad?.estado ?? "disponible",
    destacada: propiedad?.destacada ?? false,

  });

  // ======================================================
  // CARGAR CATÁLOGOS
  // ======================================================

  useEffect(() => {

    const controller = new AbortController();

    async function cargarCatalogos() {

      setCargandoCatalogos(true);
      setErrorCatalogos("");

      try {

        const [resU, resT] = await Promise.all([

          fetch("/apis/ubicaciones?todos=true", {
            cache: "no-store",
            signal: controller.signal,
          }),

          fetch("/apis/tipos-propiedad?todos=true", {
            cache: "no-store",
            signal: controller.signal,
          }),

        ]);

        const [dataU, dataT] = await Promise.all([
          resU.json(),
          resT.json(),
        ]);

        if (
          !resU.ok ||
          !resT.ok ||
          !dataU.success ||
          !dataT.success ||
          !Array.isArray(dataU.ubicaciones) ||
          !Array.isArray(dataT.tipos_propiedad)
        ) {

          throw new Error("No se pudieron cargar los catálogos.");

        }

        if (controller.signal.aborted) return;

        const listaU: OpcionCatalogo[] = dataU.ubicaciones;
        const listaT: OpcionCatalogo[] = dataT.tipos_propiedad;

        // BUSCAR UBICACIÓN ANTERIOR

        const anteriorU = listaU.find((opcion) =>

          propiedad?.ubicacion_id != null

            ? opcion.id === propiedad.ubicacion_id

            : opcion.nombre === propiedad?.ciudad_sector

        );

        // BUSCAR TIPO ANTERIOR

        const anteriorT = listaT.find((opcion) =>

          propiedad?.tipo_propiedad_id != null

            ? opcion.id === propiedad.tipo_propiedad_id

            : opcion.nombre === propiedad?.tipo_propiedad

        );

        // MOSTRAR OPCIONES ACTIVAS Y LAS ANTERIORES

        setUbicaciones(

          listaU.filter(
            (opcion) => opcion.activo || opcion.id === anteriorU?.id
          )

        );

        setTipos(

          listaT.filter(
            (opcion) => opcion.activo || opcion.id === anteriorT?.id
          )

        );

        setUbicacionId(
          anteriorU ? String(anteriorU.id) : ""
        );

        setTipoId(
          anteriorT ? String(anteriorT.id) : ""
        );

      } catch (err) {

        if (!controller.signal.aborted) {

          setErrorCatalogos(

            err instanceof Error
              ? err.message
              : "Error al cargar los catálogos."

          );

        }

      } finally {

        if (!controller.signal.aborted) {
          setCargandoCatalogos(false);
        }

      }

    }

    cargarCatalogos();

    return () => controller.abort();

  }, [propiedad, reintento]);

  // ======================================================
  // ACTUALIZAR CAMPOS
  // ======================================================

  function actualizarCampo<K extends keyof typeof form>(
    campo: K,
    valor: (typeof form)[K]
  ) {

    setForm((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));

  }

  // ======================================================
  // CONVERTIR NÚMEROS OPCIONALES
  // ======================================================

  function numeroOpcional(valor: string) {

    return valor.trim() === ""
      ? null
      : Number(valor);

  }

  // ======================================================
  // GUARDAR PROPIEDAD
  // ======================================================

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {

    e.preventDefault();

    if (saving || cargandoCatalogos || errorCatalogos) return;

    setError("");

    // VALIDAR CATÁLOGOS

    const ubicacion = ubicaciones.find(
      (opcion) => String(opcion.id) === ubicacionId
    );

    const tipoSeleccionado = tipos.find(
      (opcion) => String(opcion.id) === tipoId
    );

    if (!ubicacion || !tipoSeleccionado) {

      setError(
        "Selecciona una ubicación y un tipo de inmueble válidos."
      );

      return;

    }

    // GENERAR SLUG

    const slug = propiedad?.slug || generarSlug(form.nombre);

    if (!slug) {

      setError("Introduce un nombre válido para la propiedad.");

      return;

    }

    // VALIDAR PRECIO

    if (
      !Number.isFinite(Number(form.precio)) ||
      Number(form.precio) <= 0
    ) {

      setError("Introduce un precio válido.");

      return;

    }

    // VALIDAR TAMAÑO DE LA DESCRIPCIÓN

    const bytesDescripcion = new TextEncoder().encode(
      form.descripcion
    ).length;

    if (bytesDescripcion > 65535) {

      setError("La descripción es demasiado extensa.");

      return;

    }

    setSaving(true);

    try {

      const datos = {

        ...form,

        ubicacion_id: ubicacion.id,
        tipo_propiedad_id: tipoSeleccionado.id,

        ciudad_sector: ubicacion.nombre,
        tipo_propiedad: tipoSeleccionado.nombre,

        ...(propiedad ? { id: propiedad.id } : {}),

        slug,

        precio: Number(form.precio),

        habitaciones: numeroOpcional(form.habitaciones),
        banos: numeroOpcional(form.banos),
        parqueos: numeroOpcional(form.parqueos),
        niveles: numeroOpcional(form.niveles),
        tamano: numeroOpcional(form.tamano),

      };

      const response = await fetch("/apis/propiedades", {

        method: propiedad ? "PUT" : "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(datos),

      });

      const data = await response.json();

      if (!response.ok || !data.success) {

        throw new Error(
          data.message || "No se pudo guardar la propiedad."
        );

      }

      onSuccess();
      onClose();

    } catch (err) {

      setError(

        err instanceof Error
          ? err.message
          : "Error al guardar la propiedad."

      );

    } finally {

      setSaving(false);

    }

  }

  // ======================================================
  // INTERFAZ
  // ======================================================

  return (

    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">

      <div role="dialog" aria-modal="true" aria-labelledby="property-form-title" className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl">

        {/* ENCABEZADO */}

        <div className="sticky top-0 z-10 flex items-center justify-between bg-white border-b border-gray-200 px-6 py-5">

          <div>

            <h2 id="property-form-title" className="text-2xl font-bold text-[#002861]">

              {propiedad
                ? "Editar propiedad"
                : "Registrar propiedad"}

            </h2>

            <p className="text-sm text-gray-500 mt-1">

              Completa la información del inmueble.

            </p>

          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar formulario"
            className="p-2 text-gray-500 hover:text-red-600 transition cursor-pointer disabled:opacity-50"
          >

            <FaTimes size={22} />

          </button>

        </div>

        {/* FORMULARIO */}

        <form onSubmit={handleSubmit} className="p-6 space-y-6">

          {/* MENSAJES DE ERROR */}

          {error && (

            <div role="alert" className="bg-red-100 text-red-700 rounded-lg p-4">

              {error}

            </div>

          )}

          {errorCatalogos && (

            <div role="alert" className="bg-red-100 text-red-700 rounded-lg p-4">

              {errorCatalogos}

              <button
                type="button"
                onClick={() => setReintento((n) => n + 1)}
                className="block underline mt-2 cursor-pointer"
              >

                Reintentar

              </button>

            </div>

          )}

          {/* INFORMACIÓN GENERAL */}

          <section>

            <h3 className="text-lg font-bold text-[#002861] mb-4">

              Información general

            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              {/* CÓDIGO */}

              <label>

                Código

                <input
                  required
                  maxLength={50}
                  className={claseCampo}
                  value={form.codigo}
                  onChange={(e) => actualizarCampo("codigo", e.target.value)}
                  placeholder="EL-001"
                />

              </label>

              {/* TIPO DE PROPIEDAD */}

              <label>

                Tipo de propiedad

                <select
                  required
                  disabled={saving || cargandoCatalogos || !!errorCatalogos}
                  className={claseCampo}
                  value={tipoId}
                  onChange={(e) => setTipoId(e.target.value)}
                >

                  <option value="">

                    {cargandoCatalogos
                      ? "Cargando..."
                      : "Seleccionar tipo"}

                  </option>

                  {tipos.map((opcion) => (

                    <option
                      key={opcion.id}
                      value={String(opcion.id)}
                      disabled={!opcion.activo && String(opcion.id) !== tipoId}
                    >

                      {opcion.nombre}

                      {!opcion.activo ? " (Inactivo)" : ""}

                    </option>

                  ))}

                </select>

              </label>

              {/* NOMBRE */}

              <label className="md:col-span-2">

                Nombre de la propiedad

                <input
                  required
                  maxLength={100}
                  className={claseCampo}
                  value={form.nombre}
                  onChange={(e) => actualizarCampo("nombre", e.target.value)}
                />

              </label>

              {/* UBICACIÓN */}

              <label>

                Ciudad / Sector

                <select
                  required
                  disabled={saving || cargandoCatalogos || !!errorCatalogos}
                  className={claseCampo}
                  value={ubicacionId}
                  onChange={(e) => setUbicacionId(e.target.value)}
                >

                  <option value="">

                    {cargandoCatalogos
                      ? "Cargando..."
                      : "Seleccionar ubicación"}

                  </option>

                  {ubicaciones.map((opcion) => (

                    <option
                      key={opcion.id}
                      value={String(opcion.id)}
                      disabled={!opcion.activo && String(opcion.id) !== ubicacionId}
                    >

                      {opcion.nombre}

                      {!opcion.activo ? " (Inactiva)" : ""}

                    </option>

                  ))}

                </select>

              </label>

              {/* DIRECCIÓN */}

              <label>

                Dirección

                <input
                  required
                  maxLength={255}
                  className={claseCampo}
                  value={form.direccion}
                  onChange={(e) => actualizarCampo("direccion", e.target.value)}
                />

              </label>

              {/* EDITOR DE DESCRIPCIÓN */}

              <div className="md:col-span-2 min-w-0">

                <p className="mb-2 font-medium text-gray-700">

                  Descripción de la propiedad

                </p>

                <RichTextEditor
                  value={form.descripcion}
                  onChange={(contenido) =>
                    actualizarCampo("descripcion", contenido)
                  }
                  disabled={saving}
                />

              </div>

            </div>

          </section>

          <hr className="border-gray-200" />

          {/* CARACTERÍSTICAS */}

          <section>

            <h3 className="text-lg font-bold text-[#002861] mb-4">

              Características

            </h3>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">

              {/* HABITACIONES */}

              <label>

                Habitaciones

                <input
                  type="number"
                  min={0}
                  step={1}
                  className={claseCampo}
                  value={form.habitaciones}
                  onChange={(e) => actualizarCampo("habitaciones", e.target.value)}
                />

              </label>

              {/* BAÑOS */}

              <label>

                Baños

                <input
                  type="number"
                  min={0}
                  max={99.9}
                  step={0.1}
                  className={claseCampo}
                  value={form.banos}
                  onChange={(e) => actualizarCampo("banos", e.target.value)}
                />

              </label>

              {/* PARQUEOS */}

              <label>

                Parqueos

                <input
                  type="number"
                  min={0}
                  step={1}
                  className={claseCampo}
                  value={form.parqueos}
                  onChange={(e) => actualizarCampo("parqueos", e.target.value)}
                />

              </label>

              {/* NIVELES */}

              <label>

                Niveles

                <input
                  type="number"
                  min={0}
                  step={1}
                  className={claseCampo}
                  value={form.niveles}
                  onChange={(e) => actualizarCampo("niveles", e.target.value)}
                />

              </label>

              {/* TAMAÑO */}

              <label>

                Tamaño

                <input
                  type="number"
                  min={0}
                  step={0.01}
                  className={claseCampo}
                  value={form.tamano}
                  onChange={(e) => actualizarCampo("tamano", e.target.value)}
                />

              </label>

              {/* UNIDAD DE TAMAÑO */}

              <label>

                Unidad de tamaño

                <select
                  className={claseCampo}
                  value={form.unidad_tamano}
                  onChange={(e) => actualizarCampo("unidad_tamano", e.target.value)}
                >

                  <option value="m²">Metros cuadrados (m²)</option>

                  <option value="ft²">Pies cuadrados (ft²)</option>

                  <option value="tareas">Tareas</option>

                </select>

              </label>

            </div>

          </section>

          <hr className="border-gray-200" />

          {/* INFORMACIÓN COMERCIAL */}

          <section>

            <h3 className="text-lg font-bold text-[#002861] mb-4">

              Información comercial

            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              {/* PRECIO */}

              <label>

                Precio

                <input
                  required
                  type="number"
                  min={0.01}
                  step={0.01}
                  className={claseCampo}
                  value={form.precio}
                  onChange={(e) => actualizarCampo("precio", e.target.value)}
                />

              </label>

              {/* MONEDA */}

              <label>

                Moneda

                <select
                  className={claseCampo}
                  value={form.moneda}
                  onChange={(e) =>
                    actualizarCampo(
                      "moneda",
                      e.target.value as "USD" | "DOP"
                    )
                  }
                >

                  <option value="USD">Dólares (USD)</option>

                  <option value="DOP">Pesos dominicanos (DOP)</option>

                </select>

              </label>

              {/* OPERACIÓN */}

              <label>

                Operación

                <select
                  className={claseCampo}
                  value={form.tipo}
                  onChange={(e) =>
                    actualizarCampo(
                      "tipo",
                      e.target.value as "venta" | "alquiler"
                    )
                  }
                >

                  <option value="venta">Venta</option>

                  <option value="alquiler">Alquiler</option>

                </select>

              </label>

              {/* ESTADO */}

              <label>

                Estado

                <select
                  className={claseCampo}
                  value={form.estado}
                  onChange={(e) =>
                    actualizarCampo(
                      "estado",
                      e.target.value as "disponible" | "vendido" | "alquilado"
                    )
                  }
                >

                  <option value="disponible">Disponible</option>

                  <option value="vendido">Vendido</option>

                  <option value="alquilado">Alquilado</option>

                </select>

              </label>

              {/* PROPIEDAD DESTACADA */}

              <label className="sm:col-span-2 flex items-center gap-3 p-4 rounded-xl border border-gray-200 bg-gray-50 cursor-pointer">

                <input
                  type="checkbox"
                  checked={form.destacada}
                  onChange={(e) =>
                    actualizarCampo("destacada", e.target.checked)
                  }
                  className="w-5 h-5 accent-[#002861]"
                />

                <div>

                  <span className="font-semibold text-gray-800">

                    Propiedad destacada

                  </span>

                  <p className="text-sm text-gray-500">

                    Mostrar esta propiedad con prioridad en el catálogo.

                  </p>

                </div>

              </label>

            </div>

          </section>

          {/* BOTONES */}

          <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 pt-5">

            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-6 py-3 rounded-xl border border-gray-300 text-gray-700 font-semibold hover:bg-gray-100 transition cursor-pointer disabled:opacity-50"
            >

              Cancelar

            </button>

            <button
              type="submit"
              disabled={
                saving ||
                cargandoCatalogos ||
                !!errorCatalogos ||
                !ubicacionId ||
                !tipoId
              }
              className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#002861] text-white font-semibold hover:bg-[#003b8f] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >

              {saving ? (

                <>

                  <span className="w-5 h-5 rounded-full border-2 border-white/40 border-t-white animate-spin" />

                  Guardando...

                </>

              ) : (

                <>

                  <FaSave />

                  {propiedad
                    ? "Guardar cambios"
                    : "Registrar propiedad"}

                </>

              )}

            </button>

          </div>

        </form>

      </div>

    </div>

  );

}
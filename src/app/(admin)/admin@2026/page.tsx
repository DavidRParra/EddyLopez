"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { FaVideo, FaTrash, FaEdit, FaUpload, FaDatabase, FaExclamationTriangle, FaEye } from "react-icons/fa";
import AdminImagesSection from "../../../components/AdminImagesSection";
import AdminPropertiesSection from "@/components/AdminPropertiesSection";
import AdminCatalogsSection from "@/components/AdminCatalogsSection";

interface Video {
  id: number;
  title: string;
  file_name: string;
  file_path: string;
  file_size: number;
  username: string;
  user_id: number;
  created_at: string;
}

interface StorageStats {
  usedStorageBytes: number;
  usedStorageGB: string;
  maxStorageBytes: number;
  maxStorageGB: number;
  availableStorageBytes: number;
  availableStorageGB: string;
  porcentajeUtilizado: number;
  isFull: boolean;
  desglose: {
    imagenes: {
      bytes: number;
      gb: string;
    };
    videos: {
      bytes: number;
      gb: string;
    };
    inmuebles: {
      bytes: number;
      gb: string;
    };
  };
}

export default function AdminVideosPage() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // ALMACENAMIENTO GENERAL COMPARTIDO

  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);
  const [storageError, setStorageError] = useState("");

  // ESTADOS PARA MODALES Y FORMULARIOS

  const [isUploading, setIsUploading] = useState(false);
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);

  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);

  // ======================================================
  // CONSULTAR ALMACENAMIENTO GENERAL
  // ======================================================

  const fetchStorage = async () => {
    try {
      const res = await fetch("/apis/storage-stats", {
        cache: "no-store",
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setStorageError(
          data.message || "No se pudo consultar el almacenamiento."
        );

        return;
      }

      setStorageStats(data);
      setStorageError("");

    } catch {
      setStorageError("Error al consultar el almacenamiento.");
    }
  };

  // ======================================================
  // CARGAR VIDEOS Y ALMACENAMIENTO
  // ======================================================

  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const resVideos = await fetch("/apis/videos", {
        cache: "no-store",
      });

      const dataVideos = await resVideos.json();

      if (resVideos.ok) {
        setVideos(dataVideos.videos || []);
      } else {
        setError(
          dataVideos.error || "No se pudieron cargar los videos."
        );
      }

      await fetchStorage();

    } catch {
      setError("Error de red al conectar con el servidor.");

    } finally {
      setLoading(false);
    }
  };

  // CARGAR DATOS AL INICIAR

  useEffect(() => {
    fetchData();

    // ACTUALIZAR ALMACENAMIENTO CADA 30 SEGUNDOS

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchStorage();
      }
    }, 30000);

    return () => window.clearInterval(interval);
  }, []);

  // ======================================================
  // CALCULAR PORCENTAJES
  // ======================================================

  const percentage = storageStats
    ? Math.min(
        Number(
          (
            (storageStats.usedStorageBytes /
              storageStats.maxStorageBytes) *
            100
          ).toFixed(1)
        ),
        100
      )
    : 0;

  const freePercentage = Number(
    (100 - percentage).toFixed(1)
  );

  // PARÁMETROS DEL GRÁFICO CIRCULAR

  const radius = 52;
  const strokeWidth = 36;
  const circumference = 2 * Math.PI * radius;

  const usedLength =
    (percentage / 100) * circumference;

  const freeLength =
    (freePercentage / 100) * circumference;

  const angleUsedMid =
    -Math.PI / 2 + (percentage / 100) * Math.PI;

  const angleFreeMid =
    -Math.PI / 2 +
    (percentage / 100) * 2 * Math.PI +
    (freePercentage / 100) * Math.PI;

  const xUsed = 80 + radius * Math.cos(angleUsedMid);
  const yUsed = 80 + radius * Math.sin(angleUsedMid);

  const xFree = 80 + radius * Math.cos(angleFreeMid);
  const yFree = 80 + radius * Math.sin(angleFreeMid);

  // ======================================================
  // SUBIR VIDEO
  // ======================================================

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!file || !title.trim()) {
      setError(
        "Por favor complete el título y seleccione un archivo de video."
      );

      return;
    }

    if (file.size > 200 * 1024 * 1024) {
      setError("El video no puede superar los 200 MB.");
      return;
    }

    const formData = new FormData();

    formData.append("title", title.trim());
    formData.append("file", file);

    try {
      setLoading(true);
      setError("");
      setSuccessMsg("");

      const res = await fetch("/apis/videos", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setSuccessMsg(
          data.message || "Video subido correctamente."
        );

        setTitle("");
        setFile(null);
        setIsUploading(false);

        await fetchData();

      } else {
        setError(
          data.error ||
          data.message ||
          "El servidor rechazó la subida del video."
        );

        await fetchStorage();
      }

    } catch {
      setError(
        "Error al subir el archivo. Verifique su conexión."
      );

    } finally {
      setLoading(false);
    }
  };

  // ======================================================
  // ACTUALIZAR VIDEO
  // ======================================================

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingVideo) return;

    if (!title.trim()) {
      setError("El título es obligatorio.");
      return;
    }

    const formData = new FormData();

    formData.append("id", String(editingVideo.id));
    formData.append("title", title.trim());

    if (file) {
      if (file.size > 200 * 1024 * 1024) {
        setError("El video no puede superar los 200 MB.");
        return;
      }

      formData.append("file", file);
    }

    try {
      setLoading(true);
      setError("");
      setSuccessMsg("");

      const res = await fetch("/apis/videos", {
        method: "PUT",
        body: formData,
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setSuccessMsg(
          data.message || "Publicación actualizada correctamente."
        );

        setEditingVideo(null);
        setTitle("");
        setFile(null);

        await fetchData();

      } else {
        setError(
          data.error ||
          data.message ||
          "No se pudo actualizar la publicación."
        );

        await fetchStorage();
      }

    } catch {
      setError("Error al actualizar la publicación.");

    } finally {
      setLoading(false);
    }
  };

  // ======================================================
  // ELIMINAR VIDEO
  // ======================================================

  const handleDelete = async (id: number) => {
    if (
      !confirm(
        "¿Estás seguro de eliminar este video? Se borrará el archivo y su registro en la base de datos."
      )
    ) {
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccessMsg("");

      const res = await fetch(`/apis/videos?id=${id}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setSuccessMsg(
          data.message || "Video eliminado correctamente."
        );

        await fetchData();

      } else {
        setError(
          data.error ||
          data.message ||
          "No se pudo eliminar el video."
        );
      }

    } catch {
      setError("Error al intentar eliminar.");

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 p-6 md:p-10">
      <div className="max-w-6xl mx-auto">

        {/* CABECERA */}

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 border-b pb-6">
          <div>
            <h1 className="text-3xl font-bold text-[#002861] flex items-center gap-3">
              <FaVideo /> Panel Administrativo - Eddy López Inmobiliaria
            </h1>

            <p className="text-gray-600 mt-1">
              Gestión de videos, imágenes, inmuebles y almacenamiento general.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">

            <Link
              href="/videos"
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2.5 rounded-xl font-medium shadow-sm transition flex items-center justify-center gap-2 flex-1 md:flex-initial"
            >
              <FaEye /> Ver Videos Públicos
            </Link>

            <button
              disabled={loading}
              onClick={() => {
                setIsUploading(true);
                setEditingVideo(null);
                setTitle("");
                setFile(null);
                setError("");
              }}
              className="bg-[#002861] hover:bg-[#001d47] text-white px-5 py-2.5 rounded-xl font-medium shadow-md transition flex items-center justify-center gap-2 flex-1 md:flex-initial disabled:opacity-50"
            >
              <FaUpload /> Subir Nuevo Video
            </button>

          </div>
        </div>

        {/* ALERTAS */}

        {error && (
          <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-6 rounded-lg flex justify-between items-center shadow-sm">
            <span>{error}</span>

            <button
              onClick={() => setError("")}
              className="font-bold"
            >
              &times;
            </button>
          </div>
        )}

        {successMsg && (
          <div className="bg-green-100 border-l-4 border-green-500 text-green-700 p-4 mb-6 rounded-lg flex justify-between items-center shadow-sm">
            <span>{successMsg}</span>

            <button
              onClick={() => setSuccessMsg("")}
              className="font-bold"
            >
              &times;
            </button>
          </div>
        )}

        {/* ALMACENAMIENTO GENERAL */}

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 mb-8 flex flex-col md:flex-row items-center justify-between gap-8">

          <div className="flex-1">

            <h2 className="text-2xl font-bold text-[#002861] flex items-center gap-3 mb-3">
              <FaDatabase /> Almacenamiento General - Límite: {storageStats?.maxStorageGB ?? 5} GB
            </h2>

            <p className="text-gray-600 text-lg mb-6">
              Espacio compartido entre videos, imágenes y fotografías de inmuebles.
            </p>

            {storageError && (
              <p className="text-red-600 text-sm mb-4">
                {storageError}
                {storageStats && " Se muestran los últimos datos disponibles."}
              </p>
            )}

            {!storageStats && !storageError && (
              <p className="text-gray-500">
                Consultando almacenamiento...
              </p>
            )}

            {storageStats && (
              <>
                <div className="flex flex-wrap gap-6 text-base font-semibold">

                  <div className="flex items-center gap-3">
                    <span className="w-4 h-4 rounded-full bg-[#E7000B] inline-block"></span>

                    <span>
                      Ocupado:{" "}
                      <strong className="text-lg">
                        {storageStats.usedStorageGB} GB
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="w-4 h-4 rounded-full bg-[#002861] inline-block"></span>

                    <span>
                      Disponible:{" "}
                      <strong className="text-lg">
                        {storageStats.availableStorageGB} GB
                      </strong>
                    </span>
                  </div>

                </div>

                {/* DESGLOSE POR CATEGORÍA */}

                <div className="flex flex-wrap gap-6 mt-5 text-sm text-gray-600">

                  <span>
                    Imágenes:{" "}
                    <strong>
                      {storageStats.desglose.imagenes.gb} GB
                    </strong>
                  </span>

                  <span>
                    Videos:{" "}
                    <strong>
                      {storageStats.desglose.videos.gb} GB
                    </strong>
                  </span>

                  <span>
                    Inmuebles:{" "}
                    <strong>
                      {storageStats.desglose.inmuebles.gb} GB
                    </strong>
                  </span>

                </div>

                {storageStats.isFull ? (
                  <p className="text-sm text-red-600 mt-4 flex items-center gap-2 font-bold">
                    <FaExclamationTriangle />
                    Se alcanzó el límite máximo de almacenamiento.
                  </p>
                ) : percentage > 85 && (
                  <p className="text-sm text-red-600 mt-4 flex items-center gap-2 font-bold">
                    <FaExclamationTriangle />
                    Estás cerca de alcanzar el límite máximo de almacenamiento.
                  </p>
                )}

              </>
            )}

            <button
              type="button"
              onClick={fetchStorage}
              className="mt-5 text-sm text-[#002861] font-semibold hover:underline"
            >
              Actualizar almacenamiento
            </button>

          </div>

          {/* GRÁFICO CIRCULAR EXISTENTE */}

          {storageStats && (
            <div className="relative w-48 h-48 flex items-center justify-center shrink-0">

              <svg viewBox="0 0 160 160" className="w-full h-full">

                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  stroke="#002861"
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  strokeDasharray={`${freeLength} ${circumference}`}
                  strokeDashoffset={-usedLength}
                  transform="rotate(-90 80 80)"
                />

                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  stroke="#E7000B"
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  strokeDasharray={`${usedLength} ${circumference}`}
                  strokeDashoffset="0"
                  transform="rotate(-90 80 80)"
                  className="transition-all duration-700 ease-out"
                />

                {percentage > 3 && (
                  <text
                    x={xUsed}
                    y={yUsed}
                    fill="#FFFFFF"
                    fontSize="13"
                    fontWeight="bold"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {percentage}%
                  </text>
                )}

                {freePercentage > 3 && (
                  <text
                    x={xFree}
                    y={yFree}
                    fill="#FFFFFF"
                    fontSize="13"
                    fontWeight="bold"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {freePercentage}%
                  </text>
                )}

              </svg>

            </div>
          )}

        </div>

        {/* MODAL PARA CREAR O EDITAR VIDEO */}

        {(isUploading || editingVideo) && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">

            <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 relative animate-in fade-in zoom-in duration-200">

              <h3 className="text-xl font-bold text-[#002861] mb-4">
                {editingVideo
                  ? "Editar Publicación de Video"
                  : "Subir Video al Servidor"}
              </h3>

              <form
                onSubmit={editingVideo ? handleUpdate : handleUpload}
                className="space-y-4"
              >

                {error && (
                  <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                    {error}
                  </p>
                )}

                <div>

                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Título del Video / Propiedad
                  </label>

                  <input
                    type="text"
                    required
                    maxLength={255}
                    value={title}
                    disabled={loading}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ej. Villa moderna en La Vega - Recorrido"
                    className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-[#002861] outline-none"
                  />

                </div>

                <div>

                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {editingVideo
                      ? "Reemplazar archivo de video (Opcional)"
                      : "Archivo de Video (MP4, MOV, etc.)"}
                  </label>

                  <input
                    type="file"
                    accept="video/*"
                    required={!editingVideo}
                    disabled={loading}
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="w-full border border-gray-300 rounded-lg p-2 text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-[#002861] file:text-white hover:file:bg-[#001d47]"
                  />

                  <p className="text-xs text-gray-500 mt-1">
                    Máximo 200 MB por video. Límite general compartido de 5 GB.
                  </p>

                </div>

                <div className="flex justify-end gap-3 mt-6">

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setIsUploading(false);
                      setEditingVideo(null);
                      setTitle("");
                      setFile(null);
                      setError("");
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-100 font-medium disabled:opacity-50"
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2 bg-[#002861] text-white rounded-lg hover:bg-[#001d47] font-medium shadow disabled:opacity-50"
                  >
                    {loading
                      ? "Procesando..."
                      : editingVideo
                        ? "Actualizar Cambios"
                        : "Subir y Guardar"}
                  </button>

                </div>

              </form>

            </div>

          </div>
        )}

        {/* PANEL DE VIDEOS */}

        <p className="text-4xl my-6 text-center">
          Panel para subir Videos
        </p>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden mb-10">

          <div className="px-8 py-6 border-b border-gray-200">
            <h3 className="text-2xl font-bold text-[#002861]">
              Videos Publicados ({videos.length})
            </h3>
          </div>

          <div className="max-h-120 overflow-y-auto overflow-x-auto">

            <table className="w-full text-left border-collapse relative">

              <thead className="sticky top-0 bg-gray-100 z-10">

                <tr className="bg-gray-100 text-gray-700 text-sm font-extrabold uppercase tracking-wider border-b border-gray-200">

                  <th className="py-5 px-8">Título</th>
                  <th className="py-5 px-8">Archivo</th>
                  <th className="py-5 px-8">Tamaño</th>
                  <th className="py-5 px-8">Admin</th>
                  <th className="py-5 px-8">Fecha</th>
                  <th className="py-5 px-8 text-center">Acciones</th>

                </tr>

              </thead>

              <tbody className="divide-y divide-gray-200 text-base">

                {videos.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="text-center py-12 text-gray-500 text-lg font-medium"
                    >
                      {loading
                        ? "Cargando videos..."
                        : "No hay videos publicados todavía."}
                    </td>
                  </tr>
                ) : (
                  videos.map((video) => (

                    <tr
                      key={video.id}
                      className="hover:bg-gray-50 transition"
                    >

                      <td className="py-5 px-8 font-bold text-gray-900 text-lg">
                        {video.title}
                      </td>

                      <td className="py-5 px-8 text-gray-600 truncate max-w-xs font-mono text-sm">
                        {video.file_name}
                      </td>

                      <td className="py-5 px-8 text-gray-700 font-semibold">
                        {(video.file_size / (1024 * 1024)).toFixed(2)} MB
                      </td>

                      <td className="py-5 px-8 text-gray-700 font-semibold">
                        {video.username || "Admin"}
                      </td>

                      <td className="py-5 px-8 text-gray-600 font-medium">
                        {video.created_at
                          ? new Date(video.created_at).toLocaleDateString()
                          : "Reciente"}
                      </td>

                      <td className="py-5 px-8 text-center space-x-3">

                        <button
                          disabled={loading}
                          onClick={() => {
                            setEditingVideo(video);
                            setIsUploading(false);
                            setTitle(video.title);
                            setFile(null);
                            setError("");
                          }}
                          className="bg-blue-50 text-blue-600 p-3 rounded-xl hover:bg-blue-100 transition inline-flex items-center text-lg shadow-sm disabled:opacity-50"
                          title="Editar"
                        >
                          <FaEdit />
                        </button>

                        <button
                          disabled={loading}
                          onClick={() => handleDelete(video.id)}
                          className="bg-red-50 text-red-600 p-3 rounded-xl hover:bg-red-100 transition inline-flex items-center text-lg shadow-sm disabled:opacity-50"
                          title="Eliminar"
                        >
                          <FaTrash />
                        </button>

                      </td>

                    </tr>

                  ))
                )}

              </tbody>

            </table>

          </div>

        </div>

        {/* PANEL DE IMÁGENES */}

        <p className="text-4xl text-center">
          Panel para subir Imágenes
        </p>

        <AdminImagesSection />

        {/* PANEL DE INMUEBLES */}

        <p className="text-4xl my-6 text-center">
          Panel de Inmuebles
        </p>

        <AdminPropertiesSection />

        <AdminCatalogsSection />

      </div>
    </div>
  );
}
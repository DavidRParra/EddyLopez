"use client";

import React, { useState } from "react";
import ScaleIn from "@/components/ScaleIn";
import { FaArrowRight } from "react-icons/fa";
import ModalImage from "@/components/modals/modal-image";

const initialFormData = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  appointmentDate: "",
  type: "",
  message: "",
};

function ContactoPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMessage, setModalMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState(initialFormData);

  const openModal = () => setIsModalOpen(true);
  const closeModal = () => setIsModalOpen(false);

  // FORMATEAR TELÉFONO
  const formatPhoneNumber = (value: string) => {
    const numbers = value.replace(/\D/g, "");
    const trimmed = numbers.slice(0, 10);

    if (trimmed.length > 6) {
      return `(${trimmed.slice(0, 3)})-${trimmed.slice(3, 6)}-${trimmed.slice(6)}`;
    }

    if (trimmed.length > 3) {
      return `(${trimmed.slice(0, 3)})-${trimmed.slice(3)}`;
    }

    return trimmed;
  };

  // MANEJAR CAMBIOS DEL FORMULARIO
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: name === "phone" ? formatPhoneNumber(value) : value,
    }));
  };

  // ENVIAR FORMULARIO
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (saving) return;

    if (formData.phone.replace(/\D/g, "").length !== 10) {
      setModalMessage("Por favor, introduce un teléfono válido.");
      openModal();
      return;
    }

    setSaving(true);

    try {
      // GUARDAR EN LA BASE DE DATOS
      const res = await fetch("/apis/guardar_formulario", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      const contentType = res.headers.get("content-type");

      if (!contentType?.includes("application/json")) {
        throw new Error(`Error ${res.status}. Verifica la ruta de la API.`);
      }

      const data = await res.json();

      if (!res.ok || data.success !== true) {
        throw new Error(data.message || "Error al guardar el formulario.");
      }

      // PREPARAR MENSAJE DE WHATSAPP
      const numeroWhatsApp = "18296133752";

      const tiposConsulta: Record<string, string> = {
        compra: "Compra",
        alquiler: "Alquiler",
        venta: "Venta",
        evaluacion: "Evaluación",
        hipoteca: "Hipoteca",
        otro: "Otro",
      };

      const mensajeWhatsApp = [
        "Hola, deseo confirmar mi cita.",
        "",
        `Nombre: ${formData.firstName}`,
        `Apellido: ${formData.lastName}`,
        `Teléfono: ${formData.phone}`,
        `Correo: ${formData.email}`,
        `Tipo de consulta: ${tiposConsulta[formData.type] || formData.type}`,
        `Fecha de la consulta: ${formData.appointmentDate}`,
        `Mensaje: ${formData.message}`,
      ].join("\n");

      const enlaceWhatsApp = `https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(mensajeWhatsApp)}`;

      // LIMPIAR FORMULARIO
      setFormData(initialFormData);

      // REDIRECCIONAR A WHATSAPP
      window.location.href = enlaceWhatsApp;

    } catch (error) {
      console.error("Error al guardar el formulario:", error);

      setModalMessage(
        error instanceof Error
          ? error.message
          : "Error al guardar el formulario."
      );

      openModal();

    } finally {
      setSaving(false);
    }
  };

  // FECHA ACTUAL
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Santo_Domingo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return (
    <main
      className="min-h-screen w-full flex items-center justify-center px-4 py-10 sm:px-6 sm:py-12 md:px-8 md:py-14 lg:px-12 lg:py-16 bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/Slider5.jpg')" }}
    >

      {/* FORMULARIO PRINCIPAL */}

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[1100px] mx-auto rounded-2xl shadow-2xl overflow-hidden"
      >
        <ScaleIn>
          <div className="w-full bg-white px-6 py-8 sm:px-8 sm:py-10 md:px-12 md:py-12 lg:px-16 lg:py-14">

            {/* TÍTULO */}

            <div className="mb-8 sm:mb-10 md:mb-12">
              <h2 className="text-[#2200b8] font-bold text-3xl sm:text-4xl md:text-5xl leading-tight mb-3">
                Formulario de Consultas
              </h2>

              <p className="text-gray-700 text-lg md:text-xl font-semibold leading-relaxed">
                Cuéntanos lo que buscas y lo haremos realidad.
              </p>
            </div>

            {/* NOMBRE / APELLIDO */}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 mb-7 md:mb-8">

              {/* NOMBRE */}

              <div className="flex flex-col">
                <label
                  htmlFor="firstName"
                  className="mb-2 text-[#2200b8] font-semibold text-lg md:text-xl"
                >
                  Nombre
                  <span className="text-red-700"> *</span>
                </label>

                <input
                  id="firstName"
                  type="text"
                  required
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  placeholder="Jose"
                  autoComplete="given-name"
                  className="w-full border border-gray-300 rounded-lg py-3 px-4 sm:py-3.5 sm:px-5 text-lg md:!text-xl text-gray-800 bg-white outline-none focus:border-[#2200b8] focus:ring-2 focus:ring-[#2200b8]/20 transition-all duration-200"
                />
              </div>

              {/* APELLIDO */}

              <div className="flex flex-col">
                <label
                  htmlFor="lastName"
                  className="mb-2 text-[#2200b8] font-semibold text-lg md:text-xl"
                >
                  Apellido
                  <span className="text-red-700"> *</span>
                </label>

                <input
                  id="lastName"
                  type="text"
                  required
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  placeholder="Rodriguez"
                  autoComplete="family-name"
                  className="w-full border border-gray-300 rounded-lg py-3 px-4 sm:py-3.5 sm:px-5 text-lg md:!text-xl text-gray-800 bg-white outline-none focus:border-[#2200b8] focus:ring-2 focus:ring-[#2200b8]/20 transition-all duration-200"
                />
              </div>

            </div>

            {/* TELÉFONO / CORREO */}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 mb-7 md:mb-8">

              {/* TELÉFONO */}

              <div className="flex flex-col">
                <label
                  htmlFor="phone"
                  className="mb-2 text-[#2200b8] font-semibold text-lg md:text-xl"
                >
                  Teléfono
                  <span className="text-red-700"> *</span>
                </label>

                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  required
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="(829)-999-2211"
                  maxLength={14}
                  autoComplete="tel-national"
                  className="w-full border border-gray-300 rounded-lg py-3 px-4 sm:py-3.5 sm:px-5 text-lg md:!text-xl text-gray-800 bg-white outline-none focus:border-[#2200b8] focus:ring-2 focus:ring-[#2200b8]/20 transition-all duration-200"
                />
              </div>

              {/* CORREO */}

              <div className="flex flex-col">
                <label
                  htmlFor="email"
                  className="mb-2 text-[#2200b8] font-semibold text-lg md:text-xl"
                >
                  Correo
                  <span className="text-red-700"> *</span>
                </label>

                <input
                  id="email"
                  type="email"
                  required
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="JRodriguez@Ejemplo.com"
                  autoComplete="email"
                  className="w-full border border-gray-300 rounded-lg py-3 px-4 sm:py-3.5 sm:px-5 text-lg md:!text-xl text-gray-800 bg-white outline-none focus:border-[#2200b8] focus:ring-2 focus:ring-[#2200b8]/20 transition-all duration-200"
                />
              </div>

            </div>

            {/* TIPO / FECHA */}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 mb-7 md:mb-8">

              {/* TIPO DE CONSULTA */}

              <div className="flex flex-col">
                <label
                  htmlFor="type"
                  className="mb-2 text-[#2200b8] font-semibold text-lg md:text-xl"
                >
                  Tipo de consulta
                  <span className="text-red-700"> *</span>
                </label>

                <select
                  id="type"
                  name="type"
                  value={formData.type}
                  onChange={handleChange}
                  required
                  className="w-full border border-gray-300 rounded-lg py-3 px-4 sm:py-3.5 sm:px-5 text-lg md:!text-xl text-gray-800 bg-white outline-none focus:border-[#2200b8] focus:ring-2 focus:ring-[#2200b8]/20 transition-all duration-200"
                >
                  <option value="" disabled>
                    --Seleccione una opción--
                  </option>

                  <option value="compra">Compra</option>
                  <option value="alquiler">Alquiler</option>
                  <option value="venta">Venta</option>
                  <option value="evaluacion">Evaluación</option>
                  <option value="hipoteca">Hipoteca</option>
                  <option value="otro">Otro</option>
                </select>
              </div>

              {/* FECHA */}

              <div className="flex flex-col">
                <label
                  htmlFor="appointmentDate"
                  className="mb-2 text-[#2200b8] font-semibold text-lg md:text-xl"
                >
                  Fecha de la consulta
                  <span className="text-red-700"> *</span>
                </label>

                <input
                  id="appointmentDate"
                  type="date"
                  name="appointmentDate"
                  min={today}
                  value={formData.appointmentDate}
                  onChange={handleChange}
                  required
                  className="w-full border border-gray-300 rounded-lg py-3 px-4 sm:py-3.5 sm:px-5 text-lg md:!text-xl text-gray-800 bg-white outline-none focus:border-[#2200b8] focus:ring-2 focus:ring-[#2200b8]/20 transition-all duration-200"
                />
              </div>

            </div>

            {/* MENSAJE */}

            <div className="flex flex-col mb-9 md:mb-10">
              <label
                htmlFor="message"
                className="mb-2 text-[#2200b8] font-semibold text-lg md:text-xl"
              >
                Mensaje
                <span className="text-red-700"> *</span>
              </label>

              <textarea
                id="message"
                name="message"
                required
                value={formData.message}
                onChange={handleChange}
                placeholder="Escribe tu mensaje aquí..."
                rows={6}
                className="w-full border border-gray-300 rounded-lg py-3 px-4 sm:py-4 sm:px-5 text-lg md:!text-xl text-gray-800 bg-white resize-none outline-none focus:border-[#2200b8] focus:ring-2 focus:ring-[#2200b8]/20 transition-all duration-200"
              />
            </div>

            {/* BOTÓN */}

            <div className="flex justify-center">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center justify-center gap-3 rounded-full bg-[#2200b8] text-white px-7 py-3 sm:px-8 sm:py-3.5 text-lg md:!text-xl font-semibold border border-[#2200b8] cursor-pointer transition-all duration-300 hover:bg-white hover:text-[#2200b8] hover:shadow-xl active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? "Guardando..." : "Confirmar cita"}

                <FaArrowRight className="w-12 h-12 p-1 border border-current rounded-full" />
              </button>
            </div>

          </div>
        </ScaleIn>
      </form>

      {/* MODAL */}

      <ModalImage isOpen={isModalOpen} onClose={closeModal}>
        <div className="w-[90vw] sm:w-[500px] max-w-[95vw] flex flex-col justify-center items-center bg-white rounded-2xl p-6 sm:p-8 md:p-10 gap-6 shadow-2xl">

          <p className="text-center text-base sm:text-lg md:text-xl font-bold leading-relaxed whitespace-pre-line text-gray-800">
            {modalMessage}
          </p>

          <button
            type="button"
            className="bg-[#2200b8] text-white py-2.5 px-8 rounded-lg text-base sm:text-lg font-semibold hover:bg-[#150078] transition-colors cursor-pointer"
            onClick={closeModal}
          >
            Ok
          </button>

        </div>
      </ModalImage>

    </main>
  );
}

export default ContactoPage;
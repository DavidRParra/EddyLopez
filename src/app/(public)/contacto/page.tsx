"use client";

import React, { useState } from "react";
import ScaleIn from "@/components/ScaleIn";
import { FaArrowRight } from "react-icons/fa";

const labelClassName =
  "mb-2 text-[#2200b8] font-semibold text-lg md:text-xl";

const inputClassName =
  "w-full border border-gray-300 rounded-lg py-3 px-4 sm:py-3.5 sm:px-5 text-lg md:!text-xl text-gray-800 bg-white outline-none focus:border-[#2200b8] focus:ring-2 focus:ring-[#2200b8]/20 transition-all duration-200";

const rowClassName =
  "grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 mb-7 md:mb-8";

function ContactoPage() {
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    appointmentDate: "",
    type: "",
    message: "",
  });

  const [loading, setLoading] = useState(false);

  // MANEJO DE LOS CAMPOS
  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // FORMATO DEL TELÉFONO
  const formatPhoneNumber = (value: string) => {
    const numbers = value.replace(/\D/g, "");
    const trimmed = numbers.slice(0, 10);

    if (trimmed.length < 4) return trimmed;

    if (trimmed.length < 7) {
      return `(${trimmed.slice(0, 3)})-${trimmed.slice(3)}`;
    }

    return `(${trimmed.slice(0, 3)})-${trimmed.slice(3, 6)}-${trimmed.slice(6)}`;
  };

  const handlePhoneChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const phone = formatPhoneNumber(e.target.value);

    setFormData((previous) => ({
      ...previous,
      phone,
    }));
  };

  // ENVÍO DEL FORMULARIO
  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (loading) return;

    setLoading(true);

    try {
      // GUARDAR EN LA BASE DE DATOS
      const res = await fetch("/apis/guardar_formulario", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(
          data.message || "Error al guardar en la base de datos."
        );
      }

      // CONFIGURACIÓN DE WHATSAPP
      const numeroWhatsApp = "18296133752";

      const tiposConsulta: Record<string, string> = {
        compra: "Compra",
        alquiler: "Alquiler",
        venta: "Venta",
        evaluacion: "Evaluación",
        hipoteca: "Hipoteca",
        otro: "Otro",
      };

      // MENSAJE DE WHATSAPP
      const mensajeWhatsApp = [
        "Hola, deseo confirmar una cita.",
        "",
        "*DATOS DE LA CITA*",
        "",
        `*Nombre:* ${formData.firstName}`,
        `*Apellido:* ${formData.lastName}`,
        `*Teléfono:* ${formData.phone}`,
        `*Correo:* ${formData.email}`,
        `*Tipo de consulta:* ${tiposConsulta[formData.type] || formData.type}`,
        `*Fecha de la consulta:* ${formData.appointmentDate}`,
        `*Mensaje:* ${formData.message}`,
      ].join("\n");

      // GENERAR ENLACE DE WHATSAPP
      const enlaceWhatsApp = `https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(mensajeWhatsApp)}`;

      // REDIRECCIONAR A WHATSAPP
      window.location.href = enlaceWhatsApp;

    } catch (error) {
      console.error("Error al guardar el formulario:", error);

      alert(
        error instanceof Error
          ? error.message
          : "Error al guardar el formulario."
      );
    } finally {
      setLoading(false);
    }
  };

  // FECHA ACTUAL DE REPÚBLICA DOMINICANA
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/Santo_Domingo",
  });

  return (
    <main
      className="
        min-h-screen w-full flex items-center justify-center
        px-4 py-10 sm:px-6 sm:py-12 md:px-8 md:py-14 lg:px-12 lg:py-16
        bg-cover bg-center bg-no-repeat
      "
      style={{ backgroundImage: "url('/Slider5.jpg')" }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[1100px] mx-auto rounded-2xl shadow-2xl overflow-hidden"
      >
        <ScaleIn>
          <div className="w-full bg-white px-6 py-8 sm:px-8 sm:py-10 md:px-12 md:py-12 lg:px-16 lg:py-14">

            {/* CABECERA */}
            <div className="mb-8 sm:mb-10 md:mb-12">
              <h2 className="text-[#2200b8] font-bold text-3xl sm:text-4xl md:text-5xl leading-tight mb-3">
                Formulario de Consultas
              </h2>

              <p className="text-gray-700 text-lg md:text-xl font-semibold leading-relaxed">
                Cuéntanos lo que buscas y lo haremos realidad.
              </p>
            </div>

            {/* NOMBRE Y APELLIDO */}
            <div className={rowClassName}>
              <div className="flex flex-col">
                <label
                  htmlFor="firstName"
                  className={labelClassName}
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
                  className={inputClassName}
                />
              </div>

              <div className="flex flex-col">
                <label
                  htmlFor="lastName"
                  className={labelClassName}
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
                  className={inputClassName}
                />
              </div>
            </div>

            {/* TELÉFONO Y CORREO */}
            <div className={rowClassName}>
              <div className="flex flex-col">
                <label
                  htmlFor="phone"
                  className={labelClassName}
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
                  onChange={handlePhoneChange}
                  placeholder="(829)-999-2211"
                  minLength={14}
                  maxLength={14}
                  className={inputClassName}
                />
              </div>

              <div className="flex flex-col">
                <label
                  htmlFor="email"
                  className={labelClassName}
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
                  className={inputClassName}
                />
              </div>
            </div>

            {/* TIPO DE CONSULTA Y FECHA */}
            <div className={rowClassName}>
              <div className="flex flex-col">
                <label
                  htmlFor="type"
                  className={labelClassName}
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
                  className={inputClassName}
                >
                  <option value="" disabled>
                    --Seleccione una opción--
                  </option>

                  <option value="compra">
                    Compra
                  </option>

                  <option value="alquiler">
                    Alquiler
                  </option>

                  <option value="venta">
                    Venta
                  </option>

                  <option value="evaluacion">
                    Evaluación
                  </option>

                  <option value="hipoteca">
                    Hipoteca
                  </option>

                  <option value="otro">
                    Otro
                  </option>
                </select>
              </div>

              <div className="flex flex-col">
                <label
                  htmlFor="appointmentDate"
                  className={labelClassName}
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
                  className={inputClassName}
                />
              </div>
            </div>

            {/* MENSAJE */}
            <div className="flex flex-col mb-9 md:mb-10">
              <label
                htmlFor="message"
                className={labelClassName}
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
                className="
                  w-full border border-gray-300 rounded-lg
                  py-3 px-4 sm:py-4 sm:px-5
                  text-lg md:!text-xl text-gray-800 bg-white
                  resize-none outline-none focus:border-[#2200b8]
                  focus:ring-2 focus:ring-[#2200b8]/20
                  transition-all duration-200
                "
              />
            </div>

            {/* BOTÓN DE ENVÍO */}
            <div className="flex justify-center">
              <button
                type="submit"
                disabled={loading}
                className="
                  flex items-center justify-center gap-3 rounded-full
                  bg-[#2200b8] text-white px-7 py-3 sm:px-8 sm:py-3.5
                  text-lg md:!text-xl font-semibold border border-[#2200b8]
                  cursor-pointer transition-all duration-300
                  hover:bg-white hover:text-[#2200b8] hover:shadow-xl
                  active:scale-95
                  disabled:opacity-50 disabled:cursor-not-allowed
                "
              >
                {loading ? "Guardando..." : "Confirmar cita"}

                <FaArrowRight
                  className="w-12 h-12 p-1 border border-current rounded-full"
                />
              </button>
            </div>

          </div>
        </ScaleIn>
      </form>
    </main>
  );
}

export default ContactoPage;
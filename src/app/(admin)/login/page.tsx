"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, User } from "lucide-react";
import {
  FaFacebook,
  FaInstagram,
  FaTwitter,
  FaYoutube,
} from "react-icons/fa";

const tiposDeAcceso = [
  { value: "personal", label: "Administracion" },
  { value: "empresarial", label: "Citas" },
] as const;

type TipoDeAcceso = (typeof tiposDeAcceso)[number]["value"];

export default function LoginPage() {
  const router = useRouter();

  const [tab, setTab] = useState<TipoDeAcceso>("personal");
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/apis/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: usuario,
          password,
          tipoAcceso: tab,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        router.push("/admin@2026");
        router.refresh();
      } else {
        setError(data.message || "Credenciales incorrectas");
      }
    } catch {
      setError("Ocurrió un error al intentar iniciar sesión.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-5">
      <div className="grid min-h-[580px] w-full max-w-6xl grid-cols-1 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl md:grid-cols-2">
        <div className="flex items-center justify-center bg-white px-6 py-8 sm:px-8 md:px-10 lg:px-14">
          <div className="flex w-full max-w-[440px] flex-col">
            <div className="mx-auto mb-4">
              <Image
                src="/LOGO (5).png"
                alt="Logo de Eddy Lopez"
                width={144}
                height={144}
                className="h-36 w-36 object-contain"
              />
            </div>

            <h1 className="mb-2 text-center text-2xl font-bold text-gray-900">
              Eddy Lopez
            </h1>

            <p className="mb-6 text-center text-base text-gray-500">
              Inicia sesión en tu cuenta
            </p>

            <div
              role="group"
              aria-label="Tipo de acceso"
              className="mb-5 flex w-full overflow-hidden rounded-md"
            >
              {tiposDeAcceso.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={tab === value}
                  onClick={() => setTab(value)}
                  className={`flex-1 cursor-pointer py-3 text-base font-bold transition-colors ${
                    tab === value
                      ? "bg-[#F5BA0F] text-[#012967]"
                      : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-lg bg-red-100 p-3 text-center text-red-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center gap-3">
                <User
                  size={23}
                  aria-hidden="true"
                  className="shrink-0 text-[#012967]"
                />

                <label htmlFor="usuario" className="sr-only">
                  Usuario
                </label>

                <input
                  id="usuario"
                  name="usuario"
                  type="text"
                  value={usuario}
                  onChange={(event) => setUsuario(event.currentTarget.value)}
                  placeholder="Ingrese su usuario"
                  autoComplete="username"
                  className="w-full min-w-0 rounded-md border border-gray-500 bg-white px-3 py-3 text-lg text-gray-800 outline-none focus:border-[#012967] focus:ring-1 focus:ring-[#012967]"
                  required
                />
              </div>

              <div className="flex items-center gap-3">
                <LockKeyhole
                  size={23}
                  aria-hidden="true"
                  className="shrink-0 text-[#012967]"
                />

                <div className="flex w-full min-w-0 items-center gap-2 rounded-md border border-gray-500 px-3 py-3 focus-within:border-[#012967] focus-within:ring-1 focus-within:ring-[#012967]">
                  <label htmlFor="password" className="sr-only">
                    Contraseña
                  </label>

                  <input
                    id="password"
                    name="password"
                    type={mostrarPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.currentTarget.value)}
                    placeholder="Ingrese su contraseña"
                    autoComplete="current-password"
                    className="w-full min-w-0 bg-transparent text-lg text-gray-800 outline-none"
                    required
                  />

                  <button
                    type="button"
                    onClick={() => setMostrarPassword((visible) => !visible)}
                    aria-label={
                      mostrarPassword
                        ? "Ocultar contraseña"
                        : "Mostrar contraseña"
                    }
                    className="shrink-0 cursor-pointer text-gray-500 hover:text-[#012967]"
                  >
                    {mostrarPassword ? <EyeOff size={21} /> : <Eye size={21} />}
                  </button>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full cursor-pointer rounded-md bg-[#012967] py-3 text-lg font-bold text-white shadow-sm transition-colors hover:bg-[#011F50] disabled:opacity-60"
                >
                  {loading ? "Iniciando sesión..." : "Iniciar sesión"}
                </button>
              </div>
            </form>

            <hr className="mb-4 mt-5 border-gray-300" />

            <div className="flex flex-col items-center gap-3 text-center">
              <button type="button" disabled className="text-base text-gray-500">
                Olvidé mi clave
              </button>

              <button type="button" disabled className="text-base text-gray-500">
                Cambiar mi contraseña
              </button>
            </div>

            <hr className="mb-4 mt-5 border-gray-300" />

            <div className="flex flex-col items-center gap-3">
              <div
                aria-hidden="true"
                className="flex items-center justify-center gap-5 text-[#012967]"
              >
                <FaFacebook size={30} />
                <FaInstagram size={30} />
                <FaTwitter size={30} />
                <FaYoutube size={30} />
              </div>

              <p className="text-center text-base text-gray-700">
                Síguenos en nuestras redes sociales
              </p>
            </div>

            <Link
              href="/"
              className="mt-6 flex items-center justify-center gap-2 text-center text-gray-600 transition-colors hover:text-[#012967]"
            >
              <ArrowLeft size={18} aria-hidden="true" className="shrink-0" />
              Volver a la página principal
            </Link>

            <div className="mt-5 flex items-center justify-center gap-2">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[#F5BA0F]"
              />
              <p className="text-sm text-gray-500">Sistema administrativo</p>
            </div>
          </div>
        </div>

        <div className="hidden items-center justify-center border-l border-gray-200 bg-[linear-gradient(180deg,#F5BA0F_0%,#FFFFFF_100%)] p-12 md:flex">
          <div className="relative aspect-square w-full max-w-[420px]">
            <Image
              src="/LOGO (5).png"
              alt=""
              fill
              sizes="(min-width: 1024px) 420px, (min-width: 768px) 40vw, 0px"
              className="object-contain"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
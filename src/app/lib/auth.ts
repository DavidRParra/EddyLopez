import { SignJWT, jwtVerify } from "jose";

// ======================================================
// CONFIGURACIÓN DE LA SESIÓN
// ======================================================

export const SESSION_COOKIE = "admin_session";

export const SESSION_DURATION = 60 * 60 * 8;

const SESSION_ISSUER = "eddylopezrd";
const SESSION_AUDIENCE = "admin-panel";

// ======================================================
// TIPADO DE LA SESIÓN
// ======================================================

export interface AdminSession {
  username: string;
  role: "admin";
}

// ======================================================
// OBTENER CLAVE SECRETA
// ======================================================

function obtenerClaveSecreta() {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET no está configurada correctamente."
    );
  }

  return new TextEncoder().encode(secret);
}

// ======================================================
// CREAR TOKEN DE SESIÓN
// ======================================================

export async function crearSesion(
  username: string
): Promise<string> {

  const token = await new SignJWT({
    username,
    role: "admin",
  })
    .setProtectedHeader({
      alg: "HS256",
      typ: "JWT",
    })
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(
      Math.floor(Date.now() / 1000) + SESSION_DURATION
    )
    .sign(obtenerClaveSecreta());

  return token;
}

// ======================================================
// VERIFICAR TOKEN DE SESIÓN
// ======================================================

export async function verificarSesion(
  token: string | undefined
): Promise<AdminSession | null> {

  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(
      token,
      obtenerClaveSecreta(),
      {
        algorithms: ["HS256"],
        issuer: SESSION_ISSUER,
        audience: SESSION_AUDIENCE,
        requiredClaims: ["iat", "exp"],
      }
    );

    if (
      typeof payload.username !== "string" ||
      !payload.username.trim() ||
      payload.role !== "admin"
    ) {
      return null;
    }

    return {
      username: payload.username,
      role: "admin",
    };

  } catch {
    return null;
  }
}

// ======================================================
// CONFIGURACIÓN SEGURA DE LA COOKIE
// ======================================================

export function obtenerConfiguracionCookie() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge: SESSION_DURATION,
  };
}
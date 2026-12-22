import { NextResponse } from "next/server";
import mysql from "mysql2/promise";
import type { RowDataPacket } from "mysql2";

import {
  crearSesion,
  SESSION_COOKIE,
  obtenerConfiguracionCookie,
} from "@/app/lib/auth";

export const runtime = "nodejs";

// ======================================================
// TIPADO DEL ADMINISTRADOR
// ======================================================

interface Administrador extends RowDataPacket {
  username: string;
}

// ======================================================
// POST: INICIAR SESIÓN
// ======================================================

export async function POST(request: Request) {

  let connection: mysql.Connection | null = null;

  try {

    // OBTENER CREDENCIALES

    const body = await request.json().catch(() => null);

    if (
      !body ||
      typeof body.username !== "string" ||
      typeof body.password !== "string" ||
      !body.username.trim() ||
      !body.password.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Introduce el usuario y la contraseña.",
        },
        { status: 400 }
      );
    }

    const username = body.username.trim();
    const password = body.password;

    // CONECTAR A MYSQL

    connection = await mysql.createConnection({
      host: process.env.DB_SERVER,
      user: process.env.DB_USER_LOGIN,
      password: process.env.DB_PASSWORD_LOGIN,
      database: process.env.DB_DATABASE_LOGIN,
      port: Number(process.env.DB_PORT) || 3306,
    });

    // CONSULTAR ADMINISTRADOR

    const [rows] = await connection.execute<Administrador[]>(
      `SELECT username
       FROM admins
       WHERE username = ? AND password = ?
       LIMIT 1`,
      [username, password]
    );

    // VALIDAR CREDENCIALES

    if (rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Usuario o contraseña incorrectos.",
        },
        { status: 401 }
      );
    }

    // GENERAR TOKEN DE SESIÓN FIRMADO

    const token = await crearSesion(rows[0].username);

    // CREAR RESPUESTA

    const response = NextResponse.json({
      success: true,
      message: "Autenticado correctamente.",
    });

    // ESTABLECER COOKIE SEGURA

    response.cookies.set({
      name: SESSION_COOKIE,
      value: token,
      ...obtenerConfiguracionCookie(),
    });

    return response;

  } catch (error) {

    console.error("Error al iniciar sesión:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Error interno al iniciar sesión.",
      },
      { status: 500 }
    );

  } finally {

    // CERRAR CONEXIÓN AUNQUE OCURRA UN ERROR

    if (connection) {
      try {
        await connection.end();
      } catch (error) {
        console.error("Error al cerrar conexión:", error);
      }
    }

  }
}
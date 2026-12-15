import { NextResponse } from "next/server";
import mysql, { type Connection, type ResultSetHeader } from "mysql2/promise";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let connection: Connection | undefined;

  try {
    const body = await request.json();
    const { firstName, lastName, phone, email, type, appointmentDate, message } = body;
    const values = [firstName, lastName, phone, email, type, appointmentDate, message];

    if (values.some(value => typeof value !== "string" || !value.trim())) {
      return NextResponse.json({ success: false, message: "Faltan campos obligatorios." }, { status: 400 });
    }

    const { DB_SERVER, DB_USER_CONTACTANOS, DB_PASSWORD_CONTACTANOS, DB_DATABASE_CONTACTANOS, DB_PORT } = process.env;
    if (!DB_SERVER || !DB_USER_CONTACTANOS || DB_PASSWORD_CONTACTANOS === undefined || !DB_DATABASE_CONTACTANOS) {
      throw new Error("Faltan variables de conexión a MySQL.");
    }

    connection = await mysql.createConnection({
      host: DB_SERVER,
      user: DB_USER_CONTACTANOS,
      password: DB_PASSWORD_CONTACTANOS,
      database: DB_DATABASE_CONTACTANOS,
      port: Number(DB_PORT) || 3306,
    });

    const [result] = await connection.execute<ResultSetHeader>(`
      INSERT INTO contactos_formulario
        (nombre, apellido, telefono, correo, tipo_consulta, fecha_consulta, mensaje, usuario_asignado_id, fecha_registro)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, NOW())
    `, values);

    if (result.affectedRows !== 1) throw new Error("No se insertó el registro.");
    await connection.commit();
    console.log("Registro guardado. ID:", result.insertId);

    return NextResponse.json({ success: true, message: "Cita guardada correctamente.", id: result.insertId }, { status: 201 });
  } catch (error) {
    console.error("ERROR AL GUARDAR EN MYSQL:", error);
    return NextResponse.json({ success: false, message: "Error al guardar en la base de datos." }, { status: 500 });
  } finally {
    if (connection) await connection.end().catch(console.error);
  }
}
import { NextResponse } from "next/server";
import db from "@/app/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const campos = [
      "firstName",
      "lastName",
      "phone",
      "email",
      "type",
      "appointmentDate",
      "message",
    ] as const;

    // VALIDAR CAMPOS OBLIGATORIOS
    if (
      !body ||
      campos.some(
        (campo) =>
          typeof body[campo] !== "string" ||
          !body[campo].trim()
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Todos los campos son obligatorios.",
        },
        { status: 400 }
      );
    }

    // OBTENER DATOS DEL FORMULARIO
    const firstName = body.firstName.trim();
    const lastName = body.lastName.trim();
    const phone = body.phone.trim();
    const email = body.email.trim();
    const type = body.type.trim();
    const appointmentDate = body.appointmentDate.trim();
    const message = body.message.trim();

    // GENERAR NOMBRE COMPLETO
    const fullName = `${firstName} ${lastName}`;

    // VALIDAR TELÉFONO
    if (phone.replace(/\D/g, "").length !== 10) {
      return NextResponse.json(
        {
          success: false,
          message: "El teléfono no es válido.",
        },
        { status: 400 }
      );
    }

    // VALIDAR CORREO
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        {
          success: false,
          message: "El correo no es válido.",
        },
        { status: 400 }
      );
    }

    // VALIDAR TIPO DE CONSULTA
    const tiposPermitidos = [
      "compra",
      "alquiler",
      "venta",
      "evaluacion",
      "hipoteca",
      "otro",
    ];

    if (!tiposPermitidos.includes(type)) {
      return NextResponse.json(
        {
          success: false,
          message: "El tipo de consulta no es válido.",
        },
        { status: 400 }
      );
    }

    // VALIDAR FECHA
    const today = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Santo_Domingo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const fecha = new Date(`${appointmentDate}T00:00:00Z`);

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(appointmentDate) ||
      Number.isNaN(fecha.getTime()) ||
      fecha.toISOString().slice(0, 10) !== appointmentDate ||
      appointmentDate < today
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Selecciona una fecha válida.",
        },
        { status: 400 }
      );
    }

    // VALIDAR LONGITUD SEGÚN LA BASE DE DATOS
    if (
      firstName.length > 255 ||
      lastName.length > 255 ||
      fullName.length > 255 ||
      phone.length > 255 ||
      email.length > 255 ||
      message.length > 255
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Uno de los campos supera los 255 caracteres.",
        },
        { status: 400 }
      );
    }

    // GUARDAR EN LA BASE DE DATOS
    const sql = `
      INSERT INTO APPOINTMENT_SCH.APP_APPOINTMENT_DETAIL_DIM (
        USER_ID,
        COMPANY_ID,
        FIRST_NAME,
        LAST_NAME,
        FULL_NAME,
        PHONE,
        EMAIL,
        CONSULTING_DATE,
        CONSULTING_TYPE,
        COMMENT,
        STATUS,
        CREATE_BY,
        CREATED_DATE,
        LAST_UPDATE_DATE
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;

    await db.execute(sql, [
      2, // USER_ID DE EDDY LOPEZ
      5, // COMPANY_ID DE EDDY LOPEZ
      firstName,
      lastName,
      fullName,
      phone,
      email,
      `${appointmentDate} 00:00:00`,
      type,
      message,
      "ACTIVE",
      "SYSTEM",
    ]);

    console.log("Consulta guardada correctamente.");

    // RESPUESTA EXITOSA
    return NextResponse.json(
      {
        success: true,
        message: "Consulta guardada correctamente.",
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("Error al guardar la consulta:", error);

    return NextResponse.json(
      {
        success: false,
        message: "No se pudo guardar la consulta.",
      },
      { status: 500 }
    );
  }
}
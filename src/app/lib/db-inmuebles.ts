import mysql from "mysql2/promise";

const dbInmuebles = mysql.createPool({
  host: process.env.DB_SERVER,
  user: process.env.DB_USER_LOGIN,
  password: process.env.DB_PASSWORD_LOGIN,
  database: process.env.DB_DATABASE_INMUEBLES,
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export default dbInmuebles;
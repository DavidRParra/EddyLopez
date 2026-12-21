export interface Propiedad {
  id: number;
  codigo: string;
  slug: string;
  nombre: string;
  tipo_propiedad: string;
  ciudad_sector: string;
  direccion: string;
  descripcion: string | null;

  habitaciones: number | null;
  banos: number | null;
  parqueos: number | null;
  niveles: number | null;

  tamano: number | null;
  unidad_tamano: string;

  moneda: "USD" | "DOP";
  precio: number;
  tipo: "venta" | "alquiler";

  estado: "disponible" | "vendido" | "alquilado";
  destacada: boolean;
}

export interface ImagenPropiedad {
  id: number;
  propiedad_id: number;
  url: string;
  es_portada: boolean;
  orden: number;
}
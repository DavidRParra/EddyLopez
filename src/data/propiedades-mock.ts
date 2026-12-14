export interface PropiedadMock {
  id: number;
  codigo: string;
  slug: string;
  nombre: string;
  tipo_propiedad: string;
  ciudad_sector: string;
  direccion: string;
  tipo: "venta" | "alquiler";
  moneda: "USD" | "DOP";
  precio: number;
  frecuencia?: string;
  habitaciones: number | null;
  banos: number | null;
  parqueos: number | null;
  niveles: number | null;
  tamano: number | null;
  unidad_tamano: string;
  imagen: string;
  destacada: boolean;
  descripcion: string;
}

export const PROPIEDADES_MOCK: PropiedadMock[] = [
  {
    id: 1,
    codigo: "EL-001",
    slug: "apartamento-vista-mar-playa-dorada",
    nombre: "Apartamento Brisas del Atlántico",
    tipo_propiedad: "Apartamento",
    ciudad_sector: "Playa Dorada",
    direccion: "Av. Principal Playa Dorada, Puerto Plata",
    tipo: "venta",
    moneda: "USD",
    precio: 290000,
    habitaciones: 3,
    banos: 2.5,
    parqueos: 2,
    niveles: 1,
    tamano: 165,
    unidad_tamano: "m²",
    imagen:
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1400&q=80",
    destacada: true,
    descripcion:
      "Amplio apartamento con terraza, excelente ventilación natural y acceso cercano a zonas recreativas.",
  },
  {
    id: 2,
    codigo: "EL-002",
    slug: "solar-montana-jarabacoa-822",
    nombre: "Solar Mirador de la Montaña",
    tipo_propiedad: "Solar",
    ciudad_sector: "Jarabacoa",
    direccion: "Carretera hacia Paso Bajito, Jarabacoa",
    tipo: "venta",
    moneda: "USD",
    precio: 57600,
    habitaciones: null,
    banos: null,
    parqueos: null,
    niveles: null,
    tamano: 822.87,
    unidad_tamano: "m²",
    imagen:
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1400&q=80",
    destacada: true,
    descripcion:
      "Solar en entorno boscoso con clima fresco, ideal para villa campestre o proyecto de descanso.",
  },
  {
    id: 3,
    codigo: "EL-003",
    slug: "apartamento-ejecutivo-la-vega",
    nombre: "Apartamento Residencial Las Palmas",
    tipo_propiedad: "Apartamento",
    ciudad_sector: "La Vega",
    direccion: "Sector Don Fausto, La Vega",
    tipo: "venta",
    moneda: "USD",
    precio: 125000,
    habitaciones: 3,
    banos: 2,
    parqueos: 2,
    niveles: 1,
    tamano: 128,
    unidad_tamano: "m²",
    imagen:
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=80",
    destacada: false,
    descripcion:
      "Sala-comedor integrada, cocina moderna, balcón frontal y terminación en porcelanato y madera preciosa.",
  },
  {
    id: 4,
    codigo: "EL-004",
    slug: "estudio-amueblado-pueblo-bavaro",
    nombre: "Estudio Caribe Sol",
    tipo_propiedad: "Apartamento",
    ciudad_sector: "Pueblo Bávaro",
    direccion: "Bávaro, Higüey, La Altagracia",
    tipo: "alquiler",
    moneda: "USD",
    precio: 500,
    frecuencia: "/Mes",
    habitaciones: 1,
    banos: 1,
    parqueos: 1,
    niveles: 1,
    tamano: 52,
    unidad_tamano: "m²",
    imagen:
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1400&q=80",
    destacada: false,
    descripcion:
      "Espacio funcional y cómodo cerca de comercios, transporte y vías principales de Bávaro.",
  },
  {
    id: 5,
    codigo: "EL-005",
    slug: "villa-moderna-cap-cana",
    nombre: "Villa Coral Real",
    tipo_propiedad: "Villa",
    ciudad_sector: "Cap Cana",
    direccion: "Ciudad Destino Cap Cana, Punta Cana",
    tipo: "venta",
    moneda: "USD",
    precio: 1450000,
    habitaciones: 5,
    banos: 5.5,
    parqueos: 4,
    niveles: 2,
    tamano: 640,
    unidad_tamano: "m²",
    imagen:
      "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1400&q=80",
    destacada: true,
    descripcion:
      "Villa de dos niveles con amplias áreas sociales, piscina privada, jardín y acabados de primera.",
  },
  {
    id: 6,
    codigo: "EL-006",
    slug: "casa-familiar-la-vega-rd",
    nombre: "Casa Jardines del Cibao",
    tipo_propiedad: "Casa",
    ciudad_sector: "La Vega",
    direccion: "Autopista Duarte Km 122, La Vega",
    tipo: "venta",
    moneda: "DOP",
    precio: 11800000,
    habitaciones: 3,
    banos: 2.5,
    parqueos: 2,
    niveles: 2,
    tamano: 210,
    unidad_tamano: "m²",
    imagen:
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1400&q=80",
    destacada: false,
    descripcion:
      "Casa de dos niveles con patio posterior, marquesina doble y distribución pensada para familia.",
  },
];

export function formatearPrecio(prop: PropiedadMock) {
  const prefijo = prop.moneda === "USD" ? "US$" : "RD$";
  const monto = prop.precio.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });
  return `${prefijo} ${monto}${prop.frecuencia ?? ""}`;
}
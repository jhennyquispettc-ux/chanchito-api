export interface Participante {
  idParticipante: number;
  idPareja: number;
  usuario: string;
  clave: string;
  nombre: string;
  color: string;
  accesorios: string;
  personaje: string;
}

export interface Categoria {
  idCategoria: number;
  idPareja: number;
  nombreCategoria: string;
  esIngreso: number;
  icono: string;
  palabrasClave: string;
}

export interface Movimiento {
  idMovimiento: number;
  idParticipante: number;
  idCategoria: number;
  esIngreso: number;
  monto: number;
  descripcion: string;
  fecha: number;
  idObjetivo: number | null;
  idGastoFijo: number | null;
}

export interface Objetivo {
  idObjetivo: number;
  idPareja: number;
  descripcion: string;
  montoObjetivo: number;
  aporteMensual: number;
  icono: string;
  completado: number;
  fechaInicio: number;
  fechaCompletado: number | null;
}

export interface GastoFijo {
  idGastoFijo: number;
  idPareja: number;
  descripcion: string;
  monto: number;
  idCategoria: number;
  diaPago: number;
  pagado: boolean;
}

export interface Interpretacion {
  monto: number | null;
  idCategoria: number | null;
  resaltados: Record<string, string>;
  origen: string;
}

export interface Contexto {
  monto?: number | null;
  categoria?: string | null;
}

export interface GastoEntendido {
  monto?: number;
  categoria?: string;
  palabra?: string;
  origen: string;
}

export interface Sugerencia {
  z: number;
  etiqueta: string;
  explicacion: string;
}

declare global {
  namespace Express {
    interface Request {
      idParticipante: number;
      idPareja: number;
    }
  }
}

import { Pool, types } from 'pg';
import type { PoolClient } from 'pg';

types.setTypeParser(20, Number);
types.setTypeParser(1700, Number);

const url = process.env.DATABASE_URL ?? '';

export const pool = new Pool({
  connectionString: url,
  ssl: url.includes('localhost') ? false : { rejectUnauthorized: false },
});

export type Ejecutor = Pool | PoolClient;

export async function consultar<T = any>(sql: string, valores: unknown[] = [], ejecutor: Ejecutor = pool) {
  return (await ejecutor.query(sql, valores)).rows as T[];
}

export async function crearTablas() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pareja (
      "idPareja" SERIAL PRIMARY KEY,
      "codigo" TEXT,
      "codigoVence" BIGINT
    );

    CREATE TABLE IF NOT EXISTS participante (
      "idParticipante" SERIAL PRIMARY KEY,
      "idPareja" INTEGER NOT NULL REFERENCES pareja ("idPareja"),
      "usuario" TEXT NOT NULL UNIQUE,
      "clave" TEXT NOT NULL,
      "nombre" TEXT NOT NULL,
      "color" TEXT NOT NULL,
      "accesorios" TEXT NOT NULL DEFAULT ''
    );

    ALTER TABLE participante ADD COLUMN IF NOT EXISTS "personaje" TEXT NOT NULL DEFAULT 'rosa';

    CREATE TABLE IF NOT EXISTS categoria (
      "idCategoria" SERIAL PRIMARY KEY,
      "idPareja" INTEGER NOT NULL REFERENCES pareja ("idPareja") ON DELETE CASCADE,
      "nombreCategoria" TEXT NOT NULL,
      "esIngreso" INTEGER NOT NULL,
      "icono" TEXT NOT NULL DEFAULT 'otro',
      "palabrasClave" TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS objetivo (
      "idObjetivo" SERIAL PRIMARY KEY,
      "idPareja" INTEGER NOT NULL REFERENCES pareja ("idPareja") ON DELETE CASCADE,
      "descripcion" TEXT NOT NULL,
      "montoObjetivo" DOUBLE PRECISION NOT NULL,
      "aporteMensual" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "icono" TEXT NOT NULL,
      "completado" INTEGER NOT NULL DEFAULT 0,
      "fechaInicio" BIGINT NOT NULL,
      "fechaCompletado" BIGINT
    );

    CREATE TABLE IF NOT EXISTS presupuesto (
      "idPresupuesto" SERIAL PRIMARY KEY,
      "idPareja" INTEGER NOT NULL REFERENCES pareja ("idPareja") ON DELETE CASCADE,
      "monto" DOUBLE PRECISION NOT NULL,
      "desdeMes" INTEGER NOT NULL,
      "desdeAnio" INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gasto_fijo (
      "idGastoFijo" SERIAL PRIMARY KEY,
      "idPareja" INTEGER NOT NULL REFERENCES pareja ("idPareja") ON DELETE CASCADE,
      "descripcion" TEXT NOT NULL,
      "monto" DOUBLE PRECISION NOT NULL,
      "idCategoria" INTEGER NOT NULL REFERENCES categoria ("idCategoria") ON UPDATE CASCADE,
      "diaPago" INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aporte_meta (
      "idAporteMeta" SERIAL PRIMARY KEY,
      "idObjetivo" INTEGER NOT NULL REFERENCES objetivo ("idObjetivo") ON DELETE CASCADE ON UPDATE CASCADE,
      "mes" INTEGER NOT NULL,
      "anio" INTEGER NOT NULL,
      "montoPlanificado" DOUBLE PRECISION NOT NULL
    );

    CREATE TABLE IF NOT EXISTS movimiento (
      "idMovimiento" SERIAL PRIMARY KEY,
      "idParticipante" INTEGER NOT NULL REFERENCES participante ("idParticipante") ON UPDATE CASCADE,
      "idCategoria" INTEGER NOT NULL REFERENCES categoria ("idCategoria") ON UPDATE CASCADE,
      "esIngreso" INTEGER NOT NULL,
      "monto" DOUBLE PRECISION NOT NULL,
      "descripcion" TEXT NOT NULL,
      "fecha" BIGINT NOT NULL,
      "idObjetivo" INTEGER REFERENCES objetivo ("idObjetivo") ON UPDATE CASCADE,
      "idGastoFijo" INTEGER REFERENCES gasto_fijo ("idGastoFijo") ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);
}

const categoriasIniciales = [
  ['Sueldo', 1, 'sueldo', 'sueldo,salario,quincena,pago,me pagaron'],
  ['Extra', 1, 'extra', 'extra,bono,venta,vendi,trabajito,propina'],
  ['Regalo', 1, 'regalo', 'regalo,me regalaron,cumpleanos'],
  ['Comida', 0, 'comida', 'comida,almuerzo,cena,desayuno,pollo,pollito,refresco,salteña,salteñas,pan,mercado,supermercado,cafe,helado,snack,hamburguesa,pizza'],
  ['Transporte', 0, 'transporte', 'micro,minibus,trufi,taxi,pasaje,pasajes,gasolina,teleferico,uber,bus'],
  ['Vivienda', 0, 'casa', 'alquiler,anticretico,expensas,limpieza,arreglo'],
  ['Servicios', 0, 'servicios', 'luz,agua,internet,gas,celular,telefono,credito,megas'],
  ['Educación', 0, 'estudio', 'colegiatura,universidad,pension,libro,libros,fotocopia,fotocopias,curso,material'],
  ['Ocio', 0, 'ocio', 'cine,salida,fiesta,juego,netflix,spotify,paseo,karaoke'],
  ['Salud', 0, 'salud', 'farmacia,medico,doctor,remedio,pastilla,pastillas,dentista,consulta'],
];

export async function insertarCategoriasIniciales(idPareja: number) {
  for (const categoria of categoriasIniciales) {
    await consultar(
      'INSERT INTO categoria ("idPareja", "nombreCategoria", "esIngreso", "icono", "palabrasClave") VALUES ($1, $2, $3, $4, $5)',
      [idPareja, ...categoria],
    );
  }
}

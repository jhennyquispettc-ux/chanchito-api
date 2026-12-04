import express from 'express';
import { pool, consultar } from '../db.ts';
import type { Ejecutor } from '../db.ts';
import { validarMovimiento, calcularAhorro } from './movimientos.ts';
import type { Objetivo } from '../tipos.ts';

const router = express.Router();

async function obtenerObjetivoActivo(idPareja: number, ejecutor: Ejecutor = pool) {
  const [activo] = await consultar<Objetivo>(
    'SELECT * FROM objetivo WHERE "idPareja" = $1 AND "completado" = 0 LIMIT 1',
    [idPareja],
    ejecutor,
  );
  return activo ?? null;
}

function validarObjetivo({ descripcion, montoObjetivo, icono }: Objetivo) {
  if (!descripcion?.trim()) throw new Error('La descripción no puede estar vacía.');
  if (!(montoObjetivo > 0)) throw new Error('El monto del objetivo debe ser mayor a 0.');
  if (!icono?.trim()) throw new Error('Debe elegir un icono.');
}

router.get('/activo', async (req, res) => {
  res.json(await obtenerObjetivoActivo(req.idPareja));
});

router.get('/completados', async (req, res) => {
  res.json(await consultar(`
    SELECT o."idObjetivo", o."descripcion", o."montoObjetivo", o."aporteMensual", o."icono", o."completado",
      o."fechaInicio", o."fechaCompletado", m."monto" AS "montoGastado"
    FROM objetivo o
    LEFT JOIN movimiento m ON m."idObjetivo" = o."idObjetivo"
    WHERE o."idPareja" = $1 AND o."completado" = 1
    ORDER BY o."fechaCompletado" DESC
  `, [req.idPareja]));
});

router.post('/', async (req, res) => {
  validarObjetivo(req.body);
  if (await obtenerObjetivoActivo(req.idPareja)) {
    throw new Error('Ya hay un objetivo activo. Complételo antes de crear otro.');
  }
  const { descripcion, montoObjetivo, aporteMensual, icono, fechaInicio } = req.body;
  const [{ id }] = await consultar(
    `INSERT INTO objetivo ("idPareja", "descripcion", "montoObjetivo", "aporteMensual", "icono", "completado", "fechaInicio")
      VALUES ($1, $2, $3, $4, $5, 0, $6) RETURNING "idObjetivo" AS id`,
    [req.idPareja, descripcion.trim(), montoObjetivo, aporteMensual ?? 0, icono, fechaInicio],
  );
  res.json({ id });
});

router.put('/:id', async (req, res) => {
  validarObjetivo(req.body);
  const { descripcion, montoObjetivo, aporteMensual, icono } = req.body;
  const { rowCount } = await pool.query(
    `UPDATE objetivo SET "descripcion" = $1, "montoObjetivo" = $2, "aporteMensual" = $3, "icono" = $4
      WHERE "idObjetivo" = $5 AND "idPareja" = $6 AND "completado" = 0`,
    [descripcion.trim(), montoObjetivo, aporteMensual ?? 0, icono, req.params.id, req.idPareja],
  );
  if (rowCount === 0) throw new Error('Solo se puede editar el objetivo activo.');
  res.json({});
});

router.delete('/:id', async (req, res) => {
  const { rowCount } = await pool.query(
    'DELETE FROM objetivo WHERE "idObjetivo" = $1 AND "idPareja" = $2 AND "completado" = 0',
    [req.params.id, req.idPareja],
  );
  if (rowCount === 0) throw new Error('Solo se puede eliminar el objetivo activo.');
  res.json({});
});

router.post('/completar', async (req, res) => {
  const gasto = req.body.movimiento ?? {};
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const activo = await obtenerObjetivoActivo(req.idPareja, cliente);
    if (!activo) throw new Error('No hay un objetivo activo para completar.');
    const ahorro = await calcularAhorro(req.idPareja, cliente);
    if (ahorro < activo.montoObjetivo) {
      throw new Error(`Aún no se alcanza el objetivo. Ahorro: ${ahorro} de ${activo.montoObjetivo}.`);
    }
    if (gasto.esIngreso) throw new Error('El cierre del objetivo debe registrarse como gasto.');
    await validarMovimiento(req.idPareja, gasto, cliente);
    await cliente.query(
      `INSERT INTO movimiento ("idParticipante", "idCategoria", "esIngreso", "monto", "descripcion", "fecha", "idObjetivo")
        VALUES ($1, $2, 0, $3, $4, $5, $6)`,
      [req.idParticipante, gasto.idCategoria, gasto.monto, gasto.descripcion?.trim() ?? '', gasto.fecha, activo.idObjetivo],
    );
    await cliente.query(
      'UPDATE objetivo SET "completado" = 1, "fechaCompletado" = $1 WHERE "idObjetivo" = $2',
      [Date.now(), activo.idObjetivo],
    );
    await cliente.query('COMMIT');
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
  res.json({});
});

export default router;

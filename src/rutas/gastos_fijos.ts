import express from 'express';
import { pool, consultar } from '../db.ts';
import type { GastoFijo } from '../tipos.ts';

const router = express.Router();

export async function listarGastosFijos(idPareja: number, desde: number, hasta: number) {
  return consultar<GastoFijo>(`
    SELECT g.*, c."nombreCategoria",
      EXISTS (SELECT 1 FROM movimiento m WHERE m."idGastoFijo" = g."idGastoFijo" AND m."fecha" >= $2 AND m."fecha" < $3) AS pagado
    FROM gasto_fijo g
    INNER JOIN categoria c ON c."idCategoria" = g."idCategoria"
    WHERE g."idPareja" = $1
    ORDER BY g."diaPago" ASC
  `, [idPareja, desde, hasta]);
}

async function validarGastoFijo(idPareja: number, { descripcion, monto, idCategoria, diaPago }: GastoFijo) {
  if (!descripcion?.trim()) throw new Error('La descripción no puede estar vacía.');
  if (!(monto > 0)) throw new Error('El monto debe ser mayor a 0.');
  if (!(diaPago >= 1 && diaPago <= 31)) throw new Error('El día de pago debe estar entre 1 y 31.');
  const [categoria] = await consultar(
    'SELECT 1 FROM categoria WHERE "idCategoria" = $1 AND "idPareja" = $2 AND "esIngreso" = 0',
    [idCategoria ?? null, idPareja],
  );
  if (!categoria) throw new Error('Debe elegir una categoría de gasto.');
}

router.get('/', async (req, res) => {
  res.json(await listarGastosFijos(req.idPareja, Number(req.query.desde), Number(req.query.hasta)));
});

router.post('/', async (req, res) => {
  await validarGastoFijo(req.idPareja, req.body);
  const { descripcion, monto, idCategoria, diaPago } = req.body;
  const [{ id }] = await consultar(
    `INSERT INTO gasto_fijo ("idPareja", "descripcion", "monto", "idCategoria", "diaPago")
      VALUES ($1, $2, $3, $4, $5) RETURNING "idGastoFijo" AS id`,
    [req.idPareja, descripcion.trim(), monto, idCategoria, diaPago],
  );
  res.json({ id });
});

router.delete('/:id', async (req, res) => {
  await pool.query('DELETE FROM gasto_fijo WHERE "idGastoFijo" = $1 AND "idPareja" = $2', [req.params.id, req.idPareja]);
  res.json({ ok: true });
});

export default router;

import express from 'express';
import { pool, consultar } from '../db.ts';
import type { Ejecutor } from '../db.ts';
import type { Categoria, Movimiento } from '../tipos.ts';

const router = express.Router();

export async function validarMovimiento(idPareja: number, { idCategoria, esIngreso, monto }: Movimiento, ejecutor: Ejecutor = pool) {
  if (!(monto > 0)) throw new Error('El monto debe ser mayor a 0.');
  const [categoria] = await consultar<Categoria>(
    'SELECT "esIngreso" FROM categoria WHERE "idCategoria" = $1 AND "idPareja" = $2',
    [idCategoria ?? null, idPareja],
    ejecutor,
  );
  if (!categoria) throw new Error('La categoría seleccionada no existe.');
  if (categoria.esIngreso !== (esIngreso ? 1 : 0)) {
    throw new Error(esIngreso ? 'Debe elegir una categoría de ingreso.' : 'Debe elegir una categoría de gasto.');
  }
}

async function buscarMovimientoPropio(idMovimiento: string, idParticipante: number) {
  const [movimiento] = await consultar<Movimiento>(
    'SELECT "idObjetivo" FROM movimiento WHERE "idMovimiento" = $1 AND "idParticipante" = $2',
    [idMovimiento, idParticipante],
  );
  if (!movimiento) throw new Error('Solo puedes modificar tus propios movimientos.');
  return movimiento;
}

export async function calcularAhorro(idPareja: number, ejecutor: Ejecutor = pool) {
  const [{ saldo }] = await consultar<{ saldo: number }>(
    `SELECT COALESCE(SUM(CASE WHEN m."esIngreso" = 1 THEN m."monto" ELSE -m."monto" END), 0) AS saldo
      FROM movimiento m INNER JOIN participante p ON p."idParticipante" = m."idParticipante" WHERE p."idPareja" = $1`,
    [idPareja],
    ejecutor,
  );
  return Math.max(saldo, 0);
}

router.get('/', async (req, res) => {
  res.json(await consultar(`
    SELECT m."idMovimiento", m."idParticipante", m."idCategoria", m."esIngreso", m."monto", m."descripcion", m."fecha",
      m."idObjetivo", m."idGastoFijo", p."nombre", p."color", c."nombreCategoria", c."icono",
      o."descripcion" AS "descripcionObjetivo"
    FROM movimiento m
    INNER JOIN participante p ON m."idParticipante" = p."idParticipante"
    INNER JOIN categoria c ON m."idCategoria" = c."idCategoria"
    LEFT JOIN objetivo o ON m."idObjetivo" = o."idObjetivo"
    WHERE p."idPareja" = $1 AND m."esIngreso" = $2
    ORDER BY m."fecha" DESC, m."idMovimiento" DESC
  `, [req.idPareja, Number(req.query.esIngreso)]));
});

router.get('/ahorro', async (req, res) => {
  res.json({ ahorro: await calcularAhorro(req.idPareja) });
});

router.post('/', async (req, res) => {
  await validarMovimiento(req.idPareja, req.body);
  const { idCategoria, esIngreso, monto, descripcion, fecha, idGastoFijo } = req.body;
  const [{ id }] = await consultar(
    `INSERT INTO movimiento ("idParticipante", "idCategoria", "esIngreso", "monto", "descripcion", "fecha", "idGastoFijo")
      VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING "idMovimiento" AS id`,
    [req.idParticipante, idCategoria, esIngreso ? 1 : 0, monto, descripcion?.trim() ?? '', fecha, idGastoFijo ?? null],
  );
  res.json({ id });
});

router.put('/:id', async (req, res) => {
  await buscarMovimientoPropio(req.params.id, req.idParticipante);
  await validarMovimiento(req.idPareja, req.body);
  const { idCategoria, monto, descripcion, fecha, idGastoFijo } = req.body;
  await consultar(
    `UPDATE movimiento SET "idCategoria" = $1, "monto" = $2, "descripcion" = $3, "fecha" = $4, "idGastoFijo" = $5
      WHERE "idMovimiento" = $6 AND "idParticipante" = $7`,
    [idCategoria, monto, descripcion?.trim() ?? '', fecha, idGastoFijo ?? null, req.params.id, req.idParticipante],
  );
  res.json({});
});

router.delete('/:id', async (req, res) => {
  const movimiento = await buscarMovimientoPropio(req.params.id, req.idParticipante);
  if (movimiento.idObjetivo) throw new Error('No se puede eliminar el gasto con el que se cumplió un objetivo.');
  await consultar('DELETE FROM movimiento WHERE "idMovimiento" = $1 AND "idParticipante" = $2', [req.params.id, req.idParticipante]);
  res.json({});
});

export default router;

import express from 'express';
import { consultar } from '../db.ts';
import type { Categoria } from '../tipos.ts';

const router = express.Router();

async function validarCategoria(idPareja: number, { nombreCategoria, esIngreso }: Categoria, idExcluido = -1) {
  if (!nombreCategoria?.trim()) throw new Error('El nombre de la categoría no puede estar vacío.');
  const repetidas = await consultar(
    `SELECT 1 FROM categoria WHERE "idPareja" = $1 AND LOWER("nombreCategoria") = LOWER($2)
      AND "esIngreso" = $3 AND "idCategoria" != $4`,
    [idPareja, nombreCategoria.trim(), esIngreso ? 1 : 0, idExcluido],
  );
  if (repetidas.length > 0) throw new Error('Ya existe una categoría con ese nombre.');
}

router.get('/', async (req, res) => {
  const { esIngreso } = req.query;
  if (esIngreso) {
    return res.json(await consultar<Categoria>(
      'SELECT * FROM categoria WHERE "idPareja" = $1 AND "esIngreso" = $2 ORDER BY "nombreCategoria" ASC',
      [req.idPareja, Number(esIngreso)],
    ));
  }
  res.json(await consultar<Categoria>(
    'SELECT * FROM categoria WHERE "idPareja" = $1 ORDER BY "esIngreso" DESC, "nombreCategoria" ASC',
    [req.idPareja],
  ));
});

router.post('/', async (req, res) => {
  await validarCategoria(req.idPareja, req.body);
  const { nombreCategoria, esIngreso, icono, palabrasClave } = req.body;
  const [{ id }] = await consultar<{ id: number }>(
    `INSERT INTO categoria ("idPareja", "nombreCategoria", "esIngreso", "icono", "palabrasClave")
      VALUES ($1, $2, $3, $4, $5) RETURNING "idCategoria" AS id`,
    [req.idPareja, nombreCategoria.trim(), esIngreso ? 1 : 0, icono ?? 'otro', palabrasClave ?? ''],
  );
  res.json({ id });
});

router.put('/:id', async (req, res) => {
  await validarCategoria(req.idPareja, req.body, Number(req.params.id));
  const { nombreCategoria, icono, palabrasClave } = req.body;
  await consultar(
    `UPDATE categoria SET "nombreCategoria" = $1, "icono" = $2, "palabrasClave" = $3
      WHERE "idCategoria" = $4 AND "idPareja" = $5`,
    [nombreCategoria.trim(), icono ?? 'otro', palabrasClave ?? '', req.params.id, req.idPareja],
  );
  res.json({});
});

router.delete('/:id', async (req, res) => {
  const [categoria] = await consultar<Categoria>(
    'SELECT "nombreCategoria" FROM categoria WHERE "idCategoria" = $1 AND "idPareja" = $2',
    [req.params.id, req.idPareja],
  );
  try {
    await consultar('DELETE FROM categoria WHERE "idCategoria" = $1 AND "idPareja" = $2', [req.params.id, req.idPareja]);
  } catch (error) {
    if ((error as { code?: string }).code !== '23503') throw error;
    throw new Error(`No se puede eliminar: la categoría ${categoria.nombreCategoria} tiene movimientos.`);
  }
  res.json({});
});

export default router;

import express from 'express';
import { randomInt } from 'node:crypto';
import type { PoolClient } from 'pg';
import { pool, consultar } from '../db.ts';
import type { Ejecutor } from '../db.ts';

const router = express.Router();

async function contarIntegrantes(idPareja: number, ejecutor: Ejecutor = pool) {
  const [{ total }] = await consultar<{ total: number }>('SELECT COUNT(*) AS total FROM participante WHERE "idPareja" = $1', [idPareja], ejecutor);
  return total;
}

async function remapearMovimientos(cliente: PoolClient, idParticipante: number, idPareja: number) {
  await cliente.query(
    `UPDATE movimiento m SET "idCategoria" = d."idCategoria" FROM categoria c, categoria d
      WHERE m."idParticipante" = $1 AND m."idCategoria" = c."idCategoria" AND d."idPareja" = $2
      AND LOWER(d."nombreCategoria") = LOWER(c."nombreCategoria") AND d."esIngreso" = c."esIngreso"`,
    [idParticipante, idPareja],
  );
}

async function ejecutarTransaccion(acciones: (cliente: PoolClient) => Promise<void>) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    await acciones(cliente);
    await cliente.query('COMMIT');
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}

router.post('/codigo', async (req, res) => {
  if (await contarIntegrantes(req.idPareja) >= 2) throw new Error('Ya están vinculados.');
  const codigo = String(randomInt(0, 1000000)).padStart(6, '0');
  const vence = Date.now() + 15 * 60 * 1000;
  await consultar('UPDATE pareja SET "codigo" = $1, "codigoVence" = $2 WHERE "idPareja" = $3', [codigo, vence, req.idPareja]);
  res.json({ codigo, vence });
});

router.post('/vincular', async (req, res) => {
  await ejecutarTransaccion(async (cliente) => {
    if (await contarIntegrantes(req.idPareja, cliente) >= 2) throw new Error('Ya están vinculados.');
    const [destino] = await consultar<{ idPareja: number }>(
      `SELECT "idPareja" FROM pareja WHERE "codigo" = $1 AND "codigoVence" > $2 AND "idPareja" != $3
        AND (SELECT COUNT(*) FROM participante p WHERE p."idPareja" = pareja."idPareja") = 1 FOR UPDATE`,
      [String(req.body.codigo ?? ''), Date.now(), req.idPareja],
      cliente,
    );
    if (!destino) throw new Error('Código inválido o vencido.');
    const [{ activos }] = await consultar<{ activos: number }>(
      'SELECT COUNT(*) AS activos FROM objetivo WHERE "idPareja" IN ($1, $2) AND "completado" = 0',
      [req.idPareja, destino.idPareja],
      cliente,
    );
    if (activos >= 2) {
      throw new Error('Los dos tienen un objetivo activo. Completen o eliminen uno antes de vincularse.');
    }
    await remapearMovimientos(cliente, req.idParticipante, destino.idPareja);
    await cliente.query(
      `UPDATE categoria c SET "idPareja" = $2 WHERE c."idPareja" = $1 AND NOT EXISTS (
        SELECT 1 FROM categoria d WHERE d."idPareja" = $2
          AND LOWER(d."nombreCategoria") = LOWER(c."nombreCategoria") AND d."esIngreso" = c."esIngreso")`,
      [req.idPareja, destino.idPareja],
    );
    await cliente.query('UPDATE objetivo SET "idPareja" = $2 WHERE "idPareja" = $1', [req.idPareja, destino.idPareja]);
    await cliente.query(
      `UPDATE participante SET "idPareja" = $2, "personaje" = CASE WHEN (
        SELECT "personaje" FROM participante WHERE "idPareja" = $2) = 'rosa' THEN 'salmon' ELSE 'rosa' END
      WHERE "idParticipante" = $1`,
      [req.idParticipante, destino.idPareja],
    );
    await cliente.query('UPDATE pareja SET "codigo" = NULL, "codigoVence" = NULL WHERE "idPareja" = $1', [destino.idPareja]);
    await cliente.query('DELETE FROM pareja WHERE "idPareja" = $1', [req.idPareja]);
  });
  res.json({});
});

router.post('/desvincular', async (req, res) => {
  await ejecutarTransaccion(async (cliente) => {
    if (await contarIntegrantes(req.idPareja, cliente) < 2) throw new Error('No estás vinculado con nadie.');
    const [{ idPareja }] = await consultar<{ idPareja: number }>('INSERT INTO pareja DEFAULT VALUES RETURNING "idPareja"', [], cliente);
    await cliente.query(
      `INSERT INTO categoria ("idPareja", "nombreCategoria", "esIngreso", "icono", "palabrasClave")
        SELECT $2, "nombreCategoria", "esIngreso", "icono", "palabrasClave" FROM categoria WHERE "idPareja" = $1`,
      [req.idPareja, idPareja],
    );
    await cliente.query('UPDATE participante SET "idPareja" = $2 WHERE "idParticipante" = $1', [req.idParticipante, idPareja]);
    await remapearMovimientos(cliente, req.idParticipante, idPareja);
  });
  res.json({});
});

export default router;

import express from 'express';
import { consultar } from '../db.ts';

const router = express.Router();

export async function obtenerPresupuesto(idPareja: number, anio: number, mes: number) {
  const [vigente] = await consultar<{ monto: number }>(
    `SELECT "monto" FROM presupuesto WHERE "idPareja" = $1 AND "desdeAnio" * 12 + "desdeMes" <= $2
      ORDER BY "desdeAnio" DESC, "desdeMes" DESC LIMIT 1`,
    [idPareja, anio * 12 + mes],
  );
  return vigente?.monto ?? null;
}

router.get('/vigente', async (req, res) => {
  res.json({ monto: await obtenerPresupuesto(req.idPareja, Number(req.query.anio), Number(req.query.mes)) });
});

router.post('/', async (req, res) => {
  const { monto, anio, mes } = req.body;
  if (!(monto > 0)) throw new Error('El presupuesto debe ser mayor a 0.');
  await consultar('DELETE FROM presupuesto WHERE "idPareja" = $1 AND "desdeAnio" = $2 AND "desdeMes" = $3', [req.idPareja, anio, mes]);
  await consultar(
    'INSERT INTO presupuesto ("idPareja", "monto", "desdeMes", "desdeAnio") VALUES ($1, $2, $3, $4)',
    [req.idPareja, monto, mes, anio],
  );
  res.json({ ok: true });
});

export default router;

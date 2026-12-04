import express from 'express';
import { consultar } from '../db.ts';

const router = express.Router();

router.get('/vigente', async (req, res) => {
  const { anio, mes } = req.query;
  const [vigente] = await consultar<{ monto: number }>(
    `SELECT "monto" FROM presupuesto WHERE "idPareja" = $1 AND "desdeAnio" * 12 + "desdeMes" <= $2
      ORDER BY "desdeAnio" DESC, "desdeMes" DESC LIMIT 1`,
    [req.idPareja, Number(anio) * 12 + Number(mes)],
  );
  res.json({ monto: vigente?.monto ?? null });
});

export default router;

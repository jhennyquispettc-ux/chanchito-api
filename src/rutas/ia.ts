import express from 'express';
import { consultar } from '../db.ts';
import { interpretarFrase } from '../ia/interprete.ts';
import { entenderGasto } from '../ia/modelo.ts';
import { sugerir, calcularPesoGasto, calcularRitmo } from '../ia/asesor.ts';
import type { Categoria } from '../tipos.ts';

const router = express.Router();

router.post('/interpretar', async (req, res) => {
  const categorias = await consultar<Categoria>(
    'SELECT * FROM categoria WHERE "idPareja" = $1 AND "esIngreso" = 0 ORDER BY "nombreCategoria" ASC',
    [req.idPareja],
  );
  const frase: string = req.body.frase ?? '';
  const reglas = interpretarFrase(frase, categorias);
  const ia = await entenderGasto(frase, categorias);
  if (!ia) return res.json(reglas);
  const categoria = categorias.find((c) => c.nombreCategoria === ia.categoria);
  const resaltados = { ...reglas.resaltados };
  if (ia.palabra && frase.includes(ia.palabra)) resaltados[ia.palabra] = 'categoria';
  res.json({
    monto: Number(ia.monto) || reglas.monto,
    idCategoria: categoria?.idCategoria ?? reglas.idCategoria,
    resaltados,
    origen: ia.origen,
  });
});

router.post('/asesor', (req, res) => {
  const { presupuesto, gastado, monto, necesidad, dia, diasMes } = req.body;
  res.json(
    sugerir({
      peso: calcularPesoGasto(monto, presupuesto, gastado),
      situacion: calcularRitmo(presupuesto, gastado, dia, diasMes),
      necesidad,
    }),
  );
});

export default router;

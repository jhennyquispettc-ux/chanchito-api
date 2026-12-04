import express from 'express';
import { consultar } from '../db.ts';
import { interpretarFrase } from '../ia/interprete.ts';
import { entenderGasto } from '../ia/modelo.ts';
import { sugerir, calcularPesoGasto, calcularRitmo } from '../ia/asesor.ts';
import { evaluarMes } from '../ia/termometro.ts';
import { obtenerPresupuesto } from './presupuesto.ts';
import { listarGastosFijos } from './gastos_fijos.ts';
import type { Categoria } from '../tipos.ts';

const router = express.Router();

router.post('/interpretar', async (req, res) => {
  const categorias = await consultar<Categoria>(
    'SELECT * FROM categoria WHERE "idPareja" = $1 AND "esIngreso" = 0 ORDER BY "nombreCategoria" ASC',
    [req.idPareja],
  );
  const { frase = '', monto = null, categoria: categoriaSabida = null } = req.body;
  const reglas = interpretarFrase(frase, categorias);
  const ia = await entenderGasto(frase, categorias, { monto, categoria: categoriaSabida });
  if (!ia || (ia.monto == null && !ia.categoria)) return res.json(reglas);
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

router.get('/como-vamos', async (req, res) => {
  const [anio, mes, dia, diasMes, desde, hasta] = ['anio', 'mes', 'dia', 'diasMes', 'desde', 'hasta'].map((c) => Number(req.query[c]));
  const [{ ingresos, gastos }] = await consultar<{ ingresos: number; gastos: number }>(`
    SELECT COALESCE(SUM(CASE WHEN m."esIngreso" = 1 THEN m."monto" ELSE 0 END), 0) AS ingresos,
      COALESCE(SUM(CASE WHEN m."esIngreso" = 0 THEN m."monto" ELSE 0 END), 0) AS gastos
    FROM movimiento m INNER JOIN participante p ON p."idParticipante" = m."idParticipante"
    WHERE p."idPareja" = $1 AND m."fecha" >= $2 AND m."fecha" < $3
  `, [req.idPareja, desde, hasta]);
  const presupuesto = (await obtenerPresupuesto(req.idPareja, anio, mes)) ?? ingresos;
  const pendientes = (await listarGastosFijos(req.idPareja, desde, hasta))
    .filter((g) => !g.pagado)
    .reduce((suma, g) => suma + g.monto, 0);
  const [objetivo] = await consultar<{ aporteMensual: number }>(
    'SELECT "aporteMensual" FROM objetivo WHERE "idPareja" = $1 AND "completado" = 0',
    [req.idPareja],
  );
  const disponible = presupuesto - gastos;
  const aporte = objetivo?.aporteMensual ?? 0;
  res.json(evaluarMes({
    ritmo: presupuesto > 0 ? calcularRitmo(presupuesto, gastos, dia, diasMes) : gastos > 0 ? 3 : 1,
    colchon: pendientes === 0 ? 3 : Math.max(disponible, 0) / pendientes,
    ahorro: aporte > 0 ? Math.max(ingresos - gastos, 0) / aporte : 1,
  }));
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

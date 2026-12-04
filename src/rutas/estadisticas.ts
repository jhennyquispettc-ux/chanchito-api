import express from 'express';
import { consultar } from '../db.ts';

const router = express.Router();

interface Filtro {
  desde?: string;
  hasta?: string;
  esIngreso?: string;
  idParticipante?: string;
  idsCategoria?: string;
}

function construirFiltro(idPareja: number, { desde, hasta, esIngreso, idParticipante, idsCategoria }: Filtro): [string, unknown[]] {
  const condiciones = ['p."idPareja" = $1'];
  const valores: unknown[] = [idPareja];
  const agregar = (condicion: string, valor: unknown) => {
    valores.push(valor);
    condiciones.push(condicion.replace('?', '$' + valores.length));
  };
  if (desde) agregar('m."fecha" >= ?', Number(desde));
  if (hasta) agregar('m."fecha" < ?', Number(hasta));
  if (esIngreso) agregar('m."esIngreso" = ?', Number(esIngreso));
  if (idParticipante) agregar('m."idParticipante" = ?', Number(idParticipante));
  if (idsCategoria) agregar('m."idCategoria" = ANY(?)', idsCategoria.split(',').map(Number));
  return [condiciones.join(' AND '), valores];
}

router.get('/primera-fecha', async (req, res) => {
  const [{ fecha }] = await consultar(
    `SELECT MIN(m."fecha") AS fecha FROM movimiento m
      INNER JOIN participante p ON m."idParticipante" = p."idParticipante" WHERE p."idPareja" = $1`,
    [req.idPareja],
  );
  res.json({ fecha });
});

router.get('/resumen', async (req, res) => {
  const [where, valores] = construirFiltro(req.idPareja, req.query as Filtro);
  const [resumen] = await consultar(`
    SELECT
      COALESCE(SUM(CASE WHEN m."esIngreso" = 1 THEN m."monto" ELSE 0 END), 0) AS ingresos,
      COALESCE(SUM(CASE WHEN m."esIngreso" = 0 THEN m."monto" ELSE 0 END), 0) AS gastos
    FROM movimiento m
    INNER JOIN participante p ON m."idParticipante" = p."idParticipante"
    WHERE ${where}
  `, valores);
  res.json(resumen);
});

router.get('/periodos', async (req, res) => {
  const [where, valores] = construirFiltro(req.idPareja, req.query as Filtro);
  const formato = req.query.agruparPorDia === '1' ? 'YYYY-MM-DD' : 'YYYY-MM';
  res.json(await consultar(`
    SELECT
      to_char(to_timestamp(m."fecha" / 1000), '${formato}') AS periodo,
      SUM(CASE WHEN m."esIngreso" = 1 THEN m."monto" ELSE 0 END) AS ingresos,
      SUM(CASE WHEN m."esIngreso" = 0 THEN m."monto" ELSE 0 END) AS gastos
    FROM movimiento m
    INNER JOIN participante p ON m."idParticipante" = p."idParticipante"
    WHERE ${where}
    GROUP BY periodo
    ORDER BY periodo ASC
  `, valores));
});

router.get('/categorias', async (req, res) => {
  const [where, valores] = construirFiltro(req.idPareja, { ...req.query, esIngreso: '0' } as Filtro);
  res.json(await consultar(`
    SELECT c."idCategoria", c."nombreCategoria", SUM(m."monto") AS total
    FROM movimiento m
    INNER JOIN participante p ON m."idParticipante" = p."idParticipante"
    INNER JOIN categoria c ON m."idCategoria" = c."idCategoria"
    WHERE ${where}
    GROUP BY c."idCategoria", c."nombreCategoria"
    ORDER BY total DESC
  `, valores));
});

router.get('/filtrados', async (req, res) => {
  const [where, valores] = construirFiltro(req.idPareja, req.query as Filtro);
  res.json(await consultar(`
    SELECT m."idMovimiento", m."esIngreso", m."monto", m."descripcion", m."fecha", p."nombre", c."nombreCategoria"
    FROM movimiento m
    INNER JOIN participante p ON m."idParticipante" = p."idParticipante"
    INNER JOIN categoria c ON m."idCategoria" = c."idCategoria"
    WHERE ${where}
    ORDER BY m."fecha" ASC, m."idMovimiento" ASC
  `, valores));
});

export default router;

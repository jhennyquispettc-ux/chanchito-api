import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import auth, { verificarToken } from './auth.ts';
import { crearTablas } from './db.ts';
import participantes from './rutas/participantes.ts';
import pareja from './rutas/pareja.ts';
import categorias from './rutas/categorias.ts';
import movimientos from './rutas/movimientos.ts';
import objetivos from './rutas/objetivos.ts';
import estadisticas from './rutas/estadisticas.ts';
import presupuesto from './rutas/presupuesto.ts';
import gastosFijos from './rutas/gastos_fijos.ts';
import ia from './rutas/ia.ts';

const app = express();
const puerto = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use('/auth', auth);
app.use(verificarToken);
app.use('/participantes', participantes);
app.use('/pareja', pareja);
app.use('/categorias', categorias);
app.use('/movimientos', movimientos);
app.use('/objetivos', objetivos);
app.use('/estadisticas', estadisticas);
app.use('/presupuesto', presupuesto);
app.use('/gastos-fijos', gastosFijos);
app.use('/ia', ia);

app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  res.status(400).json({ error: error.message });
});

crearTablas().then(() => {
  app.listen(puerto, () => console.log(`Chanchito API en http://localhost:${puerto}`));
});

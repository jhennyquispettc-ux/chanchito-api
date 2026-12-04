import express from 'express';
import { consultar } from '../db.ts';

const router = express.Router();

router.get('/', async (req, res) => {
  res.json(await consultar(
    `SELECT "idParticipante", "idPareja", "nombre", "color", "accesorios", "personaje" FROM participante
      WHERE "idPareja" = $1 ORDER BY "idParticipante" ASC`,
    [req.idPareja],
  ));
});

router.get('/total', async (req, res) => {
  const [{ total }] = await consultar<{ total: number }>('SELECT COUNT(*) AS total FROM participante WHERE "idPareja" = $1', [req.idPareja]);
  res.json({ total });
});

router.put('/:id', async (req, res) => {
  if (Number(req.params.id) !== req.idParticipante) throw new Error('Solo puedes editar tu perfil.');
  const { nombre, color, accesorios, personaje } = req.body;
  if (!nombre?.trim()) throw new Error('El nombre no puede estar vacío.');
  if (!/^#[0-9A-Fa-f]{6}$/.test(color ?? '')) throw new Error('Debe elegir un color.');
  if (!['rosa', 'salmon'].includes(personaje)) throw new Error('Debe elegir su chanchito.');
  const [repetido] = await consultar(
    'SELECT 1 FROM participante WHERE "idPareja" = $1 AND "color" = $2 AND "idParticipante" != $3',
    [req.idPareja, color, req.idParticipante],
  );
  if (repetido) throw new Error('Ese color ya lo usa el otro participante.');
  await consultar(
    'UPDATE participante SET "nombre" = $1, "color" = $2, "accesorios" = $3, "personaje" = $4 WHERE "idParticipante" = $5',
    [nombre.trim(), color, accesorios ?? '', personaje, req.idParticipante],
  );
  res.json({});
});

export default router;

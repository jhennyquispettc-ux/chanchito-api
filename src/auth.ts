import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { consultar, insertarCategoriasIniciales } from './db.ts';
import type { Participante } from './tipos.ts';

const router = express.Router();
const secreto = process.env.JWT_SECRET || 'chanchito_secreto';

function crearToken(idParticipante: number) {
  return jwt.sign({ idParticipante }, secreto, { expiresIn: '7d' });
}

export async function verificarToken(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization?.split(' ')[1] ?? '';
    req.idParticipante = (jwt.verify(token, secreto) as { idParticipante: number }).idParticipante;
    [{ idPareja: req.idPareja }] = await consultar<Participante>(
      'SELECT "idPareja" FROM participante WHERE "idParticipante" = $1',
      [req.idParticipante],
    );
  } catch {
    return res.status(401).json({ error: 'Inicia sesión de nuevo.' });
  }
  next();
}

router.post('/registro', async (req, res) => {
  const { usuario, clave, nombre, color } = req.body;
  if (!usuario?.trim() || !clave) throw new Error('Ingrese usuario y clave.');
  if (!nombre?.trim()) throw new Error('El nombre no puede estar vacío.');
  if (!/^#[0-9A-Fa-f]{6}$/.test(color ?? '')) throw new Error('Debe elegir un color.');
  const [existe] = await consultar('SELECT 1 FROM participante WHERE "usuario" = $1', [usuario.trim()]);
  if (existe) throw new Error('Ese usuario ya existe.');
  const [{ idPareja }] = await consultar<Participante>('INSERT INTO pareja DEFAULT VALUES RETURNING "idPareja"');
  const [{ idParticipante }] = await consultar<Participante>(
    `INSERT INTO participante ("idPareja", "usuario", "clave", "nombre", "color")
      VALUES ($1, $2, $3, $4, $5) RETURNING "idParticipante"`,
    [idPareja, usuario.trim(), bcrypt.hashSync(clave, 10), nombre.trim(), color],
  );
  await insertarCategoriasIniciales(idPareja);
  res.json({ token: crearToken(idParticipante), idParticipante });
});

router.post('/login', async (req, res) => {
  const { usuario, clave } = req.body;
  const [participante] = await consultar<Participante>('SELECT * FROM participante WHERE "usuario" = $1', [usuario?.trim() ?? '']);
  if (!participante || !bcrypt.compareSync(clave ?? '', participante.clave)) {
    return res.status(401).json({ error: 'Usuario o clave incorrectos.' });
  }
  res.json({ token: crearToken(participante.idParticipante), idParticipante: participante.idParticipante });
});

export default router;

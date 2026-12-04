import { triangular, trapezoidal, crearReglas, inferir } from './difuso.ts';
import type { Variable } from './difuso.ts';
import { situacion } from './asesor.ts';

const ritmo: Variable = { ...situacion, clave: 'ritmo' };

const colchon: Variable = {
  clave: 'colchon', minimo: 0, maximo: 3,
  etiquetas: [
    { nombre: 'Insuficiente', funcion: trapezoidal(0, 0, 0.8, 1.1), frase: 'no alcanza para los gastos fijos que faltan' },
    { nombre: 'Justo', funcion: triangular(0.9, 1.3, 1.8), frase: 'alcanza justo para los gastos fijos' },
    { nombre: 'Amplio', funcion: trapezoidal(1.5, 2, 3, 3), frase: 'los gastos fijos están cubiertos' },
  ],
};

const ahorro: Variable = {
  clave: 'ahorro', minimo: 0, maximo: 1.5,
  etiquetas: [
    { nombre: 'Bajo', funcion: trapezoidal(0, 0, 0.3, 0.6), frase: 'el ahorro del mes va atrasado' },
    { nombre: 'Medio', funcion: triangular(0.4, 0.7, 1), frase: 'el ahorro del mes va a medias' },
    { nombre: 'Alto', funcion: trapezoidal(0.8, 1, 1.5, 1.5), frase: 'ya cumplieron el aporte de la meta' },
  ],
};

const estado: Variable = {
  clave: 'estado', minimo: 0, maximo: 100,
  etiquetas: [
    { nombre: '¡Ojo!', funcion: trapezoidal(0, 0, 15, 30), frase: '¡Ojo! Este mes se está complicando' },
    { nombre: 'Con cuidado', funcion: triangular(20, 40, 55), frase: 'Vamos con cuidado' },
    { nombre: 'Buen camino', funcion: triangular(45, 62, 80), frase: 'Vamos por buen camino' },
    { nombre: '¡Muy bien!', funcion: trapezoidal(70, 85, 100, 100), frase: '¡Muy bien! Van excelente' },
  ],
};

const reglas = crearReglas([ritmo, colchon, ahorro], {
  Holgado: [
    ['Con cuidado', 'Con cuidado', 'Buen camino'],
    ['Con cuidado', 'Buen camino', '¡Muy bien!'],
    ['Buen camino', '¡Muy bien!', '¡Muy bien!'],
  ],
  Justo: [
    ['¡Ojo!', 'Con cuidado', 'Con cuidado'],
    ['Con cuidado', 'Con cuidado', 'Buen camino'],
    ['Con cuidado', 'Buen camino', '¡Muy bien!'],
  ],
  Apretado: [
    ['¡Ojo!', '¡Ojo!', 'Con cuidado'],
    ['¡Ojo!', 'Con cuidado', 'Con cuidado'],
    ['Con cuidado', 'Con cuidado', 'Buen camino'],
  ],
});

export function evaluarMes(valores: Record<string, number>) {
  return { ...inferir([ritmo, colchon, ahorro], estado, reglas, valores), valores };
}

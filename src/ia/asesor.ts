import { triangular, trapezoidal, crearReglas, inferir } from './difuso.ts';
import type { Variable } from './difuso.ts';

const peso: Variable = {
  clave: 'peso', minimo: 0, maximo: 100,
  etiquetas: [
    { nombre: 'Pequeño', funcion: trapezoidal(0, 0, 10, 25), frase: 'el gasto es pequeño para lo que les queda' },
    { nombre: 'Mediano', funcion: triangular(15, 35, 55), frase: 'el gasto pesa bastante en lo que les queda' },
    { nombre: 'Grande', funcion: trapezoidal(45, 65, 100, 100), frase: 'el gasto se lleva gran parte de lo que les queda' },
  ],
};

export const situacion: Variable = {
  clave: 'situacion', minimo: 0, maximo: 3,
  etiquetas: [
    { nombre: 'Holgado', funcion: trapezoidal(0, 0, 0.7, 0.95), frase: 'el mes va holgado' },
    { nombre: 'Justo', funcion: triangular(0.8, 1.0, 1.25), frase: 'el mes va justo' },
    { nombre: 'Apretado', funcion: trapezoidal(1.1, 1.5, 3, 3), frase: 'el mes va apretado' },
  ],
};

const necesidad: Variable = {
  clave: 'necesidad', minimo: 0, maximo: 10,
  etiquetas: [
    { nombre: 'Capricho', funcion: trapezoidal(0, 0, 2, 4), frase: 'es más un gusto que una necesidad' },
    { nombre: 'Deseable', funcion: triangular(3, 5, 7), frase: 'es algo deseable' },
    { nombre: 'Necesario', funcion: trapezoidal(6, 8, 10, 10), frase: 'es algo necesario' },
  ],
};

const recomendacion: Variable = {
  clave: 'recomendacion', minimo: 0, maximo: 100,
  etiquetas: [
    { nombre: 'No ahora', funcion: trapezoidal(0, 0, 15, 30), frase: 'No ahora, este mes no da para eso' },
    { nombre: 'Mejor espera', funcion: triangular(20, 40, 55), frase: 'Mejor esperen, su chanchito se los agradecerá' },
    { nombre: 'Con cuidado', funcion: triangular(45, 62, 80), frase: 'Pueden darse el gusto, pero con cuidado' },
    { nombre: 'Dale', funcion: trapezoidal(70, 85, 100, 100), frase: 'Dale, se lo merecen' },
  ],
};

const reglas = crearReglas([situacion, peso, necesidad], {
  Holgado: [
    ['Dale', 'Dale', 'Dale'],
    ['Con cuidado', 'Dale', 'Dale'],
    ['Mejor espera', 'Con cuidado', 'Dale'],
  ],
  Justo: [
    ['Con cuidado', 'Dale', 'Dale'],
    ['Mejor espera', 'Con cuidado', 'Dale'],
    ['Mejor espera', 'Mejor espera', 'Con cuidado'],
  ],
  Apretado: [
    ['Mejor espera', 'Con cuidado', 'Dale'],
    ['Mejor espera', 'Mejor espera', 'Con cuidado'],
    ['No ahora', 'No ahora', 'Mejor espera'],
  ],
});

export function sugerir(valores: Record<string, number>) {
  return inferir([peso, situacion, necesidad], recomendacion, reglas, valores);
}

export function calcularPesoGasto(monto: number, presupuesto: number, gastado: number) {
  const disponible = presupuesto - gastado;
  if (disponible <= 0) return 100;
  return Math.min(Math.max((monto / disponible) * 100, 0), 100);
}

export function calcularRitmo(presupuesto: number, gastado: number, dia: number, diasMes: number) {
  if (presupuesto <= 0 || dia <= 0) return 0;
  return Math.min(Math.max(gastado / presupuesto / (dia / diasMes), 0), 3);
}

import type { Sugerencia } from '../tipos.ts';

type Clave = 'peso' | 'situacion' | 'necesidad';

interface Etiqueta {
  nombre: string;
  funcion: (x: number) => number;
  frase: string;
}

interface Variable {
  minimo: number;
  maximo: number;
  etiquetas: Etiqueta[];
}

interface Entrada extends Variable {
  clave: Clave;
}

interface Regla {
  peso: string;
  situacion: string;
  necesidad: string;
  salida: string;
}

interface ReglaEvaluada extends Regla {
  alfa: number;
}

function triangular(a: number, b: number, c: number) {
  return (x: number) => {
    if (x <= a || x >= c) return x === b ? 1 : 0;
    if (x <= b) return (x - a) / (b - a);
    return (c - x) / (c - b);
  };
}

function trapezoidal(a: number, b: number, c: number, d: number) {
  return (x: number) => {
    if (x >= b && x <= c) return 1;
    if (x < a || x > d) return 0;
    if (x < b) return (x - a) / (b - a);
    return (d - x) / (d - c);
  };
}

const peso: Entrada = {
  clave: 'peso', minimo: 0, maximo: 100,
  etiquetas: [
    { nombre: 'Pequeño', funcion: trapezoidal(0, 0, 10, 25), frase: 'el gasto es pequeño para lo que les queda' },
    { nombre: 'Mediano', funcion: triangular(15, 35, 55), frase: 'el gasto pesa bastante en lo que les queda' },
    { nombre: 'Grande', funcion: trapezoidal(45, 65, 100, 100), frase: 'el gasto se lleva gran parte de lo que les queda' },
  ],
};

const situacion: Entrada = {
  clave: 'situacion', minimo: 0, maximo: 3,
  etiquetas: [
    { nombre: 'Holgado', funcion: trapezoidal(0, 0, 0.7, 0.95), frase: 'el mes va holgado' },
    { nombre: 'Justo', funcion: triangular(0.8, 1.0, 1.25), frase: 'el mes va justo' },
    { nombre: 'Apretado', funcion: trapezoidal(1.1, 1.5, 3, 3), frase: 'el mes va apretado' },
  ],
};

const necesidad: Entrada = {
  clave: 'necesidad', minimo: 0, maximo: 10,
  etiquetas: [
    { nombre: 'Capricho', funcion: trapezoidal(0, 0, 2, 4), frase: 'es más un gusto que una necesidad' },
    { nombre: 'Deseable', funcion: triangular(3, 5, 7), frase: 'es algo deseable' },
    { nombre: 'Necesario', funcion: trapezoidal(6, 8, 10, 10), frase: 'es algo necesario' },
  ],
};

const recomendacion: Variable = {
  minimo: 0, maximo: 100,
  etiquetas: [
    { nombre: 'No ahora', funcion: trapezoidal(0, 0, 15, 30), frase: 'No ahora, este mes no da para eso' },
    { nombre: 'Mejor espera', funcion: triangular(20, 40, 55), frase: 'Mejor esperen, su chanchito se los agradecerá' },
    { nombre: 'Con cuidado', funcion: triangular(45, 62, 80), frase: 'Pueden darse el gusto, pero con cuidado' },
    { nombre: 'Dale', funcion: trapezoidal(70, 85, 100, 100), frase: 'Dale, se lo merecen' },
  ],
};

const entradas = [peso, situacion, necesidad];

const tablaReglas: Record<string, string[][]> = {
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
};

function crearReglas() {
  const reglas: Regla[] = [];
  for (const s of situacion.etiquetas) {
    peso.etiquetas.forEach((p, fila) => {
      necesidad.etiquetas.forEach((n, col) => {
        reglas.push({ peso: p.nombre, situacion: s.nombre, necesidad: n.nombre, salida: tablaReglas[s.nombre][fila][col] });
      });
    });
  }
  return reglas;
}

const reglas = crearReglas();

function limitar(variable: Variable, valor: number) {
  return Math.min(Math.max(valor, variable.minimo), variable.maximo);
}

function buscarEtiqueta(variable: Variable, nombre: string) {
  return variable.etiquetas.find((e) => e.nombre === nombre)!;
}

export function sugerir(valores: Partial<Record<Clave, number>>): Sugerencia {
  const grados: Record<string, Record<string, number>> = {};
  for (const v of entradas) {
    const x = limitar(v, valores[v.clave] ?? v.minimo);
    grados[v.clave] = Object.fromEntries(v.etiquetas.map((e) => [e.nombre, e.funcion(x)]));
  }

  const evaluadas = reglas.map((r) => ({ ...r, alfa: Math.min(...entradas.map((v) => grados[v.clave][r[v.clave]])) }));

  const fuerza = Object.fromEntries(recomendacion.etiquetas.map((e) => [e.nombre, 0]));
  for (const r of evaluadas) fuerza[r.salida] = Math.max(fuerza[r.salida], r.alfa);

  let sumaPonderada = 0;
  let sumaPertenencias = 0;
  const paso = (recomendacion.maximo - recomendacion.minimo) / 100;
  for (let i = 0; i <= 100; i++) {
    const z = recomendacion.minimo + i * paso;
    const mu = Math.max(...recomendacion.etiquetas.map((e) => Math.min(fuerza[e.nombre], e.funcion(z))));
    sumaPonderada += z * mu;
    sumaPertenencias += mu;
  }
  const z = sumaPertenencias === 0
    ? (recomendacion.minimo + recomendacion.maximo) / 2
    : sumaPonderada / sumaPertenencias;

  const etiqueta = recomendacion.etiquetas.reduce((mejor, e) => (e.funcion(z) > mejor.funcion(z) ? e : mejor));
  return { z, etiqueta: etiqueta.nombre, explicacion: redactarExplicacion(etiqueta, evaluadas) };
}

function redactarExplicacion(etiqueta: Etiqueta, evaluadas: ReglaEvaluada[]) {
  const principal = evaluadas.reduce((mayor, r) => (r.alfa > mayor.alfa ? r : mayor));
  if (principal.alfa === 0) return etiqueta.frase;
  const razones = entradas.map((v) => buscarEtiqueta(v, principal[v.clave]).frase);
  return `${etiqueta.frase}, porque ${razones.slice(0, -1).join(', ')} y ${razones.at(-1)}.`;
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

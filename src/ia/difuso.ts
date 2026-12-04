import type { Sugerencia } from '../tipos.ts';

export interface Etiqueta {
  nombre: string;
  funcion: (x: number) => number;
  frase: string;
}

export interface Variable {
  clave: string;
  minimo: number;
  maximo: number;
  etiquetas: Etiqueta[];
}

interface Regla {
  si: Record<string, string>;
  salida: string;
  alfa?: number;
}

export function triangular(a: number, b: number, c: number) {
  return (x: number) => {
    if (x <= a || x >= c) return x === b ? 1 : 0;
    if (x <= b) return (x - a) / (b - a);
    return (c - x) / (c - b);
  };
}

export function trapezoidal(a: number, b: number, c: number, d: number) {
  return (x: number) => {
    if (x >= b && x <= c) return 1;
    if (x < a || x > d) return 0;
    if (x < b) return (x - a) / (b - a);
    return (d - x) / (d - c);
  };
}

export function crearReglas([primera, segunda, tercera]: Variable[], tabla: Record<string, string[][]>) {
  const reglas: Regla[] = [];
  for (const a of primera.etiquetas) {
    segunda.etiquetas.forEach((b, fila) => {
      tercera.etiquetas.forEach((c, col) => {
        reglas.push({
          si: { [primera.clave]: a.nombre, [segunda.clave]: b.nombre, [tercera.clave]: c.nombre },
          salida: tabla[a.nombre][fila][col],
        });
      });
    });
  }
  return reglas;
}

function limitar(variable: Variable, valor: number) {
  return Math.min(Math.max(valor, variable.minimo), variable.maximo);
}

function buscarEtiqueta(variable: Variable, nombre: string) {
  return variable.etiquetas.find((e) => e.nombre === nombre)!;
}

export function inferir(entradas: Variable[], salida: Variable, reglas: Regla[], valores: Record<string, number>): Sugerencia {
  const grados: Record<string, Record<string, number>> = {};
  for (const v of entradas) {
    const x = limitar(v, valores[v.clave] ?? v.minimo);
    grados[v.clave] = Object.fromEntries(v.etiquetas.map((e) => [e.nombre, e.funcion(x)]));
  }

  const evaluadas = reglas.map((r) => ({ ...r, alfa: Math.min(...entradas.map((v) => grados[v.clave][r.si[v.clave]])) }));

  const fuerza = Object.fromEntries(salida.etiquetas.map((e) => [e.nombre, 0]));
  for (const r of evaluadas) fuerza[r.salida] = Math.max(fuerza[r.salida], r.alfa);

  let sumaPonderada = 0;
  let sumaPertenencias = 0;
  const paso = (salida.maximo - salida.minimo) / 100;
  for (let i = 0; i <= 100; i++) {
    const z = salida.minimo + i * paso;
    const mu = Math.max(...salida.etiquetas.map((e) => Math.min(fuerza[e.nombre], e.funcion(z))));
    sumaPonderada += z * mu;
    sumaPertenencias += mu;
  }
  const z = sumaPertenencias === 0 ? (salida.minimo + salida.maximo) / 2 : sumaPonderada / sumaPertenencias;

  const etiqueta = salida.etiquetas.reduce((mejor, e) => (e.funcion(z) > mejor.funcion(z) ? e : mejor));
  const principal = evaluadas.reduce((mayor, r) => (r.alfa > mayor.alfa ? r : mayor));
  if (principal.alfa === 0) return { z, etiqueta: etiqueta.nombre, explicacion: etiqueta.frase };
  const razones = entradas.map((v) => buscarEtiqueta(v, principal.si[v.clave]).frase);
  return {
    z,
    etiqueta: etiqueta.nombre,
    explicacion: `${etiqueta.frase}, porque ${razones.slice(0, -1).join(', ')} y ${razones.at(-1)}.`,
  };
}

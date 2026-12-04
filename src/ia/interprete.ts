import type { Categoria, Interpretacion } from '../tipos.ts';

const acentos: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };

function normalizar(texto: string) {
  return texto
    .toLowerCase()
    .replace(/[áéíóúü]/g, (letra) => acentos[letra])
    .replace(/[^a-z0-9ñ]/g, ' ');
}

function buscar(texto: string, palabras: string[]) {
  return palabras.find((palabra) => ` ${texto} `.includes(` ${normalizar(palabra).trim()} `));
}

function recortar(frase: string, texto: string, palabra: string) {
  const clave = normalizar(palabra).trim();
  const inicio = ` ${texto} `.indexOf(` ${clave} `);
  return frase.substring(inicio, inicio + clave.length);
}

const numeros: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23,
  veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
  cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500,
  seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900, mil: 1000,
};

function sumarNumero(palabras: string[]) {
  let total = 0;
  let parcial = 0;
  for (const palabra of palabras) {
    const valor = numeros[palabra];
    if (valor === 1000) {
      total += (parcial || 1) * 1000;
      parcial = 0;
    } else if (valor) {
      parcial += valor;
    }
  }
  return total + parcial;
}

function buscarNumeroHablado(frase: string, texto: string) {
  let inicio = -1;
  let fin = -1;
  for (const token of texto.matchAll(/[a-zñ]+/g)) {
    const esNumero = token[0] in numeros;
    if (esNumero || (token[0] === 'y' && inicio >= 0)) {
      if (inicio < 0) inicio = token.index;
      if (esNumero) fin = token.index + token[0].length;
    } else if (fin >= 0) {
      break;
    } else {
      inicio = -1;
    }
  }
  if (fin < 0) return null;
  return {
    monto: sumarNumero(texto.substring(inicio, fin).split(' ')),
    palabra: frase.substring(inicio, fin),
  };
}

export function interpretarFrase(frase: string, categorias: Categoria[]): Interpretacion {
  const texto = normalizar(frase);
  const resaltados: Record<string, string> = {};

  const numero = frase.match(/\d+([.,]\d+)?/);
  const hablado = numero ? null : buscarNumeroHablado(frase, texto);
  if (numero) resaltados[numero[0]] = 'monto';
  else if (hablado) resaltados[hablado.palabra] = 'monto';

  let idCategoria = null;
  for (const categoria of categorias) {
    const palabras = [categoria.nombreCategoria, ...categoria.palabrasClave.split(',').filter(Boolean)];
    const palabra = buscar(texto, palabras);
    if (palabra) {
      idCategoria = categoria.idCategoria;
      resaltados[recortar(frase, texto, palabra)] = 'categoria';
      break;
    }
  }

  return {
    monto: numero ? Number(numero[0].replace(',', '.')) : (hablado?.monto ?? null),
    idCategoria,
    resaltados,
    origen: 'Reglas',
  };
}

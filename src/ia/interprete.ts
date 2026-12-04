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

export function interpretarFrase(frase: string, categorias: Categoria[]): Interpretacion {
  const texto = normalizar(frase);
  const resaltados: Record<string, string> = {};

  const numero = frase.match(/\d+([.,]\d+)?/);
  if (numero) resaltados[numero[0]] = 'monto';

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
    monto: numero ? Number(numero[0].replace(',', '.')) : null,
    idCategoria,
    resaltados,
    origen: 'Reglas',
  };
}

import type { Categoria, GastoEntendido, Contexto } from '../tipos.ts';

const proveedores = [
  {
    nombre: 'Cloudflare',
    url: `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions`,
    clave: process.env.CLOUDFLARE_API_TOKEN,
    modelo: process.env.CLOUDFLARE_MODELO ?? '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  },
  {
    nombre: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    clave: process.env.OPENROUTER_API_KEY,
    modelo: process.env.OPENROUTER_MODELO ?? 'nvidia/nemotron-3.5-lightning:free',
  },
];

export function calcularFaltantes({ monto, categoria }: Contexto) {
  const faltan: string[] = [];
  if (monto == null) faltan.push('monto');
  if (!categoria) faltan.push('categoria');
  return faltan;
}

function describirCategorias(categorias: Categoria[]) {
  return categorias
    .map((c) => {
      const claves = c.palabrasClave.split(',').filter(Boolean).slice(0, 8).join(', ');
      return claves ? `${c.nombreCategoria} (${claves})` : c.nombreCategoria;
    })
    .join('; ');
}

function crearHerramienta(categorias: Categoria[], faltan: string[]) {
  return {
    type: 'function',
    function: {
      name: 'registrar_gasto',
      description: 'Registra lo que la persona acaba de decir. Solo manda los datos que la frase dice; nunca inventes ni adivines.',
      parameters: {
        type: 'object',
        properties: {
          monto: { type: 'number', description: 'Cuánto gastó, en bolivianos. Omítelo si la frase no lo dice.' },
          categoria: {
            type: 'string',
            enum: categorias.map((c) => c.nombreCategoria),
            description: `En qué gastó, elegida entre estas categorías y sus ejemplos: ${describirCategorias(categorias)}. Omítelo si la frase no lo dice.`,
          },
          palabra: { type: 'string', description: 'Palabra de la frase que indica en qué se gastó' },
        },
        required: faltan.filter((dato) => dato !== 'palabra'),
      },
    },
  };
}

function redactarContexto({ monto, categoria }: Contexto, faltan: string[]) {
  const sabido = [
    monto != null ? `el monto es ${monto} bolivianos` : '',
    categoria ? `la categoría es ${categoria}` : '',
  ].filter(Boolean);
  const preguntas: Record<string, string> = {
    monto: 'el chanchito le preguntó "¿cuánto gastaste?", así que la frase puede ser solo un número, en cifras o en palabras ("veinticinco")',
    categoria: 'el chanchito le preguntó "¿en qué fue?", así que la frase puede ser solo una palabra ("pollito")',
  };
  return [
    sabido.length ? `De este gasto ya se sabe que ${sabido.join(' y ')}: no lo cambies salvo que la persona lo corrija.` : '',
    faltan.length ? `Falta ${faltan.join(' y ')}; ${faltan.map((dato) => preguntas[dato]).join(' y ')}.` : '',
    'Si la frase no dice un dato, no mandes ese parámetro.',
  ].filter(Boolean).join(' ');
}

async function preguntarModelo(
  proveedor: (typeof proveedores)[number],
  frase: string,
  categorias: Categoria[],
  contexto: Contexto,
  faltan: string[],
) {
  const respuesta = await fetch(proveedor.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${proveedor.clave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: proveedor.modelo,
      messages: [
        {
          role: 'system',
          content: `Eres Chanchito, el asistente de gastos de una pareja en Bolivia. La persona está anotando un gasto hablando. ${redactarContexto(contexto, faltan)} Llama siempre a registrar_gasto con lo que entiendas de la frase.`,
        },
        { role: 'user', content: frase },
      ],
      tools: [crearHerramienta(categorias, faltan)],
      tool_choice: 'auto',
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!respuesta.ok) throw new Error(`${proveedor.nombre} respondió ${respuesta.status}`);
  const datos = await respuesta.json();
  const llamada = datos.choices?.[0]?.message?.tool_calls?.[0];
  if (llamada?.function?.name !== 'registrar_gasto') throw new Error(`${proveedor.nombre} no llamó a la función`);
  return JSON.parse(llamada.function.arguments);
}

export async function entenderGasto(
  frase: string,
  categorias: Categoria[],
  contexto: Contexto = {},
): Promise<GastoEntendido | null> {
  const faltan = calcularFaltantes(contexto);
  for (const proveedor of proveedores.filter((p) => p.clave)) {
    try {
      return { ...(await preguntarModelo(proveedor, frase, categorias, contexto, faltan)), origen: proveedor.nombre };
    } catch (error) {
      console.log((error as Error).message);
    }
  }
  return null;
}

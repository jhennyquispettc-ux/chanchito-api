import type { Categoria, GastoEntendido } from '../tipos.ts';

const proveedores = [
  {
    nombre: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    clave: process.env.OPENROUTER_API_KEY,
    modelo: process.env.OPENROUTER_MODELO ?? 'nvidia/nemotron-3.5-lightning:free',
  },
  {
    nombre: 'Cloudflare',
    url: `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions`,
    clave: process.env.CLOUDFLARE_API_TOKEN,
    modelo: process.env.CLOUDFLARE_MODELO ?? '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  },
];

function crearHerramienta(categorias: Categoria[]) {
  return {
    type: 'function',
    function: {
      name: 'registrar_gasto',
      description: 'Registra un gasto de la pareja con lo que dijo la persona.',
      parameters: {
        type: 'object',
        properties: {
          monto: { type: 'number', description: 'Total gastado en bolivianos' },
          categoria: { type: 'string', enum: categorias.map((c) => c.nombreCategoria) },
          palabra: { type: 'string', description: 'Palabra de la frase que indica en qué se gastó' },
        },
        required: ['monto', 'categoria'],
      },
    },
  };
}

async function preguntarModelo(proveedor: (typeof proveedores)[number], frase: string, categorias: Categoria[]) {
  const respuesta = await fetch(proveedor.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${proveedor.clave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: proveedor.modelo,
      messages: [
        { role: 'system', content: 'Eres Chanchito, el asistente de gastos de una pareja en Bolivia. Llama siempre a registrar_gasto con lo que entiendas de la frase.' },
        { role: 'user', content: frase },
      ],
      tools: [crearHerramienta(categorias)],
      tool_choice: 'auto',
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!respuesta.ok) throw new Error(`${proveedor.nombre} respondió ${respuesta.status}`);
  const datos = await respuesta.json();
  const llamada = datos.choices?.[0]?.message?.tool_calls?.[0];
  if (llamada?.function?.name !== 'registrar_gasto') throw new Error(`${proveedor.nombre} no llamó a la función`);
  return JSON.parse(llamada.function.arguments);
}

export async function entenderGasto(frase: string, categorias: Categoria[]): Promise<GastoEntendido | null> {
  for (const proveedor of proveedores.filter((p) => p.clave)) {
    try {
      return { ...(await preguntarModelo(proveedor, frase, categorias)), origen: proveedor.nombre };
    } catch (error) {
      console.log((error as Error).message);
    }
  }
  return null;
}

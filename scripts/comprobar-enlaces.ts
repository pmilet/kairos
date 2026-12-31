/**
 * Comprueba que los enlaces del contenido siguen vivos.
 *
 * Un enlace está ROTO si el servidor dice que la página no existe (404 o 410) o
 * si el dominio ya no responde. Un 403 o un 429 no prueban nada: muchas
 * editoriales rechazan a cualquier programa. Van aparte, para mirarlos a mano,
 * junto con los que acaban en la portada de la web en vez de en la página pedida.
 */
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = 'content';
const A_LA_VEZ = 12;
const ESPERA_MS = 25_000;
const AGENTE = 'Mozilla/5.0 (compatible; kairos-enlaces; +https://github.com/pmilet/kairos)';

type Resultado = { url: string; ids: string[]; estado: 'vivo' | 'roto' | 'dudoso'; detalle: string };

function recogerEnlaces(): Map<string, string[]> {
  const enlaces = new Map<string, string[]>();
  for (const carpeta of ['fechas', 'contexto']) {
    for (const fichero of readdirSync(join(RAIZ, carpeta))) {
      if (!fichero.endsWith('.yaml')) continue;
      let id = fichero.replace('.yaml', '');
      for (const linea of readFileSync(join(RAIZ, carpeta, fichero), 'utf8').split('\n')) {
        id = linea.match(/^-?\s*\{?\s*id: ([\w-]+)/)?.[1] ?? id;
        const url = linea.match(/(?:url|fuente): "?(https:\/\/[^\s"]+)/)?.[1];
        if (url) enlaces.set(url, [...(enlaces.get(url) ?? []), id]);
      }
    }
  }
  return enlaces;
}

type RespuestaWikipedia = {
  query: { normalized?: { from: string; to: string }[]; pages: { title: string; missing?: boolean }[] };
};

/** Devuelve la respuesta o, si no llega una útil, el motivo. */
async function preguntarAWikipedia(host: string, titulos: string[]): Promise<RespuestaWikipedia | string> {
  let motivo = '';
  for (let intento = 1; intento <= 3; intento++) {
    try {
      const r = await fetch(`https://${host}/w/api.php`, {
        method: 'POST',
        headers: { 'User-Agent': AGENTE },
        body: new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', titles: titulos.join('|') }),
        signal: AbortSignal.timeout(ESPERA_MS),
      });
      const texto = await r.text();
      if (r.ok && texto.includes('"pages"')) return JSON.parse(texto) as RespuestaWikipedia;
      motivo = `${r.status} ${texto.slice(0, 120).replace(/\s+/g, ' ')}`;
    } catch (e) {
      motivo = (e as { cause?: { code?: string } }).cause?.code ?? (e as Error).name;
    }
    await new Promise((listo) => setTimeout(listo, 2000 * intento));
  }
  return motivo;
}

/** Wikipedia se pregunta por lotes a su API: son cientos y no hay que castigarla. */
async function comprobarWikipedia(urls: string[]): Promise<Map<string, string>> {
  const fallos = new Map<string, string>();
  const porIdioma = new Map<string, string[]>();
  for (const url of urls) {
    const { host } = new URL(url);
    porIdioma.set(host, [...(porIdioma.get(host) ?? []), url]);
  }
  for (const [host, lista] of porIdioma) {
    for (let i = 0; i < lista.length; i += 40) {
      const lote = lista.slice(i, i + 40);
      const titulos = lote.map((u) => decodeURIComponent(new URL(u).pathname.replace('/wiki/', '')).replaceAll('_', ' '));
      const datos = await preguntarAWikipedia(host, titulos);
      if (typeof datos === 'string') {
        lote.forEach((u) => fallos.set(u, `la API de Wikipedia no contestó: ${datos}`));
        continue;
      }
      const normal = new Map(datos.query.normalized?.map((n) => [n.from, n.to]));
      const ausentes = new Set(datos.query.pages.filter((p) => p.missing).map((p) => p.title));
      lote.forEach((u, j) => {
        if (ausentes.has(normal.get(titulos[j]) ?? titulos[j])) fallos.set(u, 'no existe el artículo');
      });
    }
  }
  return fallos;
}

/** Muchas webs no dan un 404 cuando retiran una página: redirigen a la portada. */
function acabaEnPortada(pedida: string, final: string): boolean {
  return new URL(pedida).pathname !== '/' && new URL(final).pathname === '/' && !new URL(final).search;
}

async function comprobar(url: string, ids: string[]): Promise<Resultado> {
  for (let intento = 1; ; intento++) {
    try {
      const r = await fetch(url, {
        redirect: 'follow',
        headers: { 'User-Agent': AGENTE, Accept: 'text/html,application/pdf,*/*' },
        signal: AbortSignal.timeout(ESPERA_MS),
      });
      await r.body?.cancel();
      if (r.ok && acabaEnPortada(url, r.url)) return { url, ids, estado: 'dudoso', detalle: 'lleva a la portada' };
      const estado = r.ok ? 'vivo' : r.status === 404 || r.status === 410 ? 'roto' : 'dudoso';
      return { url, ids, estado, detalle: String(r.status) };
    } catch (e) {
      if (intento < 2) continue;
      const causa = (e as { cause?: { code?: string } }).cause?.code ?? (e as Error).name;
      return { url, ids, estado: causa === 'ENOTFOUND' ? 'roto' : 'dudoso', detalle: causa };
    }
  }
}

const enlaces = recogerEnlaces();
const deWikipedia = [...enlaces.keys()].filter((u) => new URL(u).host.endsWith('wikipedia.org'));
const resto = [...enlaces.entries()].filter(([u]) => !deWikipedia.includes(u));

const resultados: Resultado[] = [];
const fallos = await comprobarWikipedia(deWikipedia);
for (const url of deWikipedia) {
  const fallo = fallos.get(url);
  const estado = !fallo ? 'vivo' : fallo.startsWith('la API') ? 'dudoso' : 'roto';
  resultados.push({ url, ids: enlaces.get(url)!, estado, detalle: fallo ?? '200' });
}
const cola = [...resto];
await Promise.all(
  Array.from({ length: A_LA_VEZ }, async () => {
    for (let siguiente = cola.shift(); siguiente; siguiente = cola.shift()) {
      resultados.push(await comprobar(...siguiente));
    }
  }),
);

const de = (estado: Resultado['estado']) => resultados.filter((r) => r.estado === estado);
const lineas = (lista: Resultado[]) => lista.map((r) => `${r.detalle} ${r.ids.join(', ')} ${r.url}`);
const resumen = `${resultados.length} enlaces: ${de('vivo').length} vivos, ${de('roto').length} rotos, ${de('dudoso').length} por mirar a mano`;

console.log([resumen, '', 'ROTOS', ...lineas(de('roto')), '', 'POR MIRAR', ...lineas(de('dudoso'))].join('\n'));

if (process.env.GITHUB_ACTIONS) {
  const anotar = (nivel: string, titulo: string, lista: Resultado[]) => {
    const trozos = lineas(lista);
    for (let i = 0; i < trozos.length; i += 30) {
      console.log(`::${nivel} title=${titulo}::${trozos.slice(i, i + 30).join('%0A')}`);
    }
  };
  console.log(`::notice title=Enlaces::${resumen}`);
  anotar('warning', 'Rotos', de('roto'));
  anotar('notice', 'Por mirar a mano', de('dudoso'));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const tabla = (l: Resultado[]) => l.map((r) => `| ${r.detalle} | ${r.ids.join(', ')} | ${r.url} |`).join('\n');
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `## ${resumen}\n\n### Rotos\n\n| | Ficha | Enlace |\n| --- | --- | --- |\n${tabla(de('roto'))}\n\n### Por mirar a mano\n\n| | Ficha | Enlace |\n| --- | --- | --- |\n${tabla(de('dudoso'))}\n`,
    );
  }
}

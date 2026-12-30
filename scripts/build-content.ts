/**
 * Compila el contenido revisado (YAML) al JSON que consume la PWA.
 *
 *   content/fechas/*.yaml     una ficha por fichero
 *   content/contexto/*.yaml   una lista de eventos de contexto por fichero
 *   content/entidades.yaml    lista de entidades políticas
 *   content/tramos.yaml       cortes de los tramos
 *
 * Si algo incumple el esquema o las invariantes, no se escribe nada y el
 * proceso termina con error: es la puerta que impide publicar contenido roto.
 */
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { compararFechas } from '../src/domain/fechas';
import { REGIONES } from '../src/domain/esquema';
import { cobertura, etiquetaTramo, tramosDesdeCortes, type Cortes } from '../src/domain/tramos';
import { nombresDeMapaDesconocidos } from '../src/domain/fronteras';
import { validarAtlas } from '../src/domain/validacion';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dirContenido = join(raiz, 'content');
const salida = join(raiz, 'src', 'generated', 'atlas.json');

function ficherosYaml(dir: string): string[] {
  return readdirSync(dir)
    .filter((f) => /\.ya?ml$/.test(f))
    .sort()
    .map((f) => join(dir, f));
}

function leer(ruta: string): unknown {
  try {
    return parse(readFileSync(ruta, 'utf8'));
  } catch (e) {
    console.error(`✗ ${ruta}: YAML ilegible: ${(e as Error).message}`);
    process.exit(1);
  }
}

const fichas = ficherosYaml(join(dirContenido, 'fechas')).map(leer);
const contexto = ficherosYaml(join(dirContenido, 'contexto')).flatMap((ruta) => {
  const lista = leer(ruta);
  if (!Array.isArray(lista)) {
    console.error(`✗ ${ruta}: debe contener una lista de eventos`);
    process.exit(1);
  }
  return lista;
});
const entidades = leer(join(dirContenido, 'entidades.yaml'));


let tramos: unknown = [];
try {
  const { cortes } = leer(join(dirContenido, 'tramos.yaml')) as { cortes: Cortes };
  tramos = tramosDesdeCortes(cortes);
} catch (e) {
  console.error(`✗ content/tramos.yaml: ${(e as Error).message}`);
  process.exit(1);
}

// Fotos de fronteras disponibles: una por fichero y<año>.json.
const fronteras = readdirSync(join(raiz, 'public', 'fronteras'))
  .map((f) => f.match(/^y(-?\d+)\.json$/)?.[1])
  .filter((a): a is string => a !== undefined)
  .map(Number)
  .sort((a, b) => a - b);

const resultado = validarAtlas({ tramos, fronteras, fichas, contexto, entidades });

if (!resultado.ok) {
  console.error(`✗ Contenido no válido (${resultado.errores.length}):`);
  for (const e of resultado.errores) console.error(`  - ${e}`);
  process.exit(1);
}

// Los nombres de `mapa` tienen que existir en alguna foto de fronteras.
const nombresEnFotos = new Set<string>();
for (const año of fronteras) {
  const foto = JSON.parse(readFileSync(join(raiz, 'public', 'fronteras', `y${año}.json`), 'utf8')) as {
    features: { properties: { n?: string; s?: string } }[];
  };
  for (const f of foto.features) {
    if (f.properties.n) nombresEnFotos.add(f.properties.n);
    if (f.properties.s) nombresEnFotos.add(f.properties.s);
  }
}
const desconocidos = nombresDeMapaDesconocidos(resultado.atlas.entidades, nombresEnFotos);
if (desconocidos.length > 0) {
  console.error(`✗ Contenido no válido (${desconocidos.length}):`);
  for (const e of desconocidos) console.error(`  - ${e}`);
  process.exit(1);
}

// Orden determinista: el mismo contenido produce siempre el mismo JSON.
const atlas = resultado.atlas;
atlas.fichas.sort((a, b) => compararFechas(a.fecha, b.fecha) || a.id.localeCompare(b.id));
atlas.contexto.sort((a, b) => compararFechas(a.fecha, b.fecha) || a.id.localeCompare(b.id));
atlas.entidades.sort((a, b) => a.desde - b.desde || a.nombre.localeCompare(b.nombre));

mkdirSync(dirname(salida), { recursive: true });
writeFileSync(salida, JSON.stringify(atlas, null, 2) + '\n');
// Plan editorial: qué hay en cada celda tramo × región.
const celdas = cobertura(atlas, REGIONES);
const tramosConContenido = [...new Set(celdas.map((c) => c.tramo))];
const filas = tramosConContenido.map((t) => {
  const delTramo = celdas.filter((c) => c.tramo === t);
  const llenas = delTramo.filter((c) => c.fichas + c.contexto > 0);
  const vacias = delTramo.filter((c) => c.fichas + c.contexto === 0).map((c) => c.region);
  return {
    tramo: etiquetaTramo(t),
    fichas: delTramo.reduce((n, c) => n + c.fichas, 0),
    contexto: delTramo.reduce((n, c) => n + c.contexto, 0),
    regiones: `${llenas.length}/${REGIONES.length}`,
    vacias,
  };
});
console.log('\nCobertura por tramo (fichas · contexto · regiones con contenido):');
for (const f of filas) console.log(`  ${f.tramo.padEnd(16)} ${String(f.fichas).padStart(2)} · ${String(f.contexto).padStart(2)} · ${f.regiones}`);

// En GitHub Actions, la misma tabla aparece en el resumen de la ejecución.
if (process.env.GITHUB_STEP_SUMMARY) {
  const md = [
    '### Cobertura por tramo',
    '',
    '| Tramo | Fichas | Contexto | Regiones | Sin contenido |',
    '| --- | ---: | ---: | ---: | --- |',
    ...filas.map((f) => `| ${f.tramo} | ${f.fichas} | ${f.contexto} | ${f.regiones} | ${f.vacias.join(', ') || '—'} |`),
    '',
  ].join('\n');
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
}

console.log(
  `\n✓ ${atlas.tramos.length} tramos, ${atlas.fronteras.length} fotos de fronteras, ${atlas.fichas.length} fichas, ${atlas.contexto.length} eventos de contexto, ${atlas.entidades.length} entidades → src/generated/atlas.json`,
);

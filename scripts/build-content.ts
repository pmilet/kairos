/**
 * Compila el contenido revisado (YAML) al JSON que consume la PWA.
 *
 *   content/fechas/*.yaml     una ficha por fichero
 *   content/contexto/*.yaml   una lista de eventos de contexto por fichero
 *   content/entidades.yaml    lista de entidades políticas
 *
 * Si algo incumple el esquema o las invariantes, no se escribe nada y el
 * proceso termina con error: es la puerta que impide publicar contenido roto.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { compararFechas } from '../src/domain/fechas';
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

const resultado = validarAtlas({ fichas, contexto, entidades });

if (!resultado.ok) {
  console.error(`✗ Contenido no válido (${resultado.errores.length}):`);
  for (const e of resultado.errores) console.error(`  - ${e}`);
  process.exit(1);
}

// Orden determinista: el mismo contenido produce siempre el mismo JSON.
const atlas = resultado.atlas;
atlas.fichas.sort((a, b) => compararFechas(a.fecha, b.fecha) || a.id.localeCompare(b.id));
atlas.contexto.sort((a, b) => compararFechas(a.fecha, b.fecha) || a.id.localeCompare(b.id));
atlas.entidades.sort((a, b) => a.desde - b.desde || a.nombre.localeCompare(b.nombre));

mkdirSync(dirname(salida), { recursive: true });
writeFileSync(salida, JSON.stringify(atlas, null, 2) + '\n');
console.log(
  `✓ ${atlas.fichas.length} fichas, ${atlas.contexto.length} eventos de contexto, ${atlas.entidades.length} entidades → src/generated/atlas.json`,
);

/**
 * Genera las fronteras históricas que dibuja el mapa.
 *
 *   node scripts/build-fronteras.mjs <ruta a una copia de historical-basemaps>
 *
 * Fuente: https://github.com/aourednik/historical-basemaps (GPL-3.0).
 * Cada fichero world_<año>.geojson es una foto del mundo en ese año. Aquí se
 * simplifican para un mapa de móvil y se guardan en public/fronteras/ con el
 * año astronómico en el nombre (world_bc500 → y-499.json).
 *
 * No forma parte del build normal: se ejecuta a mano cuando cambia la fuente
 * y su resultado se guarda en el repositorio.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const origen = process.argv[2];
if (!origen) {
  console.error('Uso: node scripts/build-fronteras.mjs <ruta a historical-basemaps>');
  process.exit(1);
}

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'public', 'fronteras');
const mapshaper = join(raiz, 'node_modules', '.bin', 'mapshaper');
const PRIMER_AÑO = -7999; // el primer tramo empieza en 8000 a. C.

/** world_bc500.geojson → -499 · world_1492.geojson → 1492 */
function añoDe(fichero) {
  const m = fichero.match(/^world_(bc)?(\d+)\.geojson$/);
  if (!m) return null;
  return m[1] ? 1 - Number(m[2]) : Number(m[2]);
}

rmSync(destino, { recursive: true, force: true });
mkdirSync(destino, { recursive: true });

const fotos = readdirSync(join(origen, 'geojson'))
  .map((f) => ({ fichero: f, año: añoDe(f) }))
  .filter((f) => f.año !== null && f.año >= PRIMER_AÑO)
  .sort((a, b) => a.año - b.año);

for (const { fichero, año } of fotos) {
  const salida = join(destino, `y${año}.json`);
  execFileSync(
    mapshaper,
    [
      '-i', join(origen, 'geojson', fichero),
      // Los territorios sin nombre son zonas sin entidad política reconocida.
      '-filter', 'NAME != null',
      // n: nombre · s: de quién depende, si no es él mismo · p: precisión de la frontera (1–3)
      '-each', 'n = NAME, s = (SUBJECTO && SUBJECTO != NAME ? SUBJECTO : undefined), p = BORDERPRECISION || 1',
      '-filter-fields', 'n,s,p',
      '-simplify', '5%', 'keep-shapes',
      '-o', 'precision=0.01', 'format=geojson', salida,
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] },
  );
  const n = JSON.parse(readFileSync(salida, 'utf8')).features.length;
  console.log(`y${año}.json  ${String(n).padStart(4)} territorios`);
}

let commit = 'desconocido';
try {
  commit = execFileSync('git', ['-C', origen, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
} catch {
  // La copia puede no ser un repositorio git.
}

writeFileSync(
  join(destino, 'FUENTE.md'),
  `# Fronteras históricas

Ficheros derivados de [historical-basemaps](https://github.com/aourednik/historical-basemaps),
de André Ourednik y colaboradores, publicado bajo licencia GPL-3.0.

- Versión de la fuente: commit \`${commit}\`
- Transformación: \`scripts/build-fronteras.mjs\` (se descartan los territorios sin nombre,
  se simplifican las geometrías al 5 % y se redondean las coordenadas a 0,01°)
- Fotos: ${fotos.length}, de ${fotos[0].año} a ${fotos.at(-1).año} en años astronómicos

Cada fichero es una foto del mundo en un año, no una serie continua. La precisión de las
fronteras es de escala mundial o continental y la mayoría de las anteriores a la Edad
Moderna son aproximadas (campo \`p\`: 1 aproximada, 2 moderada, 3 fijada por derecho
internacional).

Estos ficheros se distribuyen bajo la misma licencia GPL-3.0.
`,
);
console.log(`\n✓ ${fotos.length} fotos en public/fronteras/ (fuente: ${commit.slice(0, 7)})`);

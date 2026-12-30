/**
 * Fronteras históricas: fotos del mundo en años concretos. No son una serie
 * continua, así que cada consulta usa la última foto anterior y lo dice.
 */

export type Anillo = [number, number][];
export type Poligono = Anillo[]; // el primero es el contorno; el resto, huecos

export interface Territorio {
  nombre: string;
  /** De quién depende, si no es soberano. */
  dependeDe?: string;
  /** 1: frontera aproximada · 2: moderadamente precisa · 3: fijada por derecho internacional. */
  precision: 1 | 2 | 3;
  poligonos: Poligono[];
  /** Caja envolvente [lonMin, latMin, lonMax, latMax]. */
  caja: [number, number, number, number];
}

/**
 * La foto que corresponde a un año: la última que no es posterior a él.
 * Unas fronteras atrasadas son solo viejas; unas adelantadas enseñarían
 * estados que aún no existían. Antes de la primera foto se usa la primera.
 */
export function fotoPara(disponibles: readonly number[], año: number): number | undefined {
  if (disponibles.length === 0) return undefined;
  const ordenadas = [...disponibles].sort((x, y) => x - y);
  let elegida = ordenadas[0];
  for (const foto of ordenadas) {
    if (foto <= año) elegida = foto;
  }
  return elegida;
}

interface FeatureCruda {
  properties: { n?: string; s?: string; p?: number } | null;
  geometry: { type: string; coordinates: unknown } | null;
}

/** Lee un fichero de public/fronteras/ y lo normaliza a territorios. */
export function territoriosDesdeGeoJson(geojson: { features: FeatureCruda[] }): Territorio[] {
  const territorios: Territorio[] = [];
  for (const f of geojson.features) {
    if (!f.geometry || !f.properties?.n) continue;
    const poligonos: Poligono[] =
      f.geometry.type === 'Polygon'
        ? [f.geometry.coordinates as Poligono]
        : f.geometry.type === 'MultiPolygon'
          ? (f.geometry.coordinates as Poligono[])
          : [];
    if (poligonos.length === 0) continue;

    const caja: Territorio['caja'] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const poligono of poligonos) {
      for (const [lon, lat] of poligono[0] ?? []) {
        if (lon < caja[0]) caja[0] = lon;
        if (lat < caja[1]) caja[1] = lat;
        if (lon > caja[2]) caja[2] = lon;
        if (lat > caja[3]) caja[3] = lat;
      }
    }
    const p = f.properties.p;
    territorios.push({
      nombre: f.properties.n,
      dependeDe: f.properties.s || undefined,
      precision: p === 2 || p === 3 ? p : 1,
      poligonos,
      caja,
    });
  }
  return territorios;
}

function dentroDelAnillo(anillo: Anillo, lon: number, lat: number): boolean {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i];
    const [xj, yj] = anillo[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

/** Un punto está en el territorio si cae en algún contorno y fuera de sus huecos. */
export function contienePunto(t: Territorio, lon: number, lat: number): boolean {
  if (lon < t.caja[0] || lon > t.caja[2] || lat < t.caja[1] || lat > t.caja[3]) return false;
  return t.poligonos.some(
    ([contorno, ...huecos]) =>
      contorno !== undefined &&
      dentroDelAnillo(contorno, lon, lat) &&
      !huecos.some((h) => dentroDelAnillo(h, lon, lat)),
  );
}

/**
 * El territorio que hay en un punto. Si varios se solapan (un enclave dentro
 * de un imperio), gana el de menor extensión.
 */
export function territorioEn(territorios: readonly Territorio[], lon: number, lat: number): Territorio | undefined {
  const area = (t: Territorio) => (t.caja[2] - t.caja[0]) * (t.caja[3] - t.caja[1]);
  return territorios
    .filter((t) => contienePunto(t, lon, lat))
    .sort((a, b) => area(a) - area(b))[0];
}

/** Lo mínimo que hace falta de una entidad para situarla en el mapa. */
export interface EntidadEnMapa {
  nombre: string;
  mapa?: string[];
}

export interface TerritorioAsignado {
  territorio: Territorio;
  entidad: string;
  /** true si el territorio es de la entidad; false si solo depende de ella. */
  propio: boolean;
}

/**
 * Reparte los territorios de una foto entre las entidades dadas. Un territorio
 * es de las entidades que lo nombran en su `mapa`; si ninguna lo nombra, de las
 * que nombran a su señor. Dos entidades pueden compartir territorio (la colonia
 * y el estado que la sucede el mismo año). Los territorios que no corresponden
 * a ninguna entidad no se devuelven: el mapa solo representa las mencionadas.
 */
export function asignarTerritorios(
  territorios: readonly Territorio[],
  entidades: readonly EntidadEnMapa[],
): TerritorioAsignado[] {
  const porNombre = new Map<string, string[]>();
  for (const e of entidades) {
    for (const nombre of e.mapa ?? []) {
      const dueñas = porNombre.get(nombre) ?? [];
      if (!dueñas.includes(e.nombre)) dueñas.push(e.nombre);
      porNombre.set(nombre, dueñas);
    }
  }
  const asignados: TerritorioAsignado[] = [];
  for (const territorio of territorios) {
    const directas = porNombre.get(territorio.nombre);
    if (directas) {
      for (const entidad of directas) asignados.push({ territorio, entidad, propio: true });
      continue;
    }
    const porSeñor = territorio.dependeDe ? porNombre.get(territorio.dependeDe) : undefined;
    for (const entidad of porSeñor ?? []) asignados.push({ territorio, entidad, propio: false });
  }
  return asignados;
}

/**
 * Nombres de `mapa` que no aparecen en ninguna foto: casi siempre, una errata.
 * `conocidos` son todos los nombres de territorios y de señores de la fuente.
 */
export function nombresDeMapaDesconocidos(
  entidades: readonly EntidadEnMapa[],
  conocidos: ReadonlySet<string>,
): string[] {
  const errores: string[] = [];
  for (const e of entidades) {
    for (const nombre of e.mapa ?? []) {
      if (!conocidos.has(nombre)) {
        errores.push(`entidad «${e.nombre}»: «${nombre}» no aparece en ninguna foto de fronteras`);
      }
    }
  }
  return errores;
}

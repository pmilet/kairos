import type { Atlas, Tramo } from './esquema';
import { etiquetaAño } from './fechas';
import { eventosDe, type Evento } from './consultas';
import { compararFechas } from './fechas';

export const ORIGENES = ['aproximado', 'asimov', 'propio'] as const;
export type Origen = (typeof ORIGENES)[number];

export interface Cortes {
  aproximados: number[];
  asimov: number[];
  propios: number[];
}

/**
 * Convierte las listas de cortes en tramos contiguos [desde, hasta).
 * El último corte de todos cierra el último tramo y no abre ninguno.
 * Lanza un error si los cortes no son estrictamente crecientes.
 */
export function tramosDesdeCortes(cortes: Cortes): Tramo[] {
  const marcados: { año: number; origen: Origen }[] = [
    ...cortes.aproximados.map((año) => ({ año, origen: 'aproximado' as const })),
    ...cortes.asimov.map((año) => ({ año, origen: 'asimov' as const })),
    ...cortes.propios.map((año) => ({ año, origen: 'propio' as const })),
  ];
  for (let i = 1; i < marcados.length; i++) {
    if (marcados[i].año <= marcados[i - 1].año) {
      throw new Error(
        `los cortes deben ser crecientes: ${marcados[i].año} va después de ${marcados[i - 1].año}`,
      );
    }
  }
  return marcados.slice(0, -1).map((c, i) => ({
    desde: c.año,
    hasta: marcados[i + 1].año,
    origen: c.origen,
  }));
}

/** El tramo al que pertenece un año, o undefined si queda fuera de la división. */
export function tramoDe(atlas: Pick<Atlas, 'tramos'>, año: number): Tramo | undefined {
  return atlas.tramos.find((t) => t.desde <= año && año < t.hasta);
}

/** Las ventanas de un tramo de medio siglo o menos, en años a cada lado. */
export const VENTANAS_BASE = [5, 10, 25] as const;
/** Cuál de las tres ventanas está elegida: corta, media o larga. */
export type NivelVentana = 0 | 1 | 2;

/**
 * Las tres ventanas que corresponden a un año. En los tramos de medio siglo o
 * menos son ±5, ±10 y ±25 años; en los más largos crecen en proporción a su
 * duración, porque allí los eventos distan siglos o milenios: ±10, ±20 y ±50
 * en un tramo de un siglo, ±100, ±200 y ±500 en uno de un milenio.
 */
export function ventanasPara(atlas: Pick<Atlas, 'tramos'>, año: number): [number, number, number] {
  const tramo = tramoDe(atlas, año);
  const escala = tramo ? Math.max(1, (tramo.hasta - tramo.desde) / 50) : 1;
  return [VENTANAS_BASE[0] * escala, VENTANAS_BASE[1] * escala, VENTANAS_BASE[2] * escala];
}

/** «1450–1500», «600–550 a. C.», «50 a. C.–1 d. C.». */
export function etiquetaTramo(t: Tramo): string {
  if (t.hasta <= 1) return `${1 - t.desde}–${1 - t.hasta} a. C.`.replace('–0 a. C.', '–1 a. C.');
  if (t.desde <= 0) return `${etiquetaAño(t.desde)}–${t.hasta} d. C.`;
  return `${t.desde}–${t.hasta}`;
}

/** Todo lo que ocurre dentro de un tramo, en orden cronológico. */
export function eventosDelTramo(atlas: Atlas, t: Tramo): Evento[] {
  return eventosDe(atlas)
    .filter((e) => t.desde <= e.fecha.año && e.fecha.año < t.hasta)
    .sort(
      (a, b) =>
        compararFechas(a.fecha, b.fecha) ||
        Number(b.esFicha) - Number(a.esFicha) ||
        a.id.localeCompare(b.id),
    );
}

/**
 * Agrupa por región, que es como se lee un tramo. Las regiones salen en el
 * orden de la lista cerrada; dentro de cada una se conserva el orden recibido.
 */
export function porRegion(eventos: Evento[], orden: readonly string[]): { region: string; eventos: Evento[] }[] {
  const grupos = new Map<string, Evento[]>();
  for (const e of eventos) {
    const lista = grupos.get(e.region);
    if (lista) lista.push(e);
    else grupos.set(e.region, [e]);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => orden.indexOf(a) - orden.indexOf(b))
    .map(([region, lista]) => ({ region, eventos: lista }));
}

export interface CeldaCobertura {
  tramo: Tramo;
  region: string;
  fichas: number;
  contexto: number;
}

/**
 * Plan editorial: cuántas fichas y eventos de contexto hay en cada celda
 * tramo × región. Solo devuelve los tramos que tienen algo.
 */
export function cobertura(atlas: Atlas, regiones: readonly string[]): CeldaCobertura[] {
  const celdas: CeldaCobertura[] = [];
  for (const tramo of atlas.tramos) {
    const eventos = eventosDelTramo(atlas, tramo);
    if (eventos.length === 0) continue;
    for (const region of regiones) {
      const deRegion = eventos.filter((e) => e.region === region);
      celdas.push({
        tramo,
        region,
        fichas: deRegion.filter((e) => e.esFicha).length,
        contexto: deRegion.filter((e) => !e.esFicha).length,
      });
    }
  }
  return celdas;
}

import type { Atlas, EntidadPolitica, FechaHistorica, Ficha } from './esquema';
import { compararFechas } from './fechas';

/** Vista común de fichas y eventos de contexto para la sincronía y el mapa. */
export interface Evento {
  id: string;
  fecha: FechaHistorica;
  titulo: string;
  rotulo?: string;
  region: string;
  lat: number;
  lon: number;
  esFicha: boolean;
  fuente?: string;
}

export const VENTANAS = [5, 10, 25] as const;
export type Ventana = (typeof VENTANAS)[number];

export function eventosDe(atlas: Atlas): Evento[] {
  return [
    ...atlas.fichas.map((f) => ({
      id: f.id,
      fecha: f.fecha,
      titulo: f.titulo,
      rotulo: f.rotulo,
      region: f.region,
      lat: f.lugar.lat,
      lon: f.lugar.lon,
      esFicha: true,
    })),
    ...atlas.contexto.map((c) => ({
      id: c.id,
      fecha: c.fecha,
      titulo: c.titulo,
      region: c.region,
      lat: c.lat,
      lon: c.lon,
      esFicha: false,
      fuente: c.fuente,
    })),
  ];
}

/**
 * Sincronía: todo lo que ocurre a ±ventana años del año consultado, en orden
 * cronológico. A igual fecha, las fichas van antes que el contexto.
 * Es una proyección calculada; no se persiste.
 */
export function sincronia(atlas: Atlas, año: number, ventana: number): Evento[] {
  return eventosDe(atlas)
    .filter((e) => Math.abs(e.fecha.año - año) <= ventana)
    .sort(
      (a, b) =>
        compararFechas(a.fecha, b.fecha) ||
        Number(b.esFicha) - Number(a.esFicha) ||
        a.id.localeCompare(b.id),
    );
}

export function fichasDe(atlas: Atlas, año: number): Ficha[] {
  return atlas.fichas
    .filter((f) => f.fecha.año === año)
    .sort((a, b) => compararFechas(a.fecha, b.fecha) || a.id.localeCompare(b.id));
}

/** La ficha más próxima en el tiempo; a igual distancia, la anterior. */
export function fichaMasCercana(atlas: Atlas, año: number): Ficha | undefined {
  return [...atlas.fichas].sort(
    (a, b) =>
      Math.abs(a.fecha.año - año) - Math.abs(b.fecha.año - año) ||
      a.fecha.año - b.fecha.año ||
      a.id.localeCompare(b.id),
  )[0];
}

/**
 * Entidades cuya vigencia [desde, hasta] incluye el año, de la más antigua a
 * la más reciente. Una entidad sin `hasta` sigue vigente.
 */
export function entidadesVigentes(atlas: Atlas, año: number): EntidadPolitica[] {
  return atlas.entidades
    .filter((e) => e.desde <= año && (e.hasta === undefined || año <= e.hasta))
    .sort((a, b) => a.desde - b.desde || a.nombre.localeCompare(b.nombre));
}

export function eventoPorId(atlas: Atlas, id: string): Evento | undefined {
  return eventosDe(atlas).find((e) => e.id === id);
}

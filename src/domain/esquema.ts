import { z } from 'zod';

/**
 * Esquema del contenido publicado. Es el contrato entre el contexto de
 * autoría (YAML revisado en el repo) y el de consulta (la PWA).
 *
 * Los años son enteros astronómicos: el 1 a. C. es 0 y el 44 a. C. es -43.
 */

const slug = z
  .string()
  .regex(/^-?[a-z0-9]+(-[a-z0-9]+)*$/, 'el id debe ser un slug en minúsculas, p. ej. 751-talas');

const año = z.number().int().min(-20000).max(3000);

export const PRECISIONES = ['dia', 'mes', 'año', 'circa'] as const;

export const esquemaFecha = z.strictObject({
  año,
  mes: z.number().int().min(1).max(12).optional(),
  dia: z.number().int().min(1).max(31).optional(),
  precision: z.enum(PRECISIONES),
});

const lat = z.number().min(-90).max(90);
const lon = z.number().min(-180).max(180);
const url = z.string().regex(/^https:\/\/\S+$/, 'la URL debe empezar por https://');

export const TIPOS_LECTURA = ['fuente', 'historiografía'] as const;

/**
 * Adónde lleva el enlace de una lectura:
 * «directo» = abre la propia obra o el documento, entero o en parte;
 * «indirecto» = abre una reseña, un resumen o a un tercero que la cita.
 */
export const ACCESOS = ['directo', 'indirecto'] as const;

export const esquemaLectura = z.strictObject({
  tipo: z.enum(TIPOS_LECTURA),
  autor: z.string().min(1),
  obra: z.string().min(1),
  ref: z.string().min(1).optional(),
  tesis: z.string().min(1),
  url: url.optional(),
  /** Obligatorio si hay `url` y prohibido si no la hay; lo comprueba la validación. */
  acceso: z.enum(ACCESOS).optional(),
});

/**
 * El tipo dice qué es el evento relacionado respecto de la ficha:
 * «causa» = el otro evento contribuye a explicar esta fecha;
 * «consecuencia» = el otro evento se sigue de esta fecha.
 */
export const TIPOS_RELACION = ['causa', 'consecuencia', 'contrapunto', 'contexto'] as const;

export const esquemaRelacion = z.strictObject({
  tipo: z.enum(TIPOS_RELACION),
  id: slug,
  nota: z.string().min(1).optional(),
});

/**
 * Lista cerrada de regiones. Es el segundo eje del plan editorial: dentro de
 * cada tramo, el mundo se recorre región por región, en este orden.
 */
export const REGIONES = [
  'Iberia',
  'Europa',
  'Europa oriental',
  'Bizancio',
  'Oriente Próximo',
  'Islam',
  'África',
  'Asia central',
  'Asia del Sur',
  'Tíbet',
  'China',
  'Corea',
  'Sudeste asiático',
  'Japón',
  'América del Norte',
  'Mesoamérica',
  'Caribe',
  'Andes',
  'América del Sur',
  'Oceanía',
] as const;

const region = z.enum(REGIONES);

export const esquemaFicha = z.strictObject({
  id: slug,
  titulo: z.string().min(1),
  /** Nombre corto para rotular la ficha en el mapa. Si falta, se deriva del título. */
  rotulo: z.string().min(1).max(18).optional(),
  fecha: esquemaFecha,
  notaFecha: z.string().min(1).optional(),
  lugar: z.strictObject({ nombre: z.string().min(1), lat, lon }),
  region,
  quePaso: z.string().min(1),
  porQueEsFecha: z.string().min(1),
  lecturas: z.array(esquemaLectura),
  relaciones: z.array(esquemaRelacion).default([]),
});

export const esquemaEventoContexto = z.strictObject({
  id: slug,
  fecha: esquemaFecha,
  titulo: z.string().min(1),
  region,
  lat,
  lon,
  fuente: url,
});

export const esquemaEntidad = z.strictObject({
  nombre: z.string().min(1),
  /** Región con la que se lee la entidad; es la misma lista cerrada de los eventos. */
  region: z.enum(REGIONES),
  desde: año,
  /** Sin `hasta`, la entidad sigue vigente hoy. */
  hasta: año.optional(),
  /**
   * Nombres que la fuente de fronteras da al territorio de la entidad en las
   * distintas fotos. Sin `mapa`, la entidad no se dibuja.
   */
  mapa: z.array(z.string().min(1)).min(1).optional(),
});

export const esquemaTramo = z.strictObject({
  desde: año,
  hasta: año,
  origen: z.enum(['aproximado', 'asimov', 'propio']),
});

export const esquemaAtlas = z.strictObject({
  tramos: z.array(esquemaTramo),
  /** Años (astronómicos) para los que hay una foto de fronteras en public/fronteras/. */
  fronteras: z.array(año),
  fichas: z.array(esquemaFicha),
  contexto: z.array(esquemaEventoContexto),
  entidades: z.array(esquemaEntidad),
});

export type Precision = (typeof PRECISIONES)[number];
export type FechaHistorica = z.infer<typeof esquemaFecha>;
export type Lectura = z.infer<typeof esquemaLectura>;
export type TipoRelacion = (typeof TIPOS_RELACION)[number];
export type Relacion = z.infer<typeof esquemaRelacion>;
export type Ficha = z.infer<typeof esquemaFicha>;
export type EventoContexto = z.infer<typeof esquemaEventoContexto>;
export type EntidadPolitica = z.infer<typeof esquemaEntidad>;
export type Region = (typeof REGIONES)[number];
export type Tramo = z.infer<typeof esquemaTramo>;
export type Atlas = z.infer<typeof esquemaAtlas>;

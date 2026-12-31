import type { FechaHistorica, Precision } from './esquema';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export const ETIQUETA_PRECISION: Record<Precision, string> = {
  dia: 'día',
  mes: 'mes',
  año: 'año',
  circa: 'aproximada',
};

/** Años que se pueden consultar: desde donde empieza el primer tramo. */
const AÑO_MINIMO = -19999;
const AÑO_MAXIMO = 9999;

/**
 * Interpreta lo que se escribe en el buscador y devuelve el año astronómico.
 * «751» → 751 · «44 a. C.» → -43 · «-43» → -43. Devuelve null si no es un año.
 */
export function interpretarAño(texto: string): number | null {
  const limpio = texto.trim().toLowerCase().replace(/\s+/g, ' ');
  const m = limpio.match(/^(-?\d{1,5})\s*(a\.? ?c\.?|ac|bc|bce|d\.? ?c\.?|dc|ad|ce)?$/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  const era = m[2] ?? '';
  const antesDeCristo = /^(a|bc)/.test(era);
  if (antesDeCristo) {
    if (n <= 0) return null;
    return enRango(1 - n);
  }
  if (era && n <= 0) return null;
  return enRango(n);
}

function enRango(año: number): number | null {
  return año >= AÑO_MINIMO && año <= AÑO_MAXIMO ? año : null;
}

export function eraDe(año: number): 'a. C.' | 'd. C.' {
  return año <= 0 ? 'a. C.' : 'd. C.';
}

/** Número que se muestra: el año astronómico -43 se lee «44». */
export function numeroDeAño(año: number): number {
  return año <= 0 ? 1 - año : año;
}

export function etiquetaAño(año: number): string {
  return año <= 0 ? `${1 - año} a. C.` : `${año}`;
}

export function etiquetaFecha(f: FechaHistorica): string {
  const a = etiquetaAño(f.año);
  if (f.precision === 'dia' && f.mes && f.dia) return `${f.dia} ${MESES[f.mes - 1]} ${a}`;
  if (f.precision === 'mes' && f.mes) return `${MESES[f.mes - 1]} ${a}`;
  if (f.precision === 'circa') return `c. ${a}`;
  return a;
}

/**
 * Invariantes de una fecha: la precisión declarada tiene que corresponderse
 * con los campos presentes. Devuelve los incumplimientos, vacío si es válida.
 */
export function incoherenciasDeFecha(f: FechaHistorica): string[] {
  const errores: string[] = [];
  if (f.dia !== undefined && f.mes === undefined) errores.push('tiene día pero no mes');
  if (f.precision === 'dia' && (f.mes === undefined || f.dia === undefined)) {
    errores.push('la precisión «dia» exige mes y día');
  }
  if (f.precision === 'mes' && f.mes === undefined) errores.push('la precisión «mes» exige mes');
  if (f.precision === 'mes' && f.dia !== undefined) errores.push('la precisión «mes» no admite día');
  if ((f.precision === 'año' || f.precision === 'circa') && (f.mes !== undefined || f.dia !== undefined)) {
    errores.push(`la precisión «${f.precision}» no admite mes ni día`);
  }
  if (f.mes !== undefined && f.dia !== undefined && f.dia > DIAS_MES[f.mes - 1]) {
    errores.push(`el mes ${f.mes} no tiene día ${f.dia}`);
  }
  return errores;
}

/** Orden cronológico estable: año, mes, día; lo menos preciso va antes. */
export function compararFechas(a: FechaHistorica, b: FechaHistorica): number {
  return a.año - b.año || (a.mes ?? 0) - (b.mes ?? 0) || (a.dia ?? 0) - (b.dia ?? 0);
}

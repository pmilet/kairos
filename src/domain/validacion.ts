import { esquemaAtlas, type Atlas, type FechaHistorica } from './esquema';
import { incoherenciasDeFecha } from './fechas';

export type ResultadoValidacion =
  | { ok: true; atlas: Atlas }
  | { ok: false; errores: string[] };

/**
 * Valida el contenido completo: primero el esquema y después las invariantes
 * que cruzan piezas. El build no publica nada si hay un solo error.
 */
export function validarAtlas(crudo: unknown): ResultadoValidacion {
  const analizado = esquemaAtlas.safeParse(crudo);
  if (!analizado.success) {
    return {
      ok: false,
      errores: analizado.error.issues.map(
        (i) => `esquema: ${i.path.join('.') || '(raíz)'}: ${i.message}`,
      ),
    };
  }

  const atlas = analizado.data;
  const errores: string[] = [];

  // Ids únicos en todo el atlas: las relaciones apuntan a fichas y a contexto por igual.
  const fechaPorId = new Map<string, FechaHistorica>();
  for (const e of [...atlas.fichas, ...atlas.contexto]) {
    if (fechaPorId.has(e.id)) errores.push(`${e.id}: id duplicado`);
    fechaPorId.set(e.id, e.fecha);
  }

  for (const e of [...atlas.fichas, ...atlas.contexto]) {
    for (const problema of incoherenciasDeFecha(e.fecha)) errores.push(`${e.id}: fecha: ${problema}`);
  }

  for (const f of atlas.fichas) {
    // Una fecha sin lecturas es un hecho, no una fecha: es la invariante central del agregado.
    if (f.lecturas.length === 0) errores.push(`${f.id}: necesita al menos una lectura`);
    else if (!f.lecturas.some((l) => l.url)) {
      errores.push(`${f.id}: al menos una lectura debe enlazar su fuente (url)`);
    }

    for (const l of f.lecturas) {
      if (l.url && !l.acceso) errores.push(`${f.id}: la lectura de ${l.autor} enlaza sin decir si el acceso es directo o indirecto`);
      if (!l.url && l.acceso) errores.push(`${f.id}: la lectura de ${l.autor} declara acceso sin enlace`);
    }

    const vistos = new Set<string>();
    for (const r of f.relaciones) {
      if (r.id === f.id) {
        errores.push(`${f.id}: no puede relacionarse consigo misma`);
        continue;
      }
      if (vistos.has(r.id)) errores.push(`${f.id}: relación repetida con ${r.id}`);
      vistos.add(r.id);

      const otra = fechaPorId.get(r.id);
      if (!otra) {
        errores.push(`${f.id}: la relación apunta a ${r.id}, que no existe`);
        continue;
      }
      if (r.tipo === 'causa' && otra.año > f.fecha.año) {
        errores.push(`${f.id}: ${r.id} es posterior y no puede ser causa`);
      }
      if (r.tipo === 'consecuencia' && otra.año < f.fecha.año) {
        errores.push(`${f.id}: ${r.id} es anterior y no puede ser consecuencia`);
      }
    }
  }

  // Los tramos deben cubrir el tiempo sin huecos ni solapes.
  atlas.tramos.forEach((t, i) => {
    if (t.desde >= t.hasta) errores.push(`tramo ${t.desde}: empieza después de terminar`);
    const anterior = atlas.tramos[i - 1];
    if (anterior && anterior.hasta !== t.desde) {
      errores.push(`tramo ${t.desde}: no empieza donde termina el anterior (${anterior.hasta})`);
    }
  });

  const nombres = new Set<string>();
  for (const e of atlas.entidades) {
    if (nombres.has(e.nombre)) errores.push(`entidad «${e.nombre}»: nombre duplicado`);
    nombres.add(e.nombre);
    if (e.hasta !== undefined && e.desde > e.hasta) errores.push(`entidad «${e.nombre}»: empieza (${e.desde}) después de terminar (${e.hasta})`);
  }

  return errores.length ? { ok: false, errores } : { ok: true, atlas };
}

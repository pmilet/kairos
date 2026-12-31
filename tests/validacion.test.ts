import { describe, expect, it } from 'vitest';
import { validarAtlas } from '../src/domain/validacion';
import { atlasDePrueba } from './atlas-de-prueba';

function errores(crudo: unknown): string[] {
  const r = validarAtlas(crudo);
  return r.ok ? [] : r.errores;
}

describe('validarAtlas', () => {
  it('acepta un atlas válido', () => {
    expect(validarAtlas(atlasDePrueba()).ok).toBe(true);
  });

  it('rechaza una ficha sin lecturas', () => {
    const a = atlasDePrueba();
    a.fichas[0].lecturas = [];
    expect(errores(a).join()).toMatch(/al menos una lectura/);
  });

  it('rechaza una ficha cuyas lecturas no enlazan ninguna fuente', () => {
    const a = atlasDePrueba();
    delete a.fichas[0].lecturas[0].url;
    expect(errores(a).join()).toMatch(/enlazar su fuente/);
  });

  it('rechaza un enlace que no dice si abre la obra o a un tercero', () => {
    const a = atlasDePrueba();
    delete a.fichas[0].lecturas[0].acceso;
    expect(errores(a).join()).toMatch(/directo o indirecto/);
  });

  it('rechaza un acceso declarado sin enlace', () => {
    const a = atlasDePrueba();
    delete a.fichas[0].lecturas[0].url;
    expect(errores(a).join()).toMatch(/acceso sin enlace/);
  });

  it('rechaza ids duplicados entre fichas y contexto', () => {
    const a = atlasDePrueba();
    a.contexto[0].id = '751-talas';
    expect(errores(a).join()).toMatch(/id duplicado/);
  });

  it('rechaza relaciones que apuntan a algo que no existe', () => {
    const a = atlasDePrueba();
    a.fichas[0].relaciones.push({ tipo: 'contexto', id: '999-nada' });
    expect(errores(a).join()).toMatch(/no existe/);
  });

  it('rechaza causas posteriores y consecuencias anteriores', () => {
    const a = atlasDePrueba();
    a.fichas[0].relaciones = [{ tipo: 'causa', id: '755-anlushan' }];
    expect(errores(a).join()).toMatch(/no puede ser causa/);

    const b = atlasDePrueba();
    b.fichas[0].relaciones = [{ tipo: 'consecuencia', id: '750-zab' }];
    expect(errores(b).join()).toMatch(/no puede ser consecuencia/);
  });

  it('rechaza fechas incoherentes con su precisión', () => {
    const a = atlasDePrueba();
    a.fichas[0].fecha = { año: 751, precision: 'mes' };
    expect(errores(a).join()).toMatch(/exige mes/);
  });

  it('rechaza entidades con el intervalo invertido', () => {
    const a = atlasDePrueba();
    a.entidades[0] = { nombre: 'Reino imposible', region: 'Europa', desde: 800, hasta: 700 };
    expect(errores(a).join()).toMatch(/después de terminar/);
  });

  it('rechaza campos desconocidos y fuentes sin https', () => {
    const a = atlasDePrueba() as unknown as { fichas: Record<string, unknown>[]; contexto: Record<string, unknown>[] };
    a.fichas[0].inventado = true;
    a.contexto[0].fuente = 'http://example.org';
    const e = errores(a).join();
    expect(e).toMatch(/esquema/);
    expect(e).toMatch(/https/);
  });
});

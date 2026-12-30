import { describe, expect, it } from 'vitest';
import { entidadesVigentes, fichaMasCercana, fichasDe, sincronia } from '../src/domain/consultas';
import { atlasDePrueba } from './atlas-de-prueba';

const atlas = atlasDePrueba();

describe('sincronia', () => {
  it('incluye solo lo que cae dentro de la ventana, extremos incluidos', () => {
    expect(sincronia(atlas, 751, 5).map((e) => e.id)).toEqual([
      '750-zab',
      '751-pipino-rey',
      '751-talas',
      '755-anlushan',
      '756-donacion',
    ]);
    expect(sincronia(atlas, 751, 10).map((e) => e.id)).not.toContain('762-bagdad');
    expect(sincronia(atlas, 751, 25).map((e) => e.id)).toContain('762-bagdad');
  });

  it('funciona para años sin fichas', () => {
    expect(sincronia(atlas, 760, 5).map((e) => e.id)).toEqual(['755-anlushan', '756-donacion', '762-bagdad']);
    expect(sincronia(atlas, 1200, 25)).toEqual([]);
  });

  it('no altera el atlas', () => {
    const antes = JSON.stringify(atlas);
    sincronia(atlas, 751, 25);
    expect(JSON.stringify(atlas)).toBe(antes);
  });
});

describe('fichas', () => {
  it('devuelve las fichas del año en orden cronológico', () => {
    expect(fichasDe(atlas, 751).map((f) => f.id)).toEqual(['751-pipino-rey', '751-talas']);
    expect(fichasDe(atlas, 760)).toEqual([]);
  });

  it('encuentra la ficha más cercana cuando el año no tiene ninguna', () => {
    expect(fichaMasCercana(atlas, 760)?.fecha.año).toBe(751);
    expect(fichaMasCercana({ ...atlas, fichas: [] }, 760)).toBeUndefined();
  });
});

describe('entidadesVigentes', () => {
  it('incluye las que nacen y las que terminan ese año', () => {
    expect(entidadesVigentes(atlas, 751).map((e) => e.nombre)).toEqual([
      'Reino franco merovingio',
      'Reino franco carolingio',
    ]);
  });

  it('una entidad sin fecha de fin sigue vigente', () => {
    const conAbierta = { ...atlas, entidades: [...atlas.entidades, { nombre: 'Quinta República francesa', desde: 1958 }] };
    expect(entidadesVigentes(conAbierta, 1968).map((e) => e.nombre)).toContain('Quinta República francesa');
    expect(entidadesVigentes(conAbierta, 2026).map((e) => e.nombre)).toContain('Quinta República francesa');
    expect(entidadesVigentes(conAbierta, 1957).map((e) => e.nombre)).not.toContain('Quinta República francesa');
  });

  it('excluye las que ya terminaron o aún no existen', () => {
    const nombres = entidadesVigentes(atlas, 751).map((e) => e.nombre);
    expect(nombres).not.toContain('Califato omeya');
    expect(nombres).not.toContain('Emirato de Córdoba');
  });
});

import { describe, expect, it } from 'vitest';
import { entidadesPorRegion, entidadesVigentes, fichaMasCercana, fichasDe, sincronia, vecinos } from '../src/domain/consultas';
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

describe('vecinos', () => {
  it('da lo más próximo fuera de la ventana, a cada lado', () => {
    const todos = sincronia(atlas, 751, 10000);
    const primero = todos[0].fecha.año;
    const ultimo = todos[todos.length - 1].fecha.año;
    const { antes, despues } = vecinos(atlas, ultimo + 100, 10);
    expect(antes.every((e) => e.fecha.año === ultimo)).toBe(true);
    expect(antes.length).toBeGreaterThan(0);
    expect(despues).toEqual([]);
    expect(vecinos(atlas, primero - 100, 10).antes).toEqual([]);
    expect(vecinos(atlas, primero - 100, 10).despues.every((e) => e.fecha.año === primero)).toBe(true);
  });

  it('no repite lo que ya cae dentro de la ventana', () => {
    const dentro = new Set(sincronia(atlas, 751, 5).map((e) => e.id));
    const { antes, despues } = vecinos(atlas, 751, 5);
    expect([...antes, ...despues].some((e) => dentro.has(e.id))).toBe(false);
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
    const conAbierta = { ...atlas, entidades: [...atlas.entidades, { nombre: 'Quinta República francesa', region: 'Europa' as const, desde: 1958 }] };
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

describe('entidadesPorRegion', () => {
  const orden = ['Iberia', 'Europa', 'Islam'];

  it('agrupa por región en el orden de la lista cerrada', () => {
    const grupos = entidadesPorRegion(entidadesVigentes(atlasDePrueba(), 760), orden);
    expect(grupos.map((g) => g.region)).toEqual(['Iberia', 'Europa']);
    expect(grupos[0].entidades.map((e) => e.nombre)).toEqual(['Emirato de Córdoba']);
  });

  it('conserva dentro de cada región el orden recibido', () => {
    const grupos = entidadesPorRegion(entidadesVigentes(atlasDePrueba(), 751), orden);
    const europa = grupos.find((g) => g.region === 'Europa');
    expect(europa?.entidades.map((e) => e.nombre)).toEqual(['Reino franco merovingio', 'Reino franco carolingio']);
  });
});

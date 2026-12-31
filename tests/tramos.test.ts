import { describe, expect, it } from 'vitest';
import { REGIONES } from '../src/domain/esquema';
import {
  cobertura,
  etiquetaTramo,
  eventosDelTramo,
  porRegion,
  tramoDe,
  tramosDesdeCortes,
  ventanasPara,
} from '../src/domain/tramos';
import { validarAtlas } from '../src/domain/validacion';
import { atlasDePrueba } from './atlas-de-prueba';

const cortes = { aproximados: [-999, -799], asimov: [-599, -549, -49, 1, 50, 1450, 1500], propios: [1945, 1950] };

describe('tramosDesdeCortes', () => {
  const tramos = tramosDesdeCortes(cortes);

  it('crea tramos contiguos y el último corte solo cierra', () => {
    expect(tramos).toHaveLength(10);
    expect(tramos[0]).toEqual({ desde: -999, hasta: -799, origen: 'aproximado' });
    expect(tramos.at(-1)).toEqual({ desde: 1945, hasta: 1950, origen: 'propio' });
    tramos.slice(1).forEach((t, i) => expect(t.desde).toBe(tramos[i].hasta));
  });

  it('el origen de un tramo es el de su corte inicial', () => {
    expect(tramos.find((t) => t.desde === -799)?.origen).toBe('aproximado');
    expect(tramos.find((t) => t.desde === 1500)?.origen).toBe('asimov');
  });

  it('rechaza cortes desordenados o repetidos', () => {
    expect(() => tramosDesdeCortes({ aproximados: [], asimov: [100, 50], propios: [] })).toThrow(/crecientes/);
    expect(() => tramosDesdeCortes({ aproximados: [10], asimov: [10], propios: [] })).toThrow(/crecientes/);
  });
});

describe('etiquetaTramo', () => {
  it.each([
    [{ desde: 1450, hasta: 1500 }, '1450–1500'],
    [{ desde: -599, hasta: -549 }, '600–550 a. C.'],
    [{ desde: -49, hasta: 1 }, '50–1 a. C.'],
    [{ desde: -49, hasta: 50 }, '50 a. C.–50 d. C.'],
    [{ desde: 1, hasta: 50 }, '1–50'],
  ])('%j → %s', (t, esperado) => {
    expect(etiquetaTramo({ ...t, origen: 'asimov' })).toBe(esperado);
  });
});

describe('consultas por tramo', () => {
  const atlas = atlasDePrueba();

  it('un año pertenece al tramo que empieza en su corte', () => {
    expect(tramoDe(atlas, 751)?.desde).toBe(750);
    expect(tramoDe(atlas, 750)?.desde).toBe(750);
    expect(tramoDe(atlas, 749)?.desde).toBe(700);
    expect(tramoDe(atlas, 800)).toBeUndefined();
  });

  it('reúne lo que cae dentro del tramo, sin el corte final', () => {
    const t = tramoDe(atlas, 751)!;
    expect(eventosDelTramo(atlas, t).map((e) => e.id)).toEqual([
      '750-zab',
      '751-pipino-rey',
      '751-talas',
      '755-anlushan',
      '756-donacion',
      '762-bagdad',
    ]);
  });

  it('agrupa por región en el orden de la lista cerrada', () => {
    const grupos = porRegion(eventosDelTramo(atlas, tramoDe(atlas, 751)!), REGIONES);
    expect(grupos.map((g) => g.region)).toEqual(['Europa', 'Islam', 'Asia central', 'China']);
    expect(grupos[1].eventos.map((e) => e.id)).toEqual(['750-zab', '762-bagdad']);
  });

  it('la cobertura cuenta fichas y contexto por celda y omite los tramos vacíos', () => {
    const celdas = cobertura(atlas, REGIONES);
    expect(new Set(celdas.map((c) => c.tramo.desde))).toEqual(new Set([750]));
    expect(celdas.find((c) => c.region === 'Europa')).toMatchObject({ fichas: 1, contexto: 1 });
    expect(celdas.find((c) => c.region === 'Japón')).toMatchObject({ fichas: 0, contexto: 0 });
  });
});

describe('validación de tramos y regiones', () => {
  it('rechaza tramos con huecos', () => {
    const a = atlasDePrueba();
    a.tramos[1].desde = 760;
    const r = validarAtlas(a);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.errores.join()).toMatch(/no empieza donde termina/);
  });

  it('rechaza regiones fuera de la lista cerrada', () => {
    const a = atlasDePrueba() as unknown as { fichas: { region: string }[] };
    a.fichas[0].region = 'Atlántida';
    expect(validarAtlas(a).ok).toBe(false);
  });
});

describe('ventanasPara', () => {
  const atlas = { tramos: tramosDesdeCortes({ aproximados: [-3999, -2999, -2499, -999, -899], asimov: [-599, -549, 1700, 1725], propios: [1945, 1950] }) };

  it('en tramos de medio siglo o menos son ±5, ±10 y ±25', () => {
    expect(ventanasPara(atlas, -580)).toEqual([5, 10, 25]); // tramo de 50 años
    expect(ventanasPara(atlas, 1710)).toEqual([5, 10, 25]); // tramo de 25 años
    expect(ventanasPara(atlas, 1947)).toEqual([5, 10, 25]); // tramo de 5 años
  });

  it('crecen en proporción en los tramos más largos', () => {
    expect(ventanasPara(atlas, -950)).toEqual([10, 20, 50]); // un siglo
    expect(ventanasPara(atlas, -2700)).toEqual([50, 100, 250]); // medio milenio
    expect(ventanasPara(atlas, -3500)).toEqual([100, 200, 500]); // un milenio
  });

  it('fuera de la división valen las ventanas base', () => {
    expect(ventanasPara(atlas, -5000)).toEqual([5, 10, 25]);
    expect(ventanasPara(atlas, 2100)).toEqual([5, 10, 25]);
  });
});

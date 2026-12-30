import { describe, expect, it } from 'vitest';
import { contienePunto, fotoMasCercana, territorioEn, territoriosDesdeGeoJson } from '../src/domain/fronteras';

const cuadrado = (x0: number, y0: number, x1: number, y1: number) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
  [x0, y0],
];

const geojson = {
  features: [
    {
      properties: { n: 'Imperio', p: 1 },
      // Un cuadrado grande con un hueco en el centro.
      geometry: { type: 'Polygon', coordinates: [cuadrado(0, 0, 10, 10), cuadrado(4, 4, 6, 6)] },
    },
    {
      properties: { n: 'Enclave', s: 'Imperio', p: 3 },
      geometry: { type: 'Polygon', coordinates: [cuadrado(1, 1, 2, 2)] },
    },
    {
      properties: { n: 'Archipiélago', p: 2 },
      geometry: { type: 'MultiPolygon', coordinates: [[cuadrado(20, 0, 21, 1)], [cuadrado(23, 0, 24, 1)]] },
    },
    { properties: { n: 'Sin geometría' }, geometry: null },
    { properties: null, geometry: { type: 'Polygon', coordinates: [cuadrado(30, 30, 31, 31)] } },
  ],
};

describe('fotoMasCercana', () => {
  const fotos = [-499, 700, 800, 1492, 1815, 1871, 1960];

  it('elige la foto más próxima', () => {
    expect(fotoMasCercana(fotos, 1492)).toBe(1492);
    expect(fotoMasCercana(fotos, 751)).toBe(800);
    expect(fotoMasCercana(fotos, 1848)).toBe(1871);
    expect(fotoMasCercana(fotos, 1968)).toBe(1960);
    expect(fotoMasCercana(fotos, -3000)).toBe(-499);
  });

  it('a igual distancia prefiere la anterior', () => {
    expect(fotoMasCercana(fotos, 750)).toBe(700);
    expect(fotoMasCercana([800, 700], 750)).toBe(700);
  });

  it('sin fotos no hay respuesta', () => {
    expect(fotoMasCercana([], 1492)).toBeUndefined();
  });
});

describe('territorios', () => {
  const territorios = territoriosDesdeGeoJson(geojson);

  it('normaliza polígonos y multipolígonos y descarta lo incompleto', () => {
    expect(territorios.map((t) => t.nombre)).toEqual(['Imperio', 'Enclave', 'Archipiélago']);
    expect(territorios[1]).toMatchObject({ dependeDe: 'Imperio', precision: 3 });
    expect(territorios[2].poligonos).toHaveLength(2);
    expect(territorios[2].caja).toEqual([20, 0, 24, 1]);
  });

  it('respeta los huecos', () => {
    const imperio = territorios[0];
    expect(contienePunto(imperio, 8, 8)).toBe(true);
    expect(contienePunto(imperio, 5, 5)).toBe(false);
    expect(contienePunto(imperio, 11, 5)).toBe(false);
  });

  it('en un solape gana el territorio más pequeño', () => {
    expect(territorioEn(territorios, 1.5, 1.5)?.nombre).toBe('Enclave');
    expect(territorioEn(territorios, 8, 8)?.nombre).toBe('Imperio');
    expect(territorioEn(territorios, 23.5, 0.5)?.nombre).toBe('Archipiélago');
    expect(territorioEn(territorios, 50, 50)).toBeUndefined();
  });
});

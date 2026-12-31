import { describe, expect, it } from 'vitest';
import {
  compararFechas,
  etiquetaAño,
  etiquetaFecha,
  incoherenciasDeFecha,
  interpretarAño,
} from '../src/domain/fechas';

describe('interpretarAño', () => {
  it.each([
    ['751', 751],
    [' 751 ', 751],
    ['751 d. C.', 751],
    ['44 a. C.', -43],
    ['18000 a. C.', -17999],
    ['44 a.C.', -43],
    ['44 ac', -43],
    ['44 BC', -43],
    ['1 a. C.', 0],
    ['-43', -43],
    ['0', 0],
  ])('%s → %i', (texto, esperado) => {
    expect(interpretarAño(texto)).toBe(esperado);
  });

  it.each(['', 'abc', '751x', '0 a. C.', '-5 a. C.', '12345', '30000 a. C.', '7.5'])('rechaza «%s»', (texto) => {
    expect(interpretarAño(texto)).toBeNull();
  });
});

describe('etiquetas', () => {
  it('lee los años astronómicos como años históricos', () => {
    expect(etiquetaAño(751)).toBe('751');
    expect(etiquetaAño(0)).toBe('1 a. C.');
    expect(etiquetaAño(-43)).toBe('44 a. C.');
  });

  it('ajusta la fecha a su precisión', () => {
    expect(etiquetaFecha({ año: 1492, mes: 1, dia: 2, precision: 'dia' })).toBe('2 ene 1492');
    expect(etiquetaFecha({ año: 751, mes: 7, precision: 'mes' })).toBe('jul 751');
    expect(etiquetaFecha({ año: 753, precision: 'circa' })).toBe('c. 753');
    expect(etiquetaFecha({ año: -43, mes: 3, dia: 15, precision: 'dia' })).toBe('15 mar 44 a. C.');
  });
});

describe('incoherenciasDeFecha', () => {
  it('acepta fechas coherentes', () => {
    expect(incoherenciasDeFecha({ año: 751, precision: 'año' })).toEqual([]);
    expect(incoherenciasDeFecha({ año: 751, mes: 7, precision: 'mes' })).toEqual([]);
    expect(incoherenciasDeFecha({ año: 1492, mes: 1, dia: 2, precision: 'dia' })).toEqual([]);
  });

  it('exige los campos que la precisión promete', () => {
    expect(incoherenciasDeFecha({ año: 751, precision: 'mes' })).not.toEqual([]);
    expect(incoherenciasDeFecha({ año: 751, mes: 7, precision: 'dia' })).not.toEqual([]);
  });

  it('rechaza campos más finos que la precisión', () => {
    expect(incoherenciasDeFecha({ año: 751, mes: 7, precision: 'año' })).not.toEqual([]);
    expect(incoherenciasDeFecha({ año: 751, mes: 7, dia: 3, precision: 'mes' })).not.toEqual([]);
  });

  it('rechaza días que no existen', () => {
    expect(incoherenciasDeFecha({ año: 751, mes: 4, dia: 31, precision: 'dia' })).not.toEqual([]);
    expect(incoherenciasDeFecha({ año: 751, dia: 3, precision: 'año' })).not.toEqual([]);
  });
});

describe('compararFechas', () => {
  it('ordena por año, mes y día, también antes de Cristo', () => {
    const fechas = [
      { año: 751, mes: 7, precision: 'mes' as const },
      { año: -43, precision: 'año' as const },
      { año: 751, precision: 'año' as const },
      { año: 750, mes: 1, precision: 'mes' as const },
    ];
    expect(fechas.sort(compararFechas).map((f) => [f.año, f.mes ?? 0])).toEqual([
      [-43, 0],
      [750, 1],
      [751, 0],
      [751, 7],
    ]);
  });
});

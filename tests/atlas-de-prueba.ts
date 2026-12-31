import type { Atlas } from '../src/domain/esquema';

/** Atlas mínimo y válido para los tests. Cada test lo clona y lo altera. */
export function atlasDePrueba(): Atlas {
  return {
    tramos: [
      { desde: 700, hasta: 750, origen: 'asimov' },
      { desde: 750, hasta: 800, origen: 'asimov' },
    ],
    fronteras: [700, 800],
    fichas: [
      {
        id: '751-talas',
        titulo: 'Batalla de Talas',
        fecha: { año: 751, mes: 7, precision: 'mes' },
        lugar: { nombre: 'Valle del Talas', lat: 42.9, lon: 71.37 },
        region: 'Asia central',
        quePaso: 'Un ejército abasí derrota a las tropas Tang.',
        porQueEsFecha: 'Se ha leído como la puerta de entrada del papel.',
        lecturas: [
          {
            tipo: 'historiografía',
            autor: 'Jonathan M. Bloom',
            obra: 'Paper Before Print',
            tesis: 'El papel ya se usaba en Samarcanda antes de 751.',
            url: 'https://iranicaonline.org/articles/paper-and-papermaking',
            acceso: 'indirecto',
          },
        ],
        relaciones: [
          { tipo: 'contexto', id: '750-zab' },
          { tipo: 'contrapunto', id: '755-anlushan' },
        ],
      },
      {
        id: '751-pipino-rey',
        titulo: 'Pipino, rey de los francos',
        fecha: { año: 751, precision: 'año' },
        lugar: { nombre: 'Soissons', lat: 49.38, lon: 3.32 },
        region: 'Europa',
        quePaso: 'Pipino sustituye a Childerico III.',
        porQueEsFecha: 'Acta de nacimiento de los carolingios.',
        lecturas: [
          {
            tipo: 'historiografía',
            autor: 'Rosamond McKitterick',
            obra: 'The Illusion of Royal Power',
            tesis: 'Los Anales construyen una versión.',
            url: 'https://www.medievalists.net/?p=6373',
            acceso: 'indirecto',
          },
        ],
        relaciones: [{ tipo: 'consecuencia', id: '756-donacion' }],
      },
    ],
    contexto: [
      { id: '750-zab', fecha: { año: 750, mes: 1, precision: 'mes' }, titulo: 'Batalla del Zab', region: 'Islam', lat: 36, lon: 43.6, fuente: 'https://example.org/zab' },
      { id: '755-anlushan', fecha: { año: 755, mes: 12, precision: 'mes' }, titulo: 'Rebelión de An Lushan', region: 'China', lat: 39.9, lon: 116.4, fuente: 'https://example.org/anlushan' },
      { id: '756-donacion', fecha: { año: 756, precision: 'año' }, titulo: 'Donación de Pipino', region: 'Europa', lat: 41.9, lon: 12.45, fuente: 'https://example.org/donacion' },
      { id: '762-bagdad', fecha: { año: 762, precision: 'año' }, titulo: 'Fundación de Bagdad', region: 'Islam', lat: 33.31, lon: 44.36, fuente: 'https://example.org/bagdad' },
    ],
    entidades: [
      { nombre: 'Reino franco merovingio', region: 'Europa', desde: 481, hasta: 751 },
      { nombre: 'Reino franco carolingio', region: 'Europa', desde: 751, hasta: 843 },
      { nombre: 'Califato omeya', region: 'Islam', desde: 661, hasta: 750 },
      { nombre: 'Emirato de Córdoba', region: 'Iberia', desde: 756, hasta: 929 },
    ],
  };
}

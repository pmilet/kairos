import type { Atlas } from '../domain/esquema';
import datos from '../generated/atlas.json';

// El JSON lo genera y valida `npm run content`; aquí solo se le da tipo.
export const atlas = datos as Atlas;

export const COLOR_REGION: Record<string, string> = {
  Europa: '#3B6FD6',
  Bizancio: '#8A55C9',
  Islam: '#1F9A6B',
  'Asia central': '#C9831A',
  China: '#D04A3C',
  Japón: '#D2558E',
  Tíbet: '#7D8A2E',
  'Asia del Sur': '#C46A1E',
  Mesoamérica: '#2C9BB0',
};

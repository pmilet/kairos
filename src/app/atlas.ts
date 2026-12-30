import type { Atlas, Region } from '../domain/esquema';
import datos from '../generated/atlas.json';

// El JSON lo genera y valida `npm run content`; aquí solo se le da tipo.
export const atlas = datos as Atlas;

export const COLOR_REGION: Record<Region, string> = {
  Europa: '#3B6FD6',
  Bizancio: '#8A55C9',
  'Oriente Próximo': '#A9772B',
  Islam: '#1F9A6B',
  'Asia central': '#C9831A',
  China: '#D04A3C',
  Corea: '#B0527A',
  Japón: '#D2558E',
  Tíbet: '#7D8A2E',
  'Asia del Sur': '#C46A1E',
  Mesoamérica: '#2C9BB0',
  Iberia: '#B5562B',
  'Europa oriental': '#6C7FB8',
  África: '#8C6D1F',
  Caribe: '#1B8FA3',
  Andes: '#5E7F3A',
  'América del Sur': '#3F8F6B',
  'Sudeste asiático': '#A8479A',
  'América del Norte': '#4F6FA8',
  Oceanía: '#2E8C8C',
};

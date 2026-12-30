import { useEffect, useRef, useState } from 'react';
import type { Evento } from '../domain/consultas';
import type { EntidadPolitica } from '../domain/esquema';
import { etiquetaAño } from '../domain/fechas';
import { MASCARA } from './mascaraTierra';

const ENCUADRES = {
  eurasia: { nombre: 'Eurasia', lon0: -20, lon1: 146, lat0: 2, lat1: 62 },
  mundo: { nombre: 'Mundo', lon0: -125, lon1: 155, lat0: -48, lat1: 72 },
} as const;
type Encuadre = keyof typeof ENCUADRES;

const bits = Uint8Array.from(atob(MASCARA.bits), (c) => c.charCodeAt(0));
const esTierra = (i: number) => ((bits[i >> 3] >> (7 - (i & 7))) & 1) === 1;

/** Título corto para rotular una ficha en el mapa: lo que va antes de los dos puntos. */
function rotulo(titulo: string): string {
  const corto = titulo.split(':')[0].replace(/^Batalla de /, '');
  return corto.length > 22 ? corto.split(' ')[0] : corto;
}

/** Si alguna ficha del año cae fuera de Eurasia, el mapa se abre con el mundo entero. */
function encuadreInicial(eventos: Evento[], año: number): Encuadre {
  const v = ENCUADRES.eurasia;
  const fuera = eventos.some(
    (e) =>
      e.esFicha &&
      e.fecha.año === año &&
      (e.lon < v.lon0 || e.lon > v.lon1 || e.lat < v.lat0 || e.lat > v.lat1),
  );
  return fuera ? 'mundo' : 'eurasia';
}

interface Props {
  año: number;
  eventos: Evento[];
  entidades: EntidadPolitica[];
}

export function VistaMapa({ año, eventos, entidades }: Props) {
  const [encuadre, setEncuadre] = useState<Encuadre>(() => encuadreInicial(eventos, año));
  const lienzo = useRef<HTMLCanvasElement>(null);
  const marco = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dibujar = () => {
      const cv = lienzo.current;
      const caja = marco.current;
      if (!cv || !caja) return;
      const v = ENCUADRES[encuadre];
      const ancho = caja.clientWidth - 12;
      if (ancho <= 0) return;
      const alto = Math.round(((ancho * (v.lat1 - v.lat0)) / (v.lon1 - v.lon0)) * 1.15);
      const dpr = window.devicePixelRatio || 1;
      cv.width = ancho * dpr;
      cv.height = alto * dpr;
      cv.style.height = `${alto}px`;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, ancho, alto);

      const estilo = getComputedStyle(document.documentElement);
      const color = (nombre: string) => estilo.getPropertyValue(nombre).trim();
      const x = (lon: number) => ((lon - v.lon0) / (v.lon1 - v.lon0)) * ancho;
      const y = (lat: number) => ((v.lat1 - lat) / (v.lat1 - v.lat0)) * alto;

      // Tierra emergida como retícula de puntos.
      const radio = Math.max(0.8, (MASCARA.paso / (v.lon1 - v.lon0)) * ancho * 0.36);
      ctx.fillStyle = color('--linea');
      for (let fila = 0; fila < MASCARA.filas; fila++) {
        const lat = MASCARA.latNorte - fila * MASCARA.paso;
        if (lat < v.lat0 - 2 || lat > v.lat1 + 2) continue;
        for (let col = 0; col < MASCARA.columnas; col++) {
          const lon = MASCARA.lonOeste + col * MASCARA.paso;
          if (lon < v.lon0 - 2 || lon > v.lon1 + 2) continue;
          if (!esTierra(fila * MASCARA.columnas + col)) continue;
          ctx.beginPath();
          ctx.arc(x(lon), y(lat), radio, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Primero el contexto y los eventos de otros años; encima, las fichas del año.
      const destacadas = eventos.filter((e) => e.esFicha && e.fecha.año === año);
      ctx.fillStyle = color('--acento');
      for (const e of eventos) {
        if (destacadas.includes(e)) continue;
        ctx.beginPath();
        ctx.arc(x(e.lon), y(e.lat), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = '600 11px "IBM Plex Sans Condensed", sans-serif';
      for (const e of destacadas) {
        ctx.fillStyle = color('--marca');
        ctx.beginPath();
        ctx.arc(x(e.lon), y(e.lat), 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = color('--superficie');
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Rótulos: si dos fichas caen casi en el mismo sitio, el segundo baja una línea.
      const colocados: { x: number; y: number; w: number }[] = [];
      ctx.fillStyle = color('--tinta');
      for (const e of destacadas) {
        const texto = e.rotulo ?? rotulo(e.titulo);
        const w = ctx.measureText(texto).width;
        const rx = Math.min(x(e.lon) + 9, ancho - w - 2);
        let ry = Math.max(y(e.lat) - 8, 11);
        while (colocados.some((c) => Math.abs(c.y - ry) < 12 && rx < c.x + c.w + 4 && c.x < rx + w + 4)) ry += 12;
        colocados.push({ x: rx, y: ry, w });
        ctx.fillText(texto, rx, ry);
      }
    };

    dibujar();
    // Redibuja si cambia el ancho o si el sistema cambia entre tema claro y oscuro.
    const observador = new ResizeObserver(dibujar);
    if (marco.current) observador.observe(marco.current);
    const tema = window.matchMedia('(prefers-color-scheme: dark)');
    tema.addEventListener('change', dibujar);
    document.fonts?.ready.then(dibujar);
    return () => {
      observador.disconnect();
      tema.removeEventListener('change', dibujar);
    };
  }, [año, eventos, encuadre]);

  return (
    <>
      <div className="encuadres" role="group" aria-label="Encuadre del mapa">
        {(Object.keys(ENCUADRES) as Encuadre[]).map((e) => (
          <button key={e} aria-pressed={e === encuadre} onClick={() => setEncuadre(e)}>
            {ENCUADRES[e].nombre}
          </button>
        ))}
      </div>
      <div className="marco-mapa" ref={marco}>
        <canvas
          ref={lienzo}
          role="img"
          aria-label={`Mapa esquemático con ${eventos.length} eventos en torno a ${etiquetaAño(año)}`}
        />
      </div>
      <div className="leyenda">
        <span>
          <i className="punto punto-marca" />
          Ficha del año
        </span>
        <span>
          <i className="punto punto-acento" />
          Evento en la ventana
        </span>
      </div>

      <h3 className="titulo-seccion">Entidades vigentes en {etiquetaAño(año)}</h3>
      {entidades.length === 0 ? (
        <p className="nota">No hay entidades registradas para ese año.</p>
      ) : (
        <ul className="entidades">
          {entidades.map((e) => (
            <li key={e.nombre}>
              <span>
                {e.nombre}
                {e.desde === año && <span className="chip">nace</span>}
                {e.hasta === año && <span className="chip tenue">termina</span>}
              </span>
              <span className="vigencia">
                {etiquetaAño(e.desde)}–{e.hasta === undefined ? 'hoy' : etiquetaAño(e.hasta)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="nota">
        El mapa sitúa puntos, no fronteras: las geometrías históricas aún no están en el modelo. Las entidades se
        obtienen filtrando su vigencia por el año.
      </p>
    </>
  );
}

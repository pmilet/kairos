import { useEffect, useRef, useState, type MouseEvent } from 'react';
import type { Evento } from '../domain/consultas';
import type { EntidadPolitica } from '../domain/esquema';
import { etiquetaAño } from '../domain/fechas';
import {
  fotoPara,
  territorioEn,
  territoriosDesdeGeoJson,
  type Territorio,
} from '../domain/fronteras';
import { atlas } from './atlas';
import { MASCARA } from './mascaraTierra';

const ENCUADRES = {
  mundo: { nombre: 'Mundo', lon0: -125, lon1: 155, lat0: -48, lat1: 72 },
  eurasia: { nombre: 'Eurasia', lon0: -20, lon1: 146, lat0: 2, lat1: 62 },
  europa: { nombre: 'Europa', lon0: -12, lon1: 45, lat0: 33, lat1: 62 },
  america: { nombre: 'América', lon0: -125, lon1: -30, lat0: -45, lat1: 52 },
} as const;
type Encuadre = keyof typeof ENCUADRES;

const PRECISION: Record<Territorio['precision'], string> = {
  1: 'frontera aproximada',
  2: 'frontera moderadamente precisa',
  3: 'frontera fijada por derecho internacional',
};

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

// Cada foto se pide una sola vez por sesión; el service worker la guarda para usarla sin conexión.
const fotosPedidas = new Map<number, Promise<Territorio[]>>();
function cargarFoto(foto: number): Promise<Territorio[]> {
  let pedida = fotosPedidas.get(foto);
  if (!pedida) {
    pedida = fetch(`${import.meta.env.BASE_URL}fronteras/y${foto}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(territoriosDesdeGeoJson);
    pedida.catch(() => fotosPedidas.delete(foto));
    fotosPedidas.set(foto, pedida);
  }
  return pedida;
}

interface Props {
  año: number;
  eventos: Evento[];
  entidades: EntidadPolitica[];
}

export function VistaMapa({ año, eventos, entidades }: Props) {
  const [encuadre, setEncuadre] = useState<Encuadre>(() => encuadreInicial(eventos, año));
  const [territorios, setTerritorios] = useState<Territorio[] | null>(null);
  const [sinFronteras, setSinFronteras] = useState(false);
  const [elegido, setElegido] = useState<Territorio | null>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const marco = useRef<HTMLDivElement>(null);

  const foto = fotoPara(atlas.fronteras, año);

  useEffect(() => {
    if (foto === undefined) return;
    let vigente = true;
    cargarFoto(foto)
      .then((t) => vigente && setTerritorios(t))
      .catch(() => vigente && setSinFronteras(true));
    return () => {
      vigente = false;
    };
  }, [foto]);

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
      // Con fronteras cargadas, la retícula pasa a segundo plano.
      ctx.globalAlpha = territorios ? 0.55 : 1;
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

      ctx.globalAlpha = 1;

      // Fronteras de la foto que corresponde al año: relleno tenue y borde, discontinuo si es aproximada.
      if (territorios) {
        const acento = color('--acento');
        for (const t of territorios) {
          if (t.caja[2] < v.lon0 || t.caja[0] > v.lon1 || t.caja[3] < v.lat0 || t.caja[1] > v.lat1) continue;
          ctx.beginPath();
          for (const poligono of t.poligonos) {
            for (const anillo of poligono) {
              anillo.forEach(([lon, lat], i) => (i === 0 ? ctx.moveTo(x(lon), y(lat)) : ctx.lineTo(x(lon), y(lat))));
              ctx.closePath();
            }
          }
          const esElegido = t === elegido;
          ctx.fillStyle = acento;
          ctx.globalAlpha = esElegido ? 0.3 : 0.07;
          ctx.fill('evenodd');
          // A escala mundial, cientos de territorios diminutos se convierten en una
          // mancha: los que ocupan muy pocos píxeles se rellenan pero no se perfilan.
          const tamaño = Math.max(x(t.caja[2]) - x(t.caja[0]), y(t.caja[1]) - y(t.caja[3]));
          if (tamaño < 14 && !esElegido) continue;
          ctx.strokeStyle = acento;
          ctx.lineWidth = esElegido ? 1.6 : 0.8;
          ctx.globalAlpha = esElegido ? 1 : t.precision === 1 ? 0.4 : 0.75;
          ctx.setLineDash(t.precision === 1 && !esElegido ? [3, 3] : []);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.setLineDash([]);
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
      ctx.lineJoin = 'round';
      for (const e of destacadas) {
        const texto = e.rotulo ?? rotulo(e.titulo);
        const w = ctx.measureText(texto).width;
        const rx = Math.min(x(e.lon) + 9, ancho - w - 2);
        let ry = Math.max(y(e.lat) - 8, 11);
        while (colocados.some((c) => Math.abs(c.y - ry) < 12 && rx < c.x + c.w + 4 && c.x < rx + w + 4)) ry += 12;
        colocados.push({ x: rx, y: ry, w });
        // Un halo del color del fondo mantiene el rótulo legible sobre las fronteras.
        ctx.strokeStyle = color('--superficie');
        ctx.lineWidth = 3;
        ctx.strokeText(texto, rx, ry);
        ctx.fillStyle = color('--tinta');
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
  }, [año, eventos, encuadre, territorios, elegido]);

  /** Al tocar el mapa se elige el territorio que hay en ese punto. */
  function alTocar(e: MouseEvent<HTMLCanvasElement>) {
    if (!territorios) return;
    const v = ENCUADRES[encuadre];
    const r = e.currentTarget.getBoundingClientRect();
    const lon = v.lon0 + ((e.clientX - r.left) / r.width) * (v.lon1 - v.lon0);
    const lat = v.lat1 - ((e.clientY - r.top) / r.height) * (v.lat1 - v.lat0);
    setElegido(territorioEn(territorios, lon, lat) ?? null);
  }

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
          aria-label={`Mapa con ${eventos.length} eventos en torno a ${etiquetaAño(año)}`}
          onClick={alTocar}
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
        {territorios && (
          <>
            <span>
              <i className="trazo" />
              Frontera
            </span>
            <span>
              <i className="trazo trazo-aproximado" />
              Aproximada
            </span>
          </>
        )}
      </div>

      {foto !== undefined && !sinFronteras && (
        <div className="territorio" aria-live="polite">
          <p className="territorio-foto">
            Fronteras de {etiquetaAño(foto)}
            {foto < año && <> · es la última foto anterior a {etiquetaAño(año)}</>}
            {foto > año && <> · es la primera foto disponible</>}
          </p>
          {elegido ? (
            <p>
              <strong>{elegido.nombre}</strong>
              {elegido.dependeDe && <> · depende de {elegido.dependeDe}</>}
              <span className="nota"> · {PRECISION[elegido.precision]}</span>
            </p>
          ) : (
            <p className="nota">{territorios ? 'Toca un territorio para ver su nombre.' : 'Cargando fronteras…'}</p>
          )}
        </div>
      )}
      {sinFronteras && (
        <p className="nota">No se han podido cargar las fronteras. El resto del mapa funciona igual.</p>
      )}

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
        Las fronteras son fotos de años concretos, no una serie continua, y las anteriores a la Edad Moderna son
        aproximadas. Los nombres de los territorios vienen de la fuente, en inglés, y todavía no están enlazados con
        la lista de entidades. Fuente:{' '}
        <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener noreferrer">
          historical-basemaps
        </a>{' '}
        (GPL-3.0).
      </p>
    </>
  );
}

import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { entidadesPorRegion, type Evento } from '../domain/consultas';
import { REGIONES, type EntidadPolitica, type Region } from '../domain/esquema';
import { etiquetaAño } from '../domain/fechas';
import {
  asignarTerritorios,
  fotoPara,
  territorioEn,
  territoriosDesdeGeoJson,
  type Territorio,
} from '../domain/fronteras';
import { atlas, COLOR_REGION } from './atlas';
import { MASCARA } from './mascaraTierra';

const ENCUADRES = {
  mundo: { nombre: 'Mundo', lon0: -125, lon1: 155, lat0: -48, lat1: 72 },
  eurasia: { nombre: 'Eurasia', lon0: -20, lon1: 146, lat0: 2, lat1: 62 },
  europa: { nombre: 'Europa', lon0: -12, lon1: 45, lat0: 33, lat1: 62 },
  america: { nombre: 'América', lon0: -125, lon1: -30, lat0: -45, lat1: 52 },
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

// Cada foto se pide una sola vez por sesión; el service worker la guarda para usarla sin conexión.
/**
 * El encuadre más cerrado en el que cabe el grueso de unos territorios. Se mira
 * el centro del territorio mayor, para que un imperio con posesiones lejanas no
 * obligue siempre al mapa del mundo.
 */
function encuadrePara(territorios: readonly Territorio[]): Encuadre | undefined {
  if (territorios.length === 0) return undefined;
  const area = (t: Territorio) => (t.caja[2] - t.caja[0]) * (t.caja[3] - t.caja[1]);
  const mayor = territorios.reduce((a, b) => (area(b) > area(a) ? b : a));
  const cabe = (e: Encuadre) => {
    const v = ENCUADRES[e];
    return mayor.caja[0] >= v.lon0 && mayor.caja[2] <= v.lon1 && mayor.caja[1] >= v.lat0 && mayor.caja[3] <= v.lat1;
  };
  return (['europa', 'america', 'eurasia'] as const).find(cabe) ?? 'mundo';
}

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

/** Hasta este número de entidades la lista se muestra entera, sin plegar por región. */
const LISTA_CORTA = 8;

export function VistaMapa({ año, eventos, entidades }: Props) {
  const [encuadre, setEncuadre] = useState<Encuadre>(() => encuadreInicial(eventos, año));
  const [territorios, setTerritorios] = useState<Territorio[] | null>(null);
  const [sinFronteras, setSinFronteras] = useState(false);
  const [entidadElegida, setEntidadElegida] = useState<string | null>(null);
  // Regiones desplegadas en la lista. Al cambiar de año la lista vuelve plegada.
  const [abiertas, setAbiertas] = useState<ReadonlySet<string>>(new Set());
  const lienzo = useRef<HTMLCanvasElement>(null);
  const marco = useRef<HTMLDivElement>(null);

  const { lat0, lat1 } = ENCUADRES.mundo;
  const fueraDelMundo = eventos.filter((e) => e.lat < lat0 || e.lat > lat1);

  const foto = fotoPara(atlas.fronteras, año);

  // El mapa solo representa las entidades de la lista: el resto de la foto no se dibuja.
  const asignados = useMemo(
    () => (territorios ? asignarTerritorios(territorios, entidades) : []),
    [territorios, entidades],
  );
  const enMapa = useMemo(() => new Set(asignados.map((a) => a.entidad)), [asignados]);
  const deLaElegida = asignados.filter((a) => a.entidad === entidadElegida);
  const dependientes = deLaElegida.filter((a) => !a.propio).length;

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

      // Territorios de las entidades de la lista. La elegida se colorea; las demás
      // quedan en tenue, con borde discontinuo si la frontera es aproximada.
      const acento = color('--acento');
      const marca = color('--marca');
      const dibujar = (elegidas: boolean) => {
        for (const { territorio: t, entidad, propio } of asignados) {
          const esElegida = entidad === entidadElegida;
          if (esElegida !== elegidas) continue;
          if (t.caja[2] < v.lon0 || t.caja[0] > v.lon1 || t.caja[3] < v.lat0 || t.caja[1] > v.lat1) continue;
          ctx.beginPath();
          for (const poligono of t.poligonos) {
            for (const anillo of poligono) {
              anillo.forEach(([lon, lat], i) => (i === 0 ? ctx.moveTo(x(lon), y(lat)) : ctx.lineTo(x(lon), y(lat))));
              ctx.closePath();
            }
          }
          ctx.fillStyle = esElegida ? marca : acento;
          ctx.globalAlpha = esElegida ? (propio ? 0.5 : 0.28) : 0.08;
          ctx.fill('evenodd');
          // Un territorio de muy pocos píxeles se rellena pero no se perfila.
          const tamaño = Math.max(x(t.caja[2]) - x(t.caja[0]), y(t.caja[1]) - y(t.caja[3]));
          if (tamaño < 6 && !esElegida) continue;
          ctx.strokeStyle = esElegida ? marca : acento;
          ctx.lineWidth = esElegida ? 1.4 : 0.8;
          ctx.globalAlpha = esElegida ? 1 : t.precision === 1 ? 0.45 : 0.75;
          ctx.setLineDash(t.precision === 1 && !esElegida ? [3, 3] : []);
          ctx.stroke();
        }
      };
      dibujar(false);
      dibujar(true); // la elegida, encima de las demás
      ctx.globalAlpha = 1;
      ctx.setLineDash([]);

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
  }, [año, eventos, encuadre, territorios, asignados, entidadElegida]);

  const grupos = useMemo(() => entidadesPorRegion(entidades, REGIONES), [entidades]);
  // Con pocas entidades no compensa plegar: se ven todas de un vistazo.
  const plegable = entidades.length > LISTA_CORTA;

  // Si la elegida está en una región plegada (se eligió tocando el mapa), se despliega.
  useEffect(() => {
    const region = entidades.find((e) => e.nombre === entidadElegida)?.region;
    if (region) setAbiertas((antes) => (antes.has(region) ? antes : new Set(antes).add(region)));
  }, [entidadElegida, entidades]);

  function alternar(region: string) {
    setAbiertas((antes) => {
      const despues = new Set(antes);
      if (!despues.delete(region)) despues.add(region);
      return despues;
    });
  }

  /** Elige una entidad (o la suelta si ya lo estaba) y lleva el mapa a donde se vea bien. */
  function elegir(nombre: string | null) {
    const nueva = nombre === entidadElegida ? null : nombre;
    setEntidadElegida(nueva);
    if (!nueva) return;
    const mejor = encuadrePara(asignados.filter((a) => a.entidad === nueva && a.propio).map((a) => a.territorio));
    if (mejor) setEncuadre(mejor);
    marco.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  /** Al tocar el mapa se elige la entidad a la que pertenece ese territorio. */
  function alTocar(e: MouseEvent<HTMLCanvasElement>) {
    const v = ENCUADRES[encuadre];
    const r = e.currentTarget.getBoundingClientRect();
    const lon = v.lon0 + ((e.clientX - r.left) / r.width) * (v.lon1 - v.lon0);
    const lat = v.lat1 - ((e.clientY - r.top) / r.height) * (v.lat1 - v.lat0);
    const tocado = territorioEn(asignados.map((a) => a.territorio), lon, lat);
    const dueña = asignados.find((a) => a.territorio === tocado)?.entidad ?? null;
    setEntidadElegida(dueña === entidadElegida ? null : dueña);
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
        {asignados.length > 0 && (
          <>
            <span>
              <i className="trazo trazo-aproximado" />
              Frontera aproximada
            </span>
            <span>
              <i className="punto punto-elegida" />
              Entidad elegida
            </span>
          </>
        )}
      </div>

      {fueraDelMundo.length > 0 && (
        <p className="nota">Fuera del mapa, por su latitud: {fueraDelMundo.map((e) => e.titulo).join(' · ')}.</p>
      )}

      {foto !== undefined && !sinFronteras && (
        <div className="territorio" aria-live="polite">
          <p className="territorio-foto">
            Fronteras de {etiquetaAño(foto)}
            {foto < año && <> · es la última foto anterior a {etiquetaAño(año)}</>}
            {foto > año && <> · es la primera foto disponible</>}
          </p>
          {!territorios ? (
            <p className="nota">Cargando fronteras…</p>
          ) : !entidadElegida ? (
            <p className="nota">Toca una entidad de la lista, o su territorio, para colorearla.</p>
          ) : deLaElegida.length === 0 ? (
            <p>
              <strong>{entidadElegida}</strong>
              <span className="nota"> · no aparece en las fronteras de {etiquetaAño(foto)}</span>
            </p>
          ) : (
            <p>
              <strong>{entidadElegida}</strong>
              <span className="nota">
                {' · '}en la fuente: {[...new Set(deLaElegida.filter((a) => a.propio).map((a) => a.territorio.nombre))].join(', ') || '—'}
                {deLaElegida.some((a) => !a.propio) &&
                  ` · más ${dependientes} ${dependientes === 1 ? 'territorio dependiente' : 'territorios dependientes'}`}
                {deLaElegida.some((a) => a.propio && a.territorio.precision === 1) && ' · frontera aproximada'}
              </span>
            </p>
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
        <div className="regiones">
          {grupos.map((g) => {
            const abierta = !plegable || abiertas.has(g.region);
            const conElegida = g.entidades.some((e) => e.nombre === entidadElegida);
            return (
              <section key={g.region} style={{ borderLeftColor: COLOR_REGION[g.region as Region] }}>
                {plegable ? (
                  <button className="region" aria-expanded={abierta} onClick={() => alternar(g.region)}>
                    <span>
                      {g.region}
                      {conElegida && !abierta && <i className="en-mapa elegida" aria-hidden="true" />}
                    </span>
                    <span className="vigencia">{g.entidades.length}</span>
                    {/* Plegada, la región sigue diciendo quién hay: los nombres en una línea. */}
                    {!abierta && <span className="resumen">{g.entidades.map((e) => e.nombre).join(' · ')}</span>}
                  </button>
                ) : (
                  <h4 className="region">{g.region}</h4>
                )}
                {abierta && (
                  <ul className="entidades">
                    {g.entidades.map((e) => (
                <li key={e.nombre}>
                  <button aria-pressed={e.nombre === entidadElegida} onClick={() => elegir(e.nombre)}>
                    <span>
                      <i className={enMapa.has(e.nombre) ? 'en-mapa' : 'en-mapa en-mapa-no'} aria-hidden="true" />
                      {e.nombre}
                      {e.desde === año && <span className="chip">nace</span>}
                      {e.hasta === año && <span className="chip tenue">termina</span>}
                    </span>
                    <span className="vigencia">
                      {etiquetaAño(e.desde)}–{e.hasta === undefined ? 'hoy' : etiquetaAño(e.hasta)}
                      {/* Si la vigencia cruza el cambio de era, se dice a qué lado cae el final. */}
                      {e.desde <= 0 && e.hasta !== undefined && e.hasta > 0 && ' d. C.'}
                    </span>
                  </button>
                </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
      <p className="nota">
        El mapa solo dibuja las entidades de esta lista; las que llevan un punto hueco no tienen territorio en la
        foto. Las fronteras son fotos de años concretos, no una serie continua, y las anteriores a la Edad Moderna
        son aproximadas. Fuente:{' '}
        <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noopener noreferrer">
          historical-basemaps
        </a>{' '}
        (GPL-3.0).
      </p>
    </>
  );
}

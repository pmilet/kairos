import { useState, type ReactNode } from 'react';
import { vecinos, type Evento } from '../domain/consultas';
import { REGIONES, type Region, type Tramo } from '../domain/esquema';
import { etiquetaAño, etiquetaFecha } from '../domain/fechas';
import { etiquetaTramo, eventosDelTramo, porRegion, type NivelVentana } from '../domain/tramos';
import { atlas, COLOR_REGION } from './atlas';

type Modo = 'ventana' | 'tramo';

const ORIGEN: Record<Tramo['origen'], string> = {
  asimov: 'Corte tomado de la cronología de Asimov.',
  aproximado: 'Corte aproximado: los del libro para esta época están sin comprobar.',
  propio: 'Corte propio: el libro termina en 1945.',
};

interface Props {
  año: number;
  tramo: Tramo | undefined;
  /** Las tres ventanas que corresponden a la época del año consultado. */
  ventanas: [number, number, number];
  nivel: NivelVentana;
  eventos: Evento[];
  alCambiarNivel: (n: NivelVentana) => void;
  alIr: (año: number) => void;
}

export function VistaSincronia({ año, tramo, ventanas, nivel, eventos, alCambiarNivel, alIr }: Props) {
  const [modo, setModo] = useState<Modo>('ventana');

  return (
    <>
      <div className="modos" role="group" aria-label="Cómo leer la sincronía">
        <button aria-pressed={modo === 'ventana'} onClick={() => setModo('ventana')}>
          Alrededor del año
        </button>
        <button aria-pressed={modo === 'tramo'} onClick={() => setModo('tramo')}>
          Época, por región
        </button>
      </div>

      {modo === 'ventana' ? (
        <PorVentana año={año} ventanas={ventanas} nivel={nivel} eventos={eventos} alCambiarNivel={alCambiarNivel} alIr={alIr} />
      ) : (
        <PorTramo año={año} tramo={tramo} alIr={alIr} />
      )}
    </>
  );
}

/** Lo que ocurre a ±N años, en una sola línea de tiempo. */
function PorVentana({ año, ventanas, nivel, eventos, alCambiarNivel, alIr }: Omit<Props, 'tramo'>) {
  const ventana = ventanas[nivel];
  // Agrupa por año conservando el orden cronológico que ya trae la sincronía.
  const grupos: { año: number; eventos: Evento[] }[] = [];
  for (const e of eventos) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.año === e.fecha.año) ultimo.eventos.push(e);
    else grupos.push({ año: e.fecha.año, eventos: [e] });
  }

  // Si el año consultado no tiene eventos, se marca su posición en la línea.
  const hayAñoConsultado = grupos.some((g) => g.año === año);
  const posicionMarca = hayAñoConsultado ? -1 : grupos.findIndex((g) => g.año > año);
  const marca = (
    <li className="fila fila-consultada" key="marca">
      <span className="fila-año">{etiquetaAño(año)}</span>
      <span className="marca">Año consultado</span>
    </li>
  );

  // Lo más próximo fuera de la ventana: adónde saltar hacia atrás y hacia delante.
  const { antes, despues } = vecinos(atlas, año, ventana);

  return (
    <>
      <div className="ventanas" role="group" aria-label="Ventana de años">
        <span>Ventana:</span>
        {ventanas.map((v, i) => (
          <button key={i} aria-pressed={i === nivel} onClick={() => alCambiarNivel(i as NivelVentana)}>
            ±{v}
          </button>
        ))}
      </div>

      <ul className="linea">
        {eventos.length === 0 && (
          <li className="fila">
            <span className="fila-año">—</span>
            <span className="nota">Ningún evento en ±{ventana} años. Debajo tienes lo más cercano.</span>
          </li>
        )}
        {grupos.map((g, i) => (
          <FilaAño key={g.año} año={g.año} consultado={g.año === año} antes={i === posicionMarca ? marca : null}>
            {g.eventos.map((e) => (
              <TarjetaEvento key={e.id} evento={e} mostrarRegion saltarA={g.año === año ? undefined : alIr} />
            ))}
          </FilaAño>
        ))}
        {!hayAñoConsultado && posicionMarca === -1 && eventos.length > 0 && marca}
      </ul>

      {(antes.length > 0 || despues.length > 0) && (
        <>
          <h3 className="titulo-seccion">Fuera de la ventana, lo más cercano</h3>
          <ul className="linea">
            {[antes, despues].map(
              (grupo) =>
                grupo.length > 0 && (
                  <FilaAño key={grupo[0].fecha.año} año={grupo[0].fecha.año} consultado={false} antes={null}>
                    {grupo.map((e) => (
                      <TarjetaEvento key={e.id} evento={e} mostrarRegion saltarA={alIr} />
                    ))}
                  </FilaAño>
                ),
            )}
          </ul>
        </>
      )}
    </>
  );
}

/** El tramo del año, recorrido región por región: la lectura de Asimov. */
function PorTramo({ año, tramo, alIr }: { año: number; tramo: Tramo | undefined; alIr: (año: number) => void }) {
  if (!tramo) {
    return <p className="nota">{etiquetaAño(año)} queda fuera de los tramos definidos.</p>;
  }
  const grupos = porRegion(eventosDelTramo(atlas, tramo), REGIONES);
  const sinContenido = REGIONES.filter((r) => !grupos.some((g) => g.region === r));

  return (
    <>
      <h3 className="titulo-seccion titulo-tramo">Tramo {etiquetaTramo(tramo)}</h3>
      {grupos.length === 0 && <p className="nota">Todavía no hay contenido en este tramo.</p>}

      {grupos.map((g) => (
        <section className="region" key={g.region}>
          <h4 style={{ borderLeftColor: COLOR_REGION[g.region as Region] }}>{g.region}</h4>
          <ul className="linea">
            {g.eventos.map((e) => (
              <FilaAño key={e.id} año={e.fecha.año} consultado={e.fecha.año === año} antes={null}>
                <TarjetaEvento evento={e} saltarA={e.fecha.año === año ? undefined : alIr} />
              </FilaAño>
            ))}
          </ul>
        </section>
      ))}

      {grupos.length > 0 && sinContenido.length > 0 && (
        <p className="nota">Sin contenido aún en este tramo: {sinContenido.join(', ')}.</p>
      )}
      <p className="nota">{ORIGEN[tramo.origen]}</p>
    </>
  );
}

function FilaAño({
  año,
  consultado,
  antes,
  children,
}: {
  año: number;
  consultado: boolean;
  antes: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      {antes}
      <li className={consultado ? 'fila fila-consultada' : 'fila'}>
        <span className="fila-año">{etiquetaAño(año)}</span>
        <div className="fila-eventos">{children}</div>
      </li>
    </>
  );
}

function TarjetaEvento({
  evento: e,
  mostrarRegion = false,
  saltarA,
}: {
  evento: Evento;
  mostrarRegion?: boolean;
  saltarA?: (año: number) => void;
}) {
  return (
    <div
      className={e.esFicha ? 'evento evento-ficha' : 'evento'}
      style={{ borderLeftColor: COLOR_REGION[e.region as Region] }}
    >
      <span className="evento-titulo">{e.titulo}</span>
      <span className="evento-meta">
        {mostrarRegion && <>{e.region} · </>}
        {etiquetaFecha(e.fecha)}
        {e.esFicha && ' · ficha'}
        {saltarA && (
          <>
            {' · '}
            <button className="enlace" onClick={() => saltarA(e.fecha.año)}>
              ir a {etiquetaAño(e.fecha.año)}
            </button>
          </>
        )}
        {e.fuente && (
          <>
            {' · '}
            <a href={e.fuente} target="_blank" rel="noopener noreferrer">
              fuente
            </a>
          </>
        )}
      </span>
    </div>
  );
}

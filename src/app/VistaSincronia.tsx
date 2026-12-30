import { VENTANAS, type Evento, type Ventana } from '../domain/consultas';
import { etiquetaAño, etiquetaFecha } from '../domain/fechas';
import { COLOR_REGION } from './atlas';

interface Props {
  año: number;
  ventana: Ventana;
  eventos: Evento[];
  alCambiarVentana: (v: Ventana) => void;
  alIr: (año: number) => void;
}

export function VistaSincronia({ año, ventana, eventos, alCambiarVentana, alIr }: Props) {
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

  return (
    <>
      <div className="ventanas" role="group" aria-label="Ventana de años">
        <span>Ventana:</span>
        {VENTANAS.map((v) => (
          <button key={v} aria-pressed={v === ventana} onClick={() => alCambiarVentana(v)}>
            ±{v}
          </button>
        ))}
      </div>

      <ul className="linea">
        {eventos.length === 0 && (
          <li className="fila">
            <span className="fila-año">—</span>
            <span className="nota">Ningún evento en ±{ventana} años. Prueba una ventana mayor.</span>
          </li>
        )}
        {grupos.map((g, i) => (
          <FilaAño key={g.año} grupo={g} consultado={g.año === año} antes={i === posicionMarca ? marca : null} alIr={alIr} />
        ))}
        {!hayAñoConsultado && posicionMarca === -1 && eventos.length > 0 && marca}
      </ul>
    </>
  );
}

function FilaAño({
  grupo,
  consultado,
  antes,
  alIr,
}: {
  grupo: { año: number; eventos: Evento[] };
  consultado: boolean;
  antes: React.ReactNode;
  alIr: (año: number) => void;
}) {
  return (
    <>
      {antes}
      <li className={consultado ? 'fila fila-consultada' : 'fila'}>
        <span className="fila-año">{etiquetaAño(grupo.año)}</span>
        <div className="fila-eventos">
          {grupo.eventos.map((e) => (
            <div
              key={e.id}
              className={e.esFicha ? 'evento evento-ficha' : 'evento'}
              style={{ borderLeftColor: COLOR_REGION[e.region] }}
            >
              <span className="evento-titulo">{e.titulo}</span>
              <span className="evento-meta">
                {e.region} · {etiquetaFecha(e.fecha)}
                {e.esFicha && ' · ficha'}
                {!consultado && (
                  <>
                    {' · '}
                    <button className="enlace" onClick={() => alIr(grupo.año)}>
                      ir a {etiquetaAño(grupo.año)}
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
          ))}
        </div>
      </li>
    </>
  );
}

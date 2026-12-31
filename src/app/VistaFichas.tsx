import { useState } from 'react';
import { eventoPorId, fichaMasCercana } from '../domain/consultas';
import type { Ficha, TipoRelacion } from '../domain/esquema';
import { ETIQUETA_PRECISION, etiquetaAño, etiquetaFecha } from '../domain/fechas';
import { atlas } from './atlas';

const ETIQUETA_RELACION: Record<TipoRelacion, string> = {
  causa: 'Causa',
  consecuencia: 'Consecuencia',
  contrapunto: 'Contrapunto',
  contexto: 'Contexto',
};

export function VistaFichas({ año, fichas, alIr }: { año: number; fichas: Ficha[]; alIr: (año: number) => void }) {
  // La primera ficha del año se abre sola; el resto, al tocarlas.
  const [abiertas, setAbiertas] = useState<Set<string>>(() => new Set(fichas.slice(0, 1).map((f) => f.id)));

  if (fichas.length === 0) {
    const cercana = fichaMasCercana(atlas, año);
    return (
      <div className="vacio">
        <p>No hay fichas para {etiquetaAño(año)}.</p>
        {cercana && (
          <>
            <p>
              La más cercana es <strong>{cercana.titulo}</strong>, {Math.abs(cercana.fecha.año - año)} años{' '}
              {cercana.fecha.año > año ? 'después' : 'antes'}.
            </p>
            <button className="salto" onClick={() => alIr(cercana.fecha.año)}>
              Ir a {etiquetaAño(cercana.fecha.año)}
            </button>
          </>
        )}
        <p className="nota">La sincronía y las entidades vigentes sí se calculan para cualquier año.</p>
      </div>
    );
  }

  function alternar(id: string) {
    setAbiertas((previas) => {
      const nuevas = new Set(previas);
      if (nuevas.has(id)) nuevas.delete(id);
      else nuevas.add(id);
      return nuevas;
    });
  }

  return (
    <div className="fichas">
      {fichas.map((f) => {
        const abierta = abiertas.has(f.id);
        return (
          <article className="ficha" key={f.id}>
            <div className="meta">
              <span className="chip">{etiquetaFecha(f.fecha)}</span>
              <span className="chip tenue">precisión: {ETIQUETA_PRECISION[f.fecha.precision]}</span>
              <span className="chip tenue">{f.region}</span>
            </div>
            <h2>{f.titulo}</h2>
            <p className="nota">{f.lugar.nombre}</p>
            <p>{f.quePaso}</p>
            <button className="alternar" aria-expanded={abierta} onClick={() => alternar(f.id)}>
              {abierta ? 'Ocultar lectura' : 'Por qué es fecha y lecturas'}
            </button>

            {abierta && (
              <div className="detalle">
                <h3>Por qué es fecha</h3>
                <p className="porque">{f.porQueEsFecha}</p>
                {f.notaFecha && <p className="nota">{f.notaFecha}</p>}

                <h3>Lecturas</h3>
                {f.lecturas.map((l) => (
                  <div className="lectura" key={`${l.autor}-${l.obra}`}>
                    <div className="lectura-autor">
                      {l.autor} <span className="chip tenue">{l.tipo}</span>
                    </div>
                    <div className="lectura-obra">
                      <cite>{l.obra}</cite>
                      {l.ref && <> · {l.ref}</>}
                      {' · '}
                      {l.url ? (
                        <a href={l.url} target="_blank" rel="noopener noreferrer">
                          {l.acceso === 'directo' ? 'leer la obra' : 'a través de terceros'}
                        </a>
                      ) : (
                        'sin enlace'
                      )}
                    </div>
                    <p>{l.tesis}</p>
                  </div>
                ))}

                {f.relaciones.length > 0 && (
                  <>
                    <h3>Fechas relacionadas</h3>
                    <ul className="relaciones">
                      {f.relaciones.map((r) => {
                        const otro = eventoPorId(atlas, r.id);
                        if (!otro) return null;
                        return (
                          <li key={r.id}>
                            <span className={`chip relacion-${r.tipo}`}>{ETIQUETA_RELACION[r.tipo]}</span>
                            <button className="enlace" onClick={() => alIr(otro.fecha.año)}>
                              {etiquetaFecha(otro.fecha)} · {otro.titulo.split(':')[0]}
                            </button>
                            {r.nota && <span className="nota">{r.nota}</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

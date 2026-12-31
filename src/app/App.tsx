import { useCallback, useEffect, useState } from 'react';
import { entidadesVigentes, fichasDe, sincronia } from '../domain/consultas';
import { eraDe, etiquetaAño, interpretarAño, numeroDeAño } from '../domain/fechas';
import { etiquetaTramo, tramoDe, ventanasPara, type NivelVentana } from '../domain/tramos';
import { atlas } from './atlas';
import { Buscador } from './Buscador';
import { VistaFichas } from './VistaFichas';
import { VistaMapa } from './VistaMapa';
import { VistaSincronia } from './VistaSincronia';

type Pestaña = 'fichas' | 'sincronia' | 'mapa';

const PESTAÑAS: { id: Pestaña; nombre: string }[] = [
  { id: 'fichas', nombre: 'Fichas' },
  { id: 'sincronia', nombre: 'Mientras tanto' },
  { id: 'mapa', nombre: 'Mapa' },
];

const AÑO_INICIAL = 751;

/** El año viaja en el hash (#y751, #y-43) para poder guardar y compartir la consulta. */
function añoDelHash(): number | null {
  const m = window.location.hash.match(/^#y(-?\d{1,5})$/);
  return m ? interpretarAño(m[1]) : null;
}

export function App() {
  const [año, setAño] = useState(() => añoDelHash() ?? AÑO_INICIAL);
  const [nivel, setNivel] = useState<NivelVentana>(1);
  const [pestaña, setPestaña] = useState<Pestaña>('fichas');

  const irA = useCallback((nuevo: number) => {
    setAño(nuevo);
    window.history.replaceState(null, '', `#y${nuevo}`);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const alCambiar = () => {
      const a = añoDelHash();
      if (a !== null) setAño(a);
    };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const fichas = fichasDe(atlas, año);
  // La ventana depende de la época: ±10 años no dicen nada en el Neolítico.
  const ventanas = ventanasPara(atlas, año);
  const ventana = ventanas[nivel];
  const eventos = sincronia(atlas, año, ventana);
  const entidades = entidadesVigentes(atlas, año);
  const tramo = tramoDe(atlas, año);

  return (
    <div className="app">
      <Buscador año={año} alIr={irA} />

      <header className="ancla">
        <span className="ancla-año">{numeroDeAño(año)}</span>
        <span className="ancla-era">{eraDe(año)}</span>
      </header>
      <p className="resumen">
        {fichas.length} {fichas.length === 1 ? 'ficha' : 'fichas'} · {eventos.length} {eventos.length === 1 ? 'evento' : 'eventos'} en ±{ventana} años ·{' '}
        {entidades.length} {entidades.length === 1 ? 'entidad vigente' : 'entidades vigentes'}
        {tramo && <> · tramo {etiquetaTramo(tramo)}</>}
      </p>

      <div className="pestañas" role="tablist" aria-label="Vistas">
        {PESTAÑAS.map((p) => (
          <button
            key={p.id}
            role="tab"
            id={`pestaña-${p.id}`}
            aria-selected={pestaña === p.id}
            aria-controls={`panel-${p.id}`}
            onClick={() => setPestaña(p.id)}
          >
            {p.nombre}
          </button>
        ))}
      </div>

      <section role="tabpanel" id={`panel-${pestaña}`} aria-labelledby={`pestaña-${pestaña}`}>
        {pestaña === 'fichas' && <VistaFichas key={año} año={año} fichas={fichas} alIr={irA} />}
        {pestaña === 'sincronia' && (
          <VistaSincronia
            año={año}
            tramo={tramo}
            ventanas={ventanas}
            nivel={nivel}
            eventos={eventos}
            alCambiarNivel={setNivel}
            alIr={irA}
          />
        )}
        {pestaña === 'mapa' && <VistaMapa key={año} año={año} eventos={eventos} entidades={entidades} />}
      </section>

      <footer className="pie">
        Kairos · consulta de {etiquetaAño(año)} · Las fichas llevan lecturas con fuente; los eventos de contexto enlazan
        a Wikipedia como fuente provisional.
      </footer>
    </div>
  );
}

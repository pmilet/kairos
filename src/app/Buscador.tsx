import { useEffect, useState, type FormEvent } from 'react';
import { etiquetaAño, interpretarAño } from '../domain/fechas';

const AYUDA = 'Escribe un año. Acepta «44 a. C.» o el año astronómico «-43».';

export function Buscador({ año, alIr }: { año: number; alIr: (año: number) => void }) {
  const [texto, setTexto] = useState(etiquetaAño(año));
  const [error, setError] = useState(false);

  // Si el año cambia desde fuera (un salto desde otra vista), el campo lo refleja.
  useEffect(() => {
    setTexto(etiquetaAño(año));
    setError(false);
  }, [año]);

  function enviar(e: FormEvent) {
    e.preventDefault();
    const interpretado = interpretarAño(texto);
    if (interpretado === null) {
      setError(true);
      return;
    }
    setError(false);
    alIr(interpretado);
  }

  return (
    <div className="buscador">
      <form onSubmit={enviar} autoComplete="off">
        <label htmlFor="año" className="solo-lectores">
          Año
        </label>
        <input
          id="año"
          inputMode="text"
          enterKeyHint="go"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Año: 751, 44 a. C., -43"
          aria-invalid={error}
          aria-describedby="ayuda-año"
        />
        <button type="submit">Ir</button>
      </form>
      <p id="ayuda-año" className={error ? 'ayuda error' : 'ayuda'}>
        {error ? 'No reconozco ese año. Prueba «751», «44 a. C.» o «-43».' : AYUDA}
      </p>
    </div>
  );
}

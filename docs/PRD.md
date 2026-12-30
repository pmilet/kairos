# Kairos — PRD del piloto

Estado: piloto en construcción · Última revisión: 30 de diciembre de 2026

## 1. Qué es

Kairos es una herramienta personal de consulta histórica para el móvil. Se escribe un año y la app responde a cuatro preguntas:

1. **Qué pasó** ese año.
2. **Dónde** ocurrió.
3. **Qué ocurría a la vez** en el resto del mundo.
4. **Por qué esa fecha se convirtió en fecha**: quién la ha contado, con qué intención y quién lo ha discutido.

Parte de tres referencias, y cada una aporta una capa:

| Referencia | Capa | En la app |
| --- | --- | --- |
| *Quand l'histoire fait dates* (Patrick Boucheron) | Interpretación: la fecha es una construcción | Lecturas de cada ficha |
| *Asimov's Chronology of the World* | Sincronía narrativa | Vista «Mientras tanto» |
| Chronas | Geografía | Vista «Mapa» |

La unidad del modelo es **la fecha como interpretación**, no el evento como hecho. Una fecha sin lecturas es solo un hecho, y por eso el build la rechaza.

### Sobre el nombre

*Kairós* es en griego el momento oportuno, decisivo por sí mismo. La tesis de la app es la contraria: una fecha se vuelve decisiva después, cuando alguien la convierte en relato. El nombre afirma lo que las lecturas se dedican a matizar; la contradicción es deliberada.

## 2. Para quién y cómo se usa

Un solo usuario, desde el móvil, como referencia puntual. Importan la información y la sencillez de uso; no hay cuentas, ajustes ni contenido social.

Flujo de consulta, en tres pantallas como máximo:

1. Escribo un año (o salto desde otra fecha).
2. Leo las fichas del año: qué pasó, por qué es fecha, lecturas.
3. Paso a «Mientras tanto» o al mapa para situarla.

## 3. Dos contextos delimitados

```mermaid
flowchart LR
  subgraph Autoría
    S[Spec] --> A[Agente + revisión]
    A --> Y[content/*.yaml]
  end
  subgraph Build
    Y --> V{Esquema e invariantes}
    V -- válido --> J[atlas.json]
    V -- error --> X[No se publica]
  end
  subgraph Consulta
    J --> P[PWA estática]
  end
```

- **Autoría**: el contenido es código. Vive en el repo como YAML y entra por pull request.
- **Consulta**: PWA estática de solo lectura. Sin backend y sin LLM en tiempo de consulta.

El único acoplamiento entre los dos es el **contrato de datos** (`src/domain/esquema.ts`). El piloto implementa el build y la consulta con contenido escrito a mano; la autoría asistida es la fase siguiente (§9).

## 4. Lenguaje ubicuo

| Término | Significado |
| --- | --- |
| **Ficha** | Agregado raíz: una fecha con su hecho, su lugar, su porqué y sus lecturas |
| **Lectura** | Interpretación de la fecha, con autor, obra, tesis y fuente. De tipo *fuente* (el relato de época) o *historiografía* (quien lo estudia) |
| **Relación** | Vínculo tipado de una ficha con otra fecha: *causa*, *consecuencia*, *contrapunto* o *contexto* |
| **Evento de contexto** | Hecho ligero (una línea y una fuente) que alimenta la sincronía y el mapa sin ser ficha |
| **Entidad política** | Reino, imperio o Estado con un intervalo de vigencia |
| **Sincronía** | Proyección calculada: lo que ocurre a ±N años de un año. No se persiste |
| **Spec** | Petición de contenido que inicia la autoría (§9) |

## 5. Contrato de datos

### Fechas

- El año es un **entero astronómico**: el 1 a. C. es `0` y el 44 a. C. es `-43`. Así la aritmética de ventanas e intervalos funciona sin casos especiales, cosa que ISO 8601 y las fechas de JavaScript no garantizan antes de Cristo.
- Toda fecha declara su **precisión**: `dia`, `mes`, `año` o `circa`. La precisión manda sobre los campos: una fecha de precisión `año` no puede llevar mes.

### Ficha (un fichero por ficha en `content/fechas/`)

```yaml
id: 751-talas
titulo: "Batalla de Talas: abasíes frente a los Tang"
fecha: { año: 751, mes: 7, precision: mes }
notaFecha: Mes según la tradición; la localización exacta se discute.
lugar: { nombre: Valle del Talas, lat: 42.9, lon: 71.37 }
region: Asia central
quePaso: …
porQueEsFecha: …
lecturas:
  - tipo: historiografía
    autor: Jonathan M. Bloom
    obra: Paper Before Print
    ref: Yale University Press, 2001
    tesis: …
    url: https://…
relaciones:
  - { tipo: contrapunto, id: 755-anlushan, nota: … }
```

El tipo de una relación dice qué es **el otro evento** respecto de la ficha: `causa` significa que el otro contribuye a explicar esta fecha; `consecuencia`, que se sigue de ella.

### Evento de contexto (`content/contexto/*.yaml`, una lista por fichero)

```yaml
- { id: 750-zab, fecha: { año: 750, mes: 1, precision: mes }, titulo: …, region: Islam, lat: 36.0, lon: 43.6, fuente: https://… }
```

### Entidad política (`content/entidades.yaml`)

```yaml
- { nombre: Califato abasí, desde: 750, hasta: 1258 }
```

## 6. Invariantes que el build hace cumplir

Si falla una sola, no se genera el JSON y el pull request queda en rojo.

1. El contenido cumple el esquema; no se admiten campos desconocidos.
2. Los ids son únicos en todo el atlas (fichas y contexto comparten espacio).
3. La fecha es coherente con su precisión y el día existe en su mes.
4. Toda ficha tiene al menos una lectura, y al menos una enlaza su fuente.
5. Todo evento de contexto lleva una fuente con `https`.
6. Las relaciones apuntan a ids que existen, sin repetirse ni apuntarse a sí mismas.
7. Una `causa` no puede ser posterior a la ficha, ni una `consecuencia` anterior.
8. Ninguna entidad empieza después de terminar; los nombres no se repiten.

El JSON generado está ordenado de forma determinista: el mismo contenido produce siempre el mismo fichero.

## 7. Arquitectura

- **Núcleo determinista** en `src/domain/`: fechas, consultas (sincronía, fichas, entidades vigentes) y validación. TypeScript puro, sin dependencias de interfaz, con tests.
- **Build de contenido** en `scripts/build-content.ts`: lee el YAML, valida y escribe `src/generated/atlas.json`.
- **PWA** en `src/app/`: React y Vite. Importa el JSON, lo empaqueta y funciona sin conexión mediante un service worker.

### Decisiones

| Decisión | Motivo | Cuándo revisarla |
| --- | --- | --- |
| Núcleo en TypeScript y no en C# | La sincronía se recalcula en el móvil al cambiar año o ventana. Con C# en el build habría dos implementaciones de la misma lógica. Es una excepción consciente a la regla de núcleo en C# del resto del portfolio | Si aparece un backend |
| El JSON va empaquetado en la app | Es el corte más fino: sin peticiones, sin caché propia, offline por construcción | Cuando el contenido pese lo bastante como para retrasar la carga; entonces, índices por siglo bajo demanda |
| Mapa de puntos, sin fronteras | Las geometrías históricas son la parte más cara y discutible. Para consulta puntual basta situar los hechos | Tras el piloto (§10) |
| Fuentes tipográficas servidas desde la app | Una PWA offline no puede depender de un CDN de fuentes | — |
| El año viaja en el hash (`#y751`) | Funciona igual en Pages y en SWA, sin reglas de reescritura | — |

## 8. Alojamiento

**Piloto en GitHub Pages**, con repo público. El workflow separa `build` (valida, prueba y construye) de `deploy` (publica). La ruta base llega por `BASE_PATH`, de modo que el sitio no sabe dónde está alojado.

**Migración a Azure Static Web Apps** cuando aparezca una de estas necesidades, y no antes:

1. **Acceso restringido**: que el sitio solo lo vea su dueño.
2. **Vista previa por pull request**: revisar las fichas generadas ya renderizadas antes de fusionar. Es la que previsiblemente llegará primero, con la autoría asistida.
3. **API en tiempo de consulta**: por ejemplo, lecturas generadas al vuelo a través del AI Gateway.

Migrar consiste en sustituir el job `deploy` y añadir el token de SWA como secreto. Coste conocido: al cambiar de URL hay que reinstalar la PWA en el móvil.

## 9. Fase siguiente: autoría asistida

Fuera del alcance del piloto. Queda aquí el contrato para no rediseñarlo.

### Dos tipos de spec, un mismo pipeline

```yaml
kind: fecha
id: 1492-granada
fecha: { año: 1492, mes: 1, dia: 2, precision: dia }
lugar: Granada
angulo: Fin de al-Ándalus como relato fundacional
```

```yaml
kind: coleccion
id: mediterraneo-s15
periodo: [1400, 1500]
region: mediterraneo
criterio: Fechas que reconfiguran el equilibrio cristiandad–islam
max: 15
```

### Flujo

1. La spec llega como fichero en el repo o como issue (formulario con los mismos campos, pensado para el móvil).
2. Un agente la enriquece: ficha, lecturas con fuentes y eventos de contexto para la sincronía.
3. El resultado entra como pull request y pasa por las invariantes de §6.
4. Revisión humana y fusión. La revisión es el control de veracidad; el build solo garantiza la forma.

Una **colección** pasa por **dos puertas**: primero se revisa la lista de fechas propuesta (como specs individuales) y solo después se generan las fichas. Así no se revisan quince fichas sobre una selección que no se comparte.

### Requisitos ya identificados

- **Solo el dueño dispara el pipeline.** El repo es público y cualquiera puede abrir un issue: el workflow debe filtrar por autor.
- **El LLM nunca está en el camino crítico.** Genera contenido que se revisa; no participa en la consulta ni en la validación.
- **Nada generado se publica sin fuente enlazada** (invariante 4).

## 10. Fuera del alcance del piloto

- Fronteras históricas en el mapa. Opción intermedia a evaluar: una capa de fondo por siglo tomada de una fuente abierta, sin vincularla a las entidades del modelo.
- Autoría asistida e issue como spec (§9).
- Búsqueda por texto, por lugar o por persona.
- Navegación por relaciones como grafo.

## 11. Preguntas abiertas

1. **Fuentes del contexto.** Los eventos de contexto enlazan a Wikipedia. ¿Vale como fuente definitiva para ese nivel o se exige fuente académica también ahí?
2. **Fronteras.** La licencia y la calidad de las fuentes abiertas de geometrías históricas están sin verificar. Es condición previa para decidir sobre el mapa.
3. **Regiones.** Hoy `region` es texto libre con un color asociado en la app. ¿Lista cerrada validada por el esquema?
4. **Ámbito inicial del contenido.** La propuesta es crecer desde el Mediterráneo entre 1000 y 1600 antes de abrir a todo el mundo; las dos fichas de 751 son solo la prueba del bucle.
5. **Licencia.** El repo es público sin licencia, es decir, con todos los derechos reservados. Revisar si se quiere permitir la reutilización del código o de las fichas.

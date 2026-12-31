# Kairos — PRD del piloto

Estado: piloto desplegado en GitHub Pages · Última revisión: 30 de diciembre de 2026

## 1. Qué es

Kairos es una herramienta personal de consulta histórica para el móvil. Se escribe un año y la app responde a cuatro preguntas:

1. **Qué pasó** ese año.
2. **Dónde** ocurrió.
3. **Qué ocurría a la vez** en el resto del mundo.
4. **Por qué esa fecha se convirtió en fecha**: quién la ha contado, con qué intención y quién lo ha discutido.

Parte de tres referencias, y cada una aporta una capa:

| Referencia | Capa | En la app |
| --- | --- | --- |
| *Quand l'histoire fait dates* (Patrick Boucheron) | Interpretación: la fecha es una construcción | Lecturas de cada ficha. Cobertura de sus episodios en [`serie-boucheron.md`](serie-boucheron.md) |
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
| **Tramo** | Periodo en que se divide el tiempo; cada año pertenece a uno. Con la región, forma la rejilla del plan editorial (§5 bis) |
| **Región** | Una de las zonas de la lista cerrada por las que se recorre el mundo dentro de un tramo |
| **Spec** | Petición de contenido que inicia la autoría (§9) |

## 5. Contrato de datos

### Fechas

- El año es un **entero astronómico**: el 1 a. C. es `0` y el 44 a. C. es `-43`. Así la aritmética de ventanas e intervalos funciona sin casos especiales, cosa que ISO 8601 y las fechas de JavaScript no garantizan antes de Cristo.
- Toda fecha declara su **precisión**: `dia`, `mes`, `año` o `circa`. La precisión manda sobre los campos: una fecha de precisión `año` no puede llevar mes.

### Ficha (un fichero por ficha en `content/fechas/`)

```yaml
id: 751-talas
titulo: "Batalla de Talas: abasíes frente a los Tang"
rotulo: Talas          # opcional: nombre corto para el mapa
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
    acceso: indirecto    # directo: abre la obra; indirecto: reseña, resumen o cita de un tercero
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
- { nombre: Quinta República francesa, desde: 1958 }   # sin `hasta`: sigue vigente
```

## 5 bis. Estructura editorial: tramos y regiones

Kairos adopta la **estructura** de la cronología de Asimov y nada de su texto: el tiempo se divide en tramos, largos al principio y cada vez más cortos, y dentro de cada tramo se recorre el mundo región por región. El contenido se redacta siempre desde otras fuentes.

### Tramos (`content/tramos.yaml`)

El fichero lista los años en que empieza cada tramo. Un tramo va desde su corte hasta el siguiente, sin incluirlo: 1492 cae en 1450–1500 y 1500 en 1500–1550.

| Época | División | Procedencia |
| --- | --- | --- |
| 20000 – 10000 a. C. | Un solo tramo | Propia: abierto para la ficha de Lascaux |
| Antes de 600 a. C. | Milenios desde 10000 a. C. hasta 4000 a. C., medios milenios hasta 1000 a. C., siglos después | Aproximada: los cortes del libro están sin comprobar |
| 600 a. C. – 1700 | Cada 50 años | Asimov |
| 1700 – 1800 | Cada 25 años | Asimov |
| 1800 – 1880 | Cada 20 años | Asimov |
| 1880 – 1910 | Cada 10 años | Asimov |
| 1910 – 1945 | 1910–1914, 1914–1920, 1920–1930, 1930–1939, 1939–1945 | Asimov |
| Desde 1945 | Décadas | Propia: el libro termina en 1945 |

Los cortes atribuidos a Asimov proceden del esquema del libro publicado por un lector, no del índice original. Conviene cotejarlos con un ejemplar.

### Regiones

`region` es una lista cerrada, definida en `src/domain/esquema.ts` y validada por el build. Su orden es el orden de lectura dentro de un tramo. Ampliarla es una decisión editorial que se toma en un pull request, no al escribir una ficha.

«Oriente Próximo» e «Islam» se reparten la misma zona según la época. «Oriente Próximo» cubre Mesopotamia, Anatolia, el Levante, Arabia e Irán en la Antigüedad y desde 1918; entre 622 y 1918 esa zona se lee como «Islam», el mundo islámico como espacio político. «Corea» y «Oceanía» se añadieron al llegar el siglo XX: no cabían en ninguna otra.

### Dos lecturas de la sincronía

- **Alrededor del año**: tres ventanas a elegir, en una sola línea de tiempo. Son ±5, ±10 y ±25 años en los tramos de medio siglo o menos, y crecen en proporción en los más largos: ±10, ±20 y ±50 en un tramo de un siglo; ±100, ±200 y ±500 en uno de un milenio. Responde a «qué pasaba cerca de esta fecha». Debajo se ofrece lo más cercano fuera de la ventana, hacia atrás y hacia delante, para que ningún año sea un callejón sin salida.
- **Época, por región**: el tramo del año, agrupado por región. Responde a «qué pasaba en esta época» y es la lectura de Asimov.

### Escalera de fechas

La cantidad de fechas crece hacia el presente. Hasta 1970 no hace falta una escala aparte: como los tramos son cada vez más cortos, basta una **cuota mínima por tramo**. Desde 1970 los tramos son décadas y ya no se acortan, así que la que sube es la cuota.

| Tramos | Cuota | Fechas por siglo, aproximadamente |
| --- | --- | --- |
| Antes de 600 a. C. | 4 | 4 por milenio, por medio milenio o por siglo, según el tramo |
| 600 a. C. – 1700 | 4 | 8 |
| 1700 – 1800 | 4 | 16 |
| 1800 – 1900 | 6 | 36 |
| 1900 – 1970 | 6 | 70 |
| 1970 – 1990 | 14 | 140 |
| 1990 – 2010 | 18 | 180 |
| Desde 2010 | 22 | 220 |

La cuota es un mínimo: un tramo trabajado a fondo puede tener muchas más. Como mucho la mitad de las fechas de un tramo caen en Europa e Iberia. Estas fechas entran como eventos de contexto y se revisan en el pull request, no en una lista previa.

### Cobertura

La rejilla tramo × región es el plan editorial. El build calcula cuántas fichas y eventos de contexto hay en cada celda, lo imprime y, en GitHub Actions, lo añade al resumen de la ejecución. Las celdas vacías son el trabajo pendiente.

## 5 ter. Fronteras históricas

El mapa dibuja el territorio de las entidades vigentes en el año, debajo de los eventos. Solo esas: lo que la fuente trae de más no se representa.

- **Fuente**: [historical-basemaps](https://github.com/aourednik/historical-basemaps), GPL-3.0. Son 57 **fotos** del mundo entre 8000 a. C. y 2012, no una serie continua.
- **Última foto anterior**: para cada año se usa la última foto que no es posterior a él, y el mapa lo dice («Fronteras de 700 · es la última foto anterior a 751»). Unas fronteras atrasadas son solo viejas; unas adelantadas enseñarían estados que aún no existían. Hay huecos largos: entre 1815 y 1871 no hay ninguna foto, así que 1848 se ve con las fronteras de 1815.
- **Precisión**: cada territorio declara la de su frontera. Las aproximadas se dibujan con línea discontinua. La fuente advierte que su precisión es de escala mundial o continental.
- **Generación**: `scripts/build-fronteras.mjs` simplifica los ficheros de la fuente y los deja en `public/fronteras/`. Se ejecuta a mano cuando cambia la fuente; el resultado se guarda en el repo junto a `FUENTE.md`, que anota la versión usada.
- **Carga**: las fotos no van empaquetadas en la app. Cada una se descarga la primera vez que se consulta y queda guardada para usarla sin conexión.
- **Elegir una entidad**, en la lista o tocando su territorio, la colorea y lleva el mapa al encuadre donde mejor se ve. Volver a tocarla la suelta.

### Enlace entre entidades y territorios

La fuente nombra los territorios en inglés y de forma distinta según la foto (`Castile`, `Castille`, `Spain`). Cada entidad de `content/entidades.yaml` lista en `mapa` los nombres que la fuente le da:

```yaml
- { nombre: Corona de Castilla, region: Iberia, desde: 1230, hasta: 1715, mapa: ["Castile", "Castille", "Spain"] }
```

- Un territorio es de la entidad que lo nombra. Si ninguna lo nombra pero sí a su señor, se le atribuye como **dependiente** y se colorea más tenue.
- Dos entidades pueden compartir territorio: la colonia y el estado que la sucede el mismo año.
- Una entidad sin `mapa`, o cuyo territorio no está en la foto que toca, sigue en la lista con un punto hueco, y al elegirla se dice que no aparece. Pasa con lo que nace después de la foto (el califato abasí en 751, visto con las fronteras de 700) y con lo que la fuente no distingue (los dos Vietnam, Biafra, la Confederación Germánica).
- Las vigencias salen de nuestro contenido, no de la fuente, que solo dice quién aparece en cada foto.
- Cada entidad lleva una región de la misma lista cerrada que los eventos. La lista de entidades vigentes se agrupa por región: con más de ocho entidades las regiones salen plegadas, cada una con sus nombres en una línea, y se despliegan al tocarlas o al elegir en el mapa un territorio suyo.
- El build comprueba que cada nombre de `mapa` existe en alguna foto.

Desajustes conocidos de la fuente, que el contenido no corrige:

- Rotula «Sui Empire» la China de la foto de 700 y «Zhoa» el Estado del río Amarillo ya en la de 1500 a. C. En ambos casos el territorio se atribuye a la entidad que lo ocupaba (Tang, Shang).
- La foto de 1400 sigue dibujando China y Corea dentro del «Great Khanate» mongol, caído en 1368. La China Ming y la Corea Joseon de esos años quedan sin territorio hasta la foto de 1492.
- La foto de 1200 rotula Egipto como fatimí cuando ya era ayubí, y la de 2000 a. C. pone «Ur» donde en 1753 a. C. estaba la Babilonia de Hammurabi.
- La foto de 1930 rotula «White Russia» casi toda la Unión Soviética; ese nombre se atribuye a la URSS, que desde 1922 ocupaba también el territorio de los blancos de la foto de 1920.
- La foto de 1914 sigue llamando «Manchu Empire» a la China republicana, la de 1938 dibuja Manchuria dentro del Imperio del Japón y la de 1900 no distingue el Estado Libre del Congo, que queda sin territorio.

## 6. Invariantes que el build hace cumplir

Si falla una sola, no se genera el JSON y el pull request queda en rojo.

1. El contenido cumple el esquema; no se admiten campos desconocidos.
2. Los ids son únicos en todo el atlas (fichas y contexto comparten espacio).
3. La fecha es coherente con su precisión y el día existe en su mes.
4. Toda ficha tiene al menos una lectura, y al menos una enlaza su fuente. Cada enlace declara si su `acceso` es directo o indirecto.
5. Todo evento de contexto lleva una fuente con `https`.
6. Las relaciones apuntan a ids que existen, sin repetirse ni apuntarse a sí mismas.
7. Una `causa` no puede ser posterior a la ficha, ni una `consecuencia` anterior.
8. Ninguna entidad empieza después de terminar; los nombres no se repiten.
9. La región de cada ficha y evento pertenece a la lista cerrada.
10. Los cortes de los tramos son crecientes y los tramos cubren el tiempo sin huecos ni solapes.
11. Todo nombre de `mapa` de una entidad existe en alguna foto de fronteras.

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
| El mapa solo dibuja las entidades del contenido, enlazadas a mano con los nombres de la fuente | El mapa enseña lo que el atlas menciona y nada más; el enlace a mano es barato con pocas entidades y lo vigila el build (§5 ter) | Si las entidades pasan de unos cientos o la fuente cambia de nombres |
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
id: tramo-1450
tramo: 1450            # el tramo 1450–1500, como un capítulo de Asimov
regiones: todas        # o una lista, para rellenar celdas concretas
criterio: Fechas que cambian el equilibrio de cada región
max: 15
```

### Flujo

1. La spec llega como fichero en el repo o como issue (formulario con los mismos campos, pensado para el móvil).
2. Un agente la enriquece: ficha, lecturas con fuentes y eventos de contexto para la sincronía.
3. El resultado entra como pull request y pasa por las invariantes de §6.
4. Revisión humana y fusión. La revisión es el control de veracidad; el build solo garantiza la forma.

Una **colección** cubre un tramo, entero o por regiones, y pasa por **dos puertas**: primero se revisa la lista de fechas propuesta por región (como specs individuales) y solo después se generan las fichas. Así no se revisan quince fichas sobre una selección que no se comparte.

### Requisitos ya identificados

- **Solo el dueño dispara el pipeline.** El repo es público y cualquiera puede abrir un issue: el workflow debe filtrar por autor.
- **El LLM nunca está en el camino crítico.** Genera contenido que se revisa; no participa en la consulta ni en la validación.
- **Nada generado se publica sin fuente enlazada** (invariante 4).

## 10. Fuera del alcance del piloto

- Zoom libre en el mapa: hoy hay cuatro encuadres fijos.
- Autoría asistida e issue como spec (§9).
- Búsqueda por texto, por lugar o por persona.
- Navegación por relaciones como grafo.

## 11. Preguntas abiertas

1. **Fuentes del contexto.** Los eventos de contexto enlazan a Wikipedia. ¿Vale como fuente definitiva para ese nivel o se exige fuente académica también ahí?
2. **Fronteras.** Resuelta la fuente y la licencia (§5 ter). Queda decidir si la simplificación actual basta al acercarse a Europa, y qué hacer con las entidades que la fuente no distingue.
3. **Regiones.** La lista cerrada mezcla zonas geográficas con una entidad política (Bizancio) y una civilización (Islam), y «Oriente Próximo» e «Islam» se reparten la misma zona según la época. Revisarla cuando el contenido crezca.
4. **Orden de crecimiento.** Con la rejilla en marcha, decidir por qué tramos empezar. La propuesta sigue siendo el Mediterráneo entre 1000 y 1600.
5. **Cortes anteriores a 600 a. C.** Cotejar con un ejemplar del libro y sustituir los aproximados.
6. **Licencia.** Resuelta: el repo se publica bajo GPL-3.0, la misma licencia de la fuente de las fronteras.

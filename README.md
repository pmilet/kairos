# Kairos

A personal atlas of historical dates: what happened, where, what was happening elsewhere at the same time, and how that date came to matter. Static PWA, content as code.

Type a year and get three views:

- **Fichas** — the dates of that year, each with what happened, why it became a date, and the readings (sources and historiography) that built or dismantled it.
- **Mientras tanto** — everything else going on in the world within ±5, ±10 or ±25 years.
- **Mapa** — where it all happened, over the borders of the time, plus the political entities in force that year.

The app and its content are in Spanish; so is the domain language in the code (`Ficha`, `Lectura`, `sincronía`).

## How it works

Content lives in `content/` as reviewed YAML. A build step validates it against a schema and a set of invariants (no ficha without a linked source, no cause later than its effect, no incoherent dates) and compiles it to JSON. The PWA bundles that JSON and works offline. There is no backend and no LLM at query time.

```
content/*.yaml ──► scripts/build-content.ts ──► src/generated/atlas.json ──► PWA
                   (schema + invariants)
```

The deterministic core (`src/domain/`) is plain TypeScript shared by the build and the app.

## Develop

```sh
npm install
npm run dev        # validates content, then starts Vite
npm test           # domain and validation tests
npm run build      # content + typecheck + production build
```

Years are astronomical integers throughout: 1 BC is `0`, 44 BC is `-43`.

## Deploy

`.github/workflows/ci.yml` validates and builds on every pull request, and deploys to GitHub Pages on `main`. Enable it once under **Settings → Pages → Source: GitHub Actions**.

The site is hosting-agnostic: the base path comes from `BASE_PATH`, so moving to Azure Static Web Apps only means replacing the `deploy` job.

See [`docs/PRD.md`](docs/PRD.md) (in Spanish) for scope, the content contract and the roadmap.

## Historical borders

The map draws historical borders from [historical-basemaps](https://github.com/aourednik/historical-basemaps) by André Ourednik and contributors (GPL-3.0). They are snapshots of specific years, not a continuous series, and most pre-modern borders are approximate. The simplified files live in `public/fronteras/`; see `public/fronteras/FUENTE.md` for the source version and how to regenerate them:

```sh
npm run fronteras -- /path/to/historical-basemaps
```

## Licence

Kairos is free software, released under the [GNU General Public License v3.0](LICENSE). The period structure follows Isaac Asimov's *Chronology of the World*; none of its text is used.

# OSTRAVA!!! Battlegrounds Píčo

Izometrická 3D taktická battle-royale střílečka zasazená do Ostravy, běžící celá v prohlížeči (React 19 + Three.js + Vite 8). Hraješ sólo nebo s partou AI parťáků proti botům, sbíráš loot, zničíš krytí a přežiješ zužující se zónu.

## Klíčové featury

- **4 třídy** s vlastní specializací: `assault` (Laco Horváth), `medic` (Nervózní socka), `tank` (Čaroděj z Přívozu), `sniper` (Chachar).
- **Solo i squad mód** – sólo battle royale nebo tým s AI parťáky.
- **5 map** inspirovaných Ostravou: Kontejnerák (`yard`), Dolní Vítkovice (`dov`, půdorys z OpenStreetMap), Stodolní (`stodolni`), Bazaly (`bazaly`) a Svinov nádraží (`svinov`).
- **Zbraně a vybavení** – 2 sloty zbraní, přebíjení, granáty, medkity, vesty, optiky, stimy, overcharge a tlumiče.
- **Zničitelný a výbušný terén** – kontejnery, bariéry, bedny, sudy a budovy.
- **Boj** – míření myší s pointer lockem nebo dotykovými gesty, plně manuální střelba (bez auto-aimu), zbraně na dálku i na blízko, schopnosti tříd a oživování parťáků.
- **Zóna (storm)** se zužující se safe zónou a náhodným počasím/osvětlením (noc/den).
- **Zvuk** – generované hlasové hlášky postav, lobby hudba a SFX; nastavení hlasitosti, citlivosti a kvality grafiky.
- **Dotykové ovládání** – virtuální joystick vlevo, míření tahem vpravo, HUD tlačítka; výzva k otočení do landscape.
- **PWA metadata a ikony** – instalovatelné na plochu, `standalone` režim na šířku.

## Ovládání (desktop)

- **WASD / šipky** – pohyb relativně ke kameře.
- **Myš** – otáčí pohled (kliknutím se aktivuje pointer lock); hráč zůstává otočený dopředu a okolí se otáčí kolem něj. **Levé tlačítko** střelba, **pravé tlačítko** míření přes mířidla (ADS).
- **Kolečko myši** – přepnutí zbraně.
- **1 / 2 / Tab / Q** – přepnutí slotu zbraně (1 = primární, 2 = sekundární, Tab/Q = přepnout).
- **R** – přebít.
- **F / mezerník** – schopnost třídy.
- **G** – granát (podržet pro zaměření, pustit pro hod).
- **V** – útok na blízko.
- **E** – sebrat loot.
- **H** – použít medkit.
- **C** – cyklovat optiku (scope).
- **Shift** – přepnout míření přes mířidla (ADS).
- **M** – ztlumit/zapnout zvuk.
- **Esc / P** – pauza.

Na dotykových zařízeních: levý joystick pro pohyb, pravá polovina obrazovky pro míření tahem, tlačítka HUD pro střelbu, ADS, schopnosti, granát, medkit a loot.

## Tech stack

- [React 19](https://react.dev/) + TypeScript
- [Vite 8](https://vite.dev/) (Rolldown) + `@vitejs/plugin-react`
- [Three.js](https://threejs.org/) (WebGL renderer, GLTF modely, vlastní shadery a procedurální textury)
- [Tailwind CSS v4](https://tailwindcss.com/) přes `@tailwindcss/vite`
- Testy: `node:test` přes `tsx`
- Formátování: Prettier
- Volitelně ElevenLabs SDK pro generování hlasů a zvuků

## Lokální vývoj

Požadavek: **Node.js >= 22**.

```bash
npm ci
npm run dev
```

Vývojový server běží na `http://localhost:3000` (bind `0.0.0.0`).

Užitečné skripty:

```bash
npm run typecheck    # tsc --noEmit
npm test             # node:test testy v src/game/*.test.ts
npm run format       # Prettier na src/, scripts/ a konfiguraci
npm run format:check # kontrola formátování bez zápisu
npm run lint         # alias na typecheck
```

## Build

```bash
npm run build
npm run preview
```

Produkční build se vygeneruje do `dist/` (gitignored). Three.js a React jsou rozdělené do samostatných vendor chunků pro lepší cacheování.

## Generování assetů

Skripty v `scripts/` používají proměnné prostředí z `.env` (viz `.env.example`):

- `npm run generate-audio` → `scripts/generate-echo-audio.mjs` (lobby hudba, hum a hlášky do `public/voice`, `public/music`, `public/sfx`).
- `npm run generate-voices` → `scripts/generate-character-voices.mjs` (hlasové hlášky tříd; podporuje `--force` a `--only=...`).
- `npm run generate-dov-map` → `scripts/generate-dov-map.mjs` (stáhne OpenStreetMap data Dolních Vítkovic a vygeneruje `src/game/maps/dovMapData.json`; potřebuje síť).

Pro generování hlasů/zvuků je potřeba `ELEVENLABS_API_KEY` v `.env`. **Klíč nikdy necommituj** – `.env` je v `.gitignore`, do repa patří jen prázdný `.env.example`.

## Mapy

| Klíč       | Název          | Poznámka                                              |
| ---------- | -------------- | ----------------------------------------------------- |
| `yard`     | Kontejnerák    | Původní přístavní dvůr 120×120 m                      |
| `dov`      | Dolní Vítkovice| Reálný půdorys z OpenStreetMap (Vysoká pec, Gong…)     |
| `stodolni` | Stodolní       | Noční ulice, bary, neon a dvorky                      |
| `bazaly`   | Bazaly         | Starý stadion Baníku s tribunami a tunely             |
| `svinov`   | Svinov nádraží | 280×280 m: koleje, mosty, nádražní hala a podchody    |

Svinov vychází z [orientačního plánku ČD](https://www.cd.cz/assets/dalsi-sluzby/sluzby-ve-stanici/ostrava-svinov.pdf)
a z [plánku zastávek pod mosty od DPO](https://www.dpo.cz/soubory/jr/stan-mhd-svinov-mosty-dolni-zastavka-2025-12-17.pdf).
Není to model 1:1: oba podchody jsou kvůli izometrickému pohledu hratelné v úrovni terénu. Svinovské mosty jsou kulisa a pěší trasa vede pod nimi.

## Deploy na GitHub Pages

Workflow `.github/workflows/deploy-pages.yml` při pushi do `main` (nebo ručně) spustí `npm ci`, `npm run typecheck`, `npm test`, `npm run build` a nahraje `dist/` na GitHub Pages.

Repozitář je publikovaný jako GitHub Pages projekt **`ova-bg`**, proto je při běhu v GitHub Actions (`GITHUB_ACTIONS` je nastaveno) nastaven `base: '/ova-bg/'` ve `vite.config.ts`. Lokálně je base `/`. Manifest, ikony i assety v `public/` se do buildu kopírují s tímto base path.

## Struktura projektu

```text
.
├── .github/workflows/deploy-pages.yml  # CI: typecheck, testy, build, deploy na Pages
├── index.html                          # vstupní HTML + boot loader
├── public/                             # statické assety (manifest, icons, assets, voice, sfx, music)
├── scripts/                            # generátory assetů (audio, hlasy, DOV mapa)
├── src/
│   ├── App.tsx                         # stav aplikace, lobby, spuštění zápasu
│   ├── components/                     # React UI (title, HUD, modaly, loading…)
│   ├── game/
│   │   ├── engine.ts                   # herní loop, fyzika, AI, boj, ovládání
│   │   ├── maps/                       # buildery map a data map
│   │   ├── models.ts, textures.ts, shaders.ts
│   │   ├── audio.ts, quaterniusAssets.ts, settings.ts, records.ts
│   │   └── *.test.ts                   # unit testy
│   └── index.css                       # Tailwind + globální styly
├── vite.config.ts
├── metadata.json
└── LICENSE
```

## Licence a credits

Kód projektu je licencován pod **Apache License 2.0** – viz [LICENSE](LICENSE).

Použité 3D modely postav a zbraní od [Quaternius](https://quaternius.com) jsou pod **CC0 1.0** (public domain dedication):

- Ultimate Animated Character Pack (Nov 2019)
- Ultimate Guns Pack (July 2019)
- Survival Pack (Sept 2020)

Detaily a provenance jsou v [`public/assets/quaternius/CREDITS.txt`](public/assets/quaternius/CREDITS.txt). Ostatní knihovny a assety podléhají vlastním licencím.

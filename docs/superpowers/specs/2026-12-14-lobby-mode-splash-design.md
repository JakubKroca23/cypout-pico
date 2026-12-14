# Lobby mode splash (Solo / Squad)

**Date:** 2026-12-14  
**Status:** approved in chat — pending file review  
**Repo:** cypout-pico

## Goal

Add a first title-screen step: only the live 3D flyover background (alternating **Svinov** ↔ **DOV**) and two buttons — **Solo** and **Squad**. Then keep the existing class → map → start flow.

## Decisions

| Topic | Choice |
|--------|--------|
| Flow after buttons | A — splash → class → map → start |
| Solo / Squad meaning | A — real match mode (solo BR vs with AI squadmates) |
| UI structure | Extend `TitleScreen` with step `'mode'` (not a separate component) |
| Map carousel on splash | Auto-switch `svinov` ↔ `dov` ~every 10s via existing map preview API |
| Branding | Keep CYP:OUT logo on splash; no class/map/time controls |

## Flow

```
title phase
  └─ step: mode     ← NEW (default on boot / return to title)
       Solo | Squad  → set matchMode, go to class
  └─ step: class    ← existing
  └─ step: map      ← existing → startMatch(class, map, timeOfDay, matchMode)
```

- Escape / Back from **class** returns to **mode** (not only map→class).
- Escape from **map** still returns to **class**.
- Keyboard: on mode, Enter/Space not required; click/tap Solo or Squad. Optional: Left/Right highlight, Enter confirm (nice-to-have).

## Visual / camera

- Splash UI: full-bleed transparent overlay; logo + two large buttons centered (or lower-third).
- No map picker, no day/night, no orbit/pan chrome on this step (background still auto-spins).
- While `step === 'mode'`, App/TitleScreen timer alternates preview map:
  - `onSelectMap('svinov')` ↔ `onSelectMap('dov')`
  - Interval ~10s; reset timer when leaving mode or on unmount.
- Engine already rebuilds lobby arena on map change (`setMapPreview` / `buildArenaAndSquads`); reuse that — do not add a second WebGL path.

## Match mode behaviour

### Type

```ts
type MatchMode = 'solo' | 'squad';
```

Passed into `engine.startMatch(..., matchMode)` and stored on the engine for the match lifetime.

### Solo (current behaviour)

- Player alone on team 0.
- ~17 enemy bots, last standing wins.
- Existing self-rez / downed rules unchanged.

### Squad

- Player + **2 AI squadmates** on the same `teamId` as the player (total squad size 3).
- Remaining roster filled with enemy bots (keep ~18 total units if practical: 1 + 2 allies + 15 enemies, or same 18 ring with 2 slots as allies near player spawn).
- Squadmates: same class pool / callsigns as bots; follow existing ally awareness / HUD squad list / revive rules already in engine where applicable.
- Out of scope for this change: player-controlled squad invites, netcode, class pick per mate.

If spawning allies needs a small dedicated helper next to `spawnUnit` ring logic, keep it in `engine.ts` near match setup — no new networking layer.

## Files (expected touch list)

- `src/components/TitleScreen.tsx` — step `'mode'`, Solo/Squad UI, auto map flip effect
- `src/App.tsx` — `matchMode` state; pass into start; wire TitleScreen
- `src/game/types.ts` — `MatchMode`; HUD/toast if useful
- `src/game/engine.ts` — accept mode in `startMatch`; spawn allies when `squad`; title step includes `'mode'`
- Spec only: this file under `docs/superpowers/specs/`

## Non-goals

- Changing map list beyond splash carousel (all maps still selectable on map step).
- Online multiplayer / real human squads.
- Redesigning class or map steps.
- New deploy pipeline.

## Success criteria

1. Cold boot lands on splash with flyover; Svinov and DOV swap without user input.
2. Solo → class → map → match with no allies (parity with today).
3. Squad → class → map → match with 2 visible/AI allies on player team.
4. Return to title shows splash again (mode step).
5. No regression to existing map preview orbit on class/map steps.

## Open defaults (locked unless user changes)

- Splash interval: **10 seconds**
- Squad size: **3** (player + 2)
- Logo: **yes** on splash

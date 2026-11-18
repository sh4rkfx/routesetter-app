// Golden-Sample "Feingewicht" (Font 6a) — SPEC Anhang B.
// Abgeleitet aus prototype/feingewicht-6a.html: cm-Koordinaten der
// 160×260-cm-Lane (y ab Boden) → normalisiert (nx = x/160, ny = 1 − y/260).
// Feste IDs und Zeitstempel, damit Snapshot-Tests stabil sind.
import type { Hold } from '../../src/model/hold';
import type { Route } from '../../src/model/route';

const LANE_W = 160;
const LANE_H = 260;

function at(x: number, y: number): { nx: number; ny: number } {
  return { nx: x / LANE_W, ny: 1 - y / LANE_H };
}

const holds: Hold[] = [
  // Beta-Ketten (SPEC Anhang B): LH H1→H4→H6, RH H2→H3→H5→H7
  {
    id: 'H1',
    kind: 'hand',
    shape: 'incut',
    ...at(60, 140),
    size: 16,
    role: 'Startgriff LH',
    beta: 1,
    hand: 'L',
  },
  {
    id: 'H2',
    kind: 'hand',
    shape: 'incut',
    ...at(100, 145),
    size: 16,
    role: 'Startgriff RH',
    beta: 2,
    hand: 'R',
  },
  {
    id: 'H3',
    kind: 'hand',
    shape: 'flat',
    ...at(130, 178),
    size: 16,
    role: 'Aufbauzug RH — erzwingt Hochtreten',
    beta: 3,
    hand: 'R',
  },
  {
    id: 'H4',
    kind: 'hand',
    shape: 'sidepull',
    ...at(78, 168),
    size: 16,
    role: 'Setup LH — Basis für den Crux',
    beta: 4,
    hand: 'L',
  },
  {
    id: 'H5',
    kind: 'hand',
    shape: 'incut',
    ...at(118, 205),
    size: 14,
    role: 'CRUX-Zielgriff RH',
    beta: 5,
    hand: 'R',
  },
  {
    id: 'H6',
    kind: 'hand',
    shape: 'edge',
    ...at(90, 216),
    size: 17,
    role: 'Matchgriff / Zone',
    beta: 6,
    hand: 'L',
  },
  {
    id: 'H7',
    kind: 'hand',
    shape: 'jug',
    ...at(115, 238),
    size: 22,
    role: 'Top — kontrolliert',
    beta: 7,
    hand: 'R',
  },
  {
    id: 'F1',
    kind: 'foot',
    shape: 'edge',
    ...at(70, 55),
    size: 11,
    role: 'Startfuß links',
    beta: null,
    hand: '',
  },
  {
    id: 'F2',
    kind: 'foot',
    shape: 'edge',
    ...at(110, 60),
    size: 9,
    role: 'Startfuß rechts',
    beta: null,
    hand: '',
  },
  {
    id: 'F3',
    kind: 'foot',
    shape: 'edge',
    ...at(128, 95),
    size: 9,
    role: 'Hochtritt rechts für H3',
    beta: null,
    hand: '',
  },
  {
    id: 'F4',
    kind: 'foot',
    shape: 'smear',
    ...at(85, 110),
    size: 12,
    role: 'Fußwechsel-Punkt',
    beta: null,
    hand: '',
  },
  {
    id: 'F5',
    kind: 'foot',
    shape: 'edge',
    ...at(132, 138),
    size: 9,
    role: 'Crux-Fuß — trägt das ganze Gewicht',
    beta: null,
    hand: '',
  },
];

export function feingewicht(): Route {
  return structuredClone({
    id: 'feingewicht-6a',
    name: 'Feingewicht',
    grade: '6a',
    style: 'statisch',
    angle: '0',
    color: 0,
    image: null,
    imgAspect: 1300 / 1000,
    holds,
    created: 1700000000000,
    updated: 1700000000000,
  });
}

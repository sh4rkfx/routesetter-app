import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  bumpXcodeProject,
  promoteChangelog,
  releaseNotes,
  unreleasedNotes,
} from '../tools/release.mjs';
import { versionLabel } from '../src/ui/version';

const read = (p: string) => readFileSync(p, 'utf8');
const version = (JSON.parse(read('package.json')) as { version: string }).version;

const LOG = `# Changelog

## [Unreleased]

### Neu
- Zoom

## [0.9.0] — 2026-12-04
- Start
`;

describe('Release-Helfer', () => {
  it('macht aus "Unreleased" den Abschnitt der neuen Version', () => {
    const next = promoteChangelog(LOG, '0.10.0', '2027-01-02');
    expect(releaseNotes(next, '0.10.0')).toBe('### Neu\n- Zoom');
    expect(releaseNotes(next, '0.9.0')).toBe('- Start');
    expect(() => unreleasedNotes(next)).toThrow('steht nichts');
  });

  it('bricht bei leerem "Unreleased" oder doppelter Version ab', () => {
    expect(() => promoteChangelog('## [Unreleased]\n\n## [0.9.0]\n- x\n', '1.0.0', 'd')).toThrow();
    expect(() => promoteChangelog(LOG, '0.9.0', 'd')).toThrow('gibt es schon');
    expect(() => releaseNotes(LOG, '7.7.7')).toThrow('kein Abschnitt');
  });

  it('setzt die iOS-Version und zählt die Build-Nummer hoch', () => {
    const x = 'CURRENT_PROJECT_VERSION = 4;\nMARKETING_VERSION = 0.9.0;\n';
    expect(bumpXcodeProject(x, '1.0.0-beta.1')).toBe(
      'CURRENT_PROJECT_VERSION = 5;\nMARKETING_VERSION = 1.0.0;\n',
    );
    expect(() => bumpXcodeProject('leer', '1.0.0')).toThrow();
  });
});

describe('Versionsstand im Repository', () => {
  it('package.json, Changelog und iOS-Projekt passen zusammen', () => {
    expect(releaseNotes(read('CHANGELOG.md'), version).length).toBeGreaterThan(0);
    const found = [
      ...read('ios/App/App.xcodeproj/project.pbxproj').matchAll(/MARKETING_VERSION = ([^;]+);/g),
    ].map((m) => m[1]);
    expect(found.length).toBeGreaterThan(0);
    expect(new Set(found)).toEqual(new Set([version.split('-')[0]]));
  });

  it('Versionsanzeige mit und ohne Commit', () => {
    expect(versionLabel('1.2.3', 'abc1234')).toBe('Version 1.2.3 · abc1234');
    expect(versionLabel('1.2.3', '')).toBe('Version 1.2.3');
  });
});

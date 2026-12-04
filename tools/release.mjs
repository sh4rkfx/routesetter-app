// Release-Helfer für `npm version` und den Release-Workflow.
//   preflight        bricht ab, wenn unter "Unreleased" nichts steht
//   version          Changelog umschreiben, iOS-Versionsnummern setzen
//   notes <x.y.z>    Changelog-Abschnitt einer Version ausgeben
//   check-tag <tag>  Tag muss zur Version in package.json passen
import { readFileSync, writeFileSync } from 'node:fs';
import { argv, exit, stderr, stdout } from 'node:process';
import { pathToFileURL } from 'node:url';

const CHANGELOG = 'CHANGELOG.md';
const XCODE = 'ios/App/App.xcodeproj/project.pbxproj';
const UNRELEASED = '## [Unreleased]';

/** Inhalt eines "## "-Abschnitts, dessen Überschrift mit `heading` beginnt. */
function section(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.startsWith(heading));
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  return lines
    .slice(start + 1, end < 0 ? lines.length : end)
    .join('\n')
    .trim();
}

export function unreleasedNotes(text) {
  const body = section(text, UNRELEASED);
  if (!body) throw new Error(`CHANGELOG: unter "${UNRELEASED}" steht nichts.`);
  return body;
}

export function promoteChangelog(text, version, date) {
  unreleasedNotes(text);
  if (section(text, `## [${version}]`) !== null)
    throw new Error(`CHANGELOG: Version ${version} gibt es schon.`);
  return text.replace(`${UNRELEASED}\n`, `${UNRELEASED}\n\n## [${version}] — ${date}\n`);
}

export function releaseNotes(text, version) {
  const body = section(text, `## [${version}]`);
  if (!body) throw new Error(`CHANGELOG: kein Abschnitt für ${version}.`);
  return body;
}

/** MARKETING_VERSION = Version, CURRENT_PROJECT_VERSION (Build-Nummer) + 1. */
export function bumpXcodeProject(text, version) {
  if (!/MARKETING_VERSION = [^;]+;/.test(text) || !/CURRENT_PROJECT_VERSION = \d+;/.test(text))
    throw new Error('Xcode-Projekt: Versionsfelder nicht gefunden.');
  // Der App Store kennt keine Vorab-Kennungen wie "-beta.1"
  const marketing = version.split('-')[0];
  return text
    .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${marketing};`)
    .replace(
      /CURRENT_PROJECT_VERSION = (\d+);/g,
      (_, n) => `CURRENT_PROJECT_VERSION = ${Number(n) + 1};`,
    );
}

function main([command, arg]) {
  const read = (p) => readFileSync(p, 'utf8');
  const pkgVersion = () => JSON.parse(read('package.json')).version;
  if (command === 'preflight') {
    unreleasedNotes(read(CHANGELOG));
  } else if (command === 'version') {
    const version = pkgVersion();
    const date = new Date().toISOString().slice(0, 10);
    const changelog = promoteChangelog(read(CHANGELOG), version, date);
    const xcode = bumpXcodeProject(read(XCODE), version);
    writeFileSync(CHANGELOG, changelog);
    writeFileSync(XCODE, xcode);
  } else if (command === 'notes') {
    stdout.write(`${releaseNotes(read(CHANGELOG), arg ?? pkgVersion())}\n`);
  } else if (command === 'check-tag') {
    if (arg !== `v${pkgVersion()}`)
      throw new Error(`Tag ${arg} passt nicht zu package.json (${pkgVersion()}).`);
  } else {
    throw new Error('Aufruf: release.mjs preflight|version|notes [x.y.z]|check-tag <tag>');
  }
}

if (argv[1] && import.meta.url === pathToFileURL(argv[1]).href) {
  try {
    main(argv.slice(2));
  } catch (err) {
    stderr.write(`${err.message}\n`);
    exit(1);
  }
}

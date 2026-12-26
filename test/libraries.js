// What lib/page.js says of the libraries the page loads, against what
// package-lock.json installed: a line for each version or hash that differs,
// with the right one. The nightly moves the lock alone, so its pull request is
// where the two part.

import fs from 'node:fs';
import { ASSETS, INTEGRITY, sri } from '../lib/page.js';

const MODULES = new URL('../node_modules/', import.meta.url);

export function libraryProblems(assets = ASSETS, integrity = INTEGRITY) {
  return Object.entries(assets).flatMap(([key, [name, version, file]]) => {
    const installed = JSON.parse(fs.readFileSync(new URL(`${name}/package.json`, MODULES), 'utf8')).version;
    const hash = sri(fs.readFileSync(new URL(`${name}/${file}`, MODULES)));
    return [
      ...(installed === version ? [] : [`ASSETS.${key} in lib/page.js names ${name}@${version}, but package-lock.json installs ${installed}`]),
      ...(integrity[key] === hash ? [] : [`INTEGRITY.${key} in lib/page.js must be '${hash}', the hash of ${name}@${installed}/${file}`]),
    ];
  });
}

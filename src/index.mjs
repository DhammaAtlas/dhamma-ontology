import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ONTOLOGY_DIR = path.resolve(__dirname, '../ontology');

function readJson(filename) {
  const full = path.join(ONTOLOGY_DIR, filename);
  return JSON.parse(fs.readFileSync(full, 'utf8'));
}

function sha256File(filename) {
  const full = path.join(ONTOLOGY_DIR, filename);
  return crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
}

function foldAscii(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

export function loadManifest() {
  return readJson('manifest.json');
}

export function loadCanonicalConcepts() {
  return readJson('canonical-concepts.json');
}

export function loadContextualPhrases() {
  return readJson('contextual-phrases.json');
}

export function getConcept(id, { includeContextual = false } = {}) {
  const canonical = loadCanonicalConcepts().concepts;
  if (Object.hasOwn(canonical, id)) return canonical[id];
  if (includeContextual) {
    const contextual = loadContextualPhrases().concepts;
    if (Object.hasOwn(contextual, id)) return contextual[id];
  }
  return null;
}

export function listByType(type, { includeContextual = false } = {}) {
  const items = Object.values(loadCanonicalConcepts().concepts);
  if (includeContextual) {
    items.push(...Object.values(loadContextualPhrases().concepts));
  }
  return items.filter((c) => c.type === type);
}

export function searchConcepts(query, { includeContextual = false, limit = 20 } = {}) {
  const q = String(query ?? '').trim();
  if (!q) return [];
  const qLower = q.normalize('NFC').toLowerCase();
  const qFold = foldAscii(q);

  const pool = Object.values(loadCanonicalConcepts().concepts);
  if (includeContextual) {
    pool.push(...Object.values(loadContextualPhrases().concepts));
  }

  const scored = [];
  for (const entry of pool) {
    const fields = [
      entry.id,
      entry.names.en,
      entry.names.pi,
      entry.names.si,
      ...(entry.romanized_aliases ?? []),
    ];
    let score = 0;
    for (const f of fields) {
      const fLower = String(f).normalize('NFC').toLowerCase();
      const fFold = foldAscii(f);
      if (fLower === qLower || fFold === qFold) {
        score = Math.max(score, 100);
      } else if (fLower.startsWith(qLower) || fFold.startsWith(qFold)) {
        score = Math.max(score, 60);
      } else if (fLower.includes(qLower) || fFold.includes(qFold)) {
        score = Math.max(score, 30);
      }
    }
    if (score > 0) {
      scored.push({ score, entry });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id));
  return scored.slice(0, limit).map((x) => x.entry);
}

export function verifyOntologyIntegrity() {
  const manifest = loadManifest();
  const canonicalHash = sha256File('canonical-concepts.json');
  const contextualHash = sha256File('contextual-phrases.json');
  const errors = [];

  if (canonicalHash !== manifest.artifacts['canonical-concepts.json'].sha256) {
    errors.push('canonical-concepts.json SHA-256 mismatch');
  }
  if (contextualHash !== manifest.artifacts['contextual-phrases.json'].sha256) {
    errors.push('contextual-phrases.json SHA-256 mismatch');
  }

  const canonical = loadCanonicalConcepts();
  const contextual = loadContextualPhrases();
  if (Object.keys(canonical.concepts).length !== manifest.counts.canonical) {
    errors.push('Canonical concept count mismatch');
  }
  if (Object.keys(contextual.concepts).length !== manifest.counts.contextual_phrase) {
    errors.push('Contextual phrase count mismatch');
  }

  return { ok: errors.length === 0, errors, manifest };
}

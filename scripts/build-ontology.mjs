#!/usr/bin/env node
/**
 * Deterministically builds the DhammaAtlas shared ontology artifacts from a
 * cryptographically pinned commit of DhammaAtlas/tipitaka-release-assets.
 *
 * Usage:
 *   node scripts/build-ontology.mjs          # fetch pinned core_graph.json & regenerate ontology/*
 *   node scripts/build-ontology.mjs --check  # verify committed ontology/* matches pinned source
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeCoreGraphNodes } from '../src/core-decoder.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ONTOLOGY_DIR = path.join(ROOT, 'ontology');
const CHECK_ONLY = process.argv.includes('--check');

export const PINNED_SOURCE = {
  repository: 'DhammaAtlas/tipitaka-release-assets',
  release: 'v153',
  commit: '7dc74ff92ff167af92b04ea25aba990af03383f0',
  path: 'data/core_graph.json',
  url: 'https://raw.githubusercontent.com/DhammaAtlas/tipitaka-release-assets/7dc74ff92ff167af92b04ea25aba990af03383f0/data/core_graph.json',
  sha256: '1a844a8473b7b1089caf11830fda8ee5be034b87a9ca83cb97a74ed8c851ff08',
};

const ENTITY_TYPES = new Set(['Concept', 'Person']);
const ASCII_ID_RE = /^[a-z0-9_]+$/;

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function stableJson(obj) {
  return JSON.stringify(obj, null, 2) + '\n';
}

async function main() {
  const res = await fetch(PINNED_SOURCE.url);
  if (!res.ok) {
    throw new Error(`Failed to fetch pinned core_graph.json: HTTP ${res.status}`);
  }
  const rawBuf = Buffer.from(await res.arrayBuffer());
  const actualSha = sha256(rawBuf);
  if (actualSha !== PINNED_SOURCE.sha256) {
    throw new Error(
      `Pinned source SHA-256 mismatch! Expected ${PINNED_SOURCE.sha256}, got ${actualSha}`
    );
  }

  const rawCore = JSON.parse(rawBuf.toString('utf8'));
  const allNodes = decodeCoreGraphNodes(rawCore).filter((n) => ENTITY_TYPES.has(n.type));

  const canonical = {};
  const contextual = {};

  for (const n of allNodes.sort((a, b) => a.id.localeCompare(b.id))) {
    if (!ASCII_ID_RE.test(n.id)) {
      throw new Error(`Non-ASCII or malformed entity ID: ${n.id}`);
    }
    const record = {
      id: n.id,
      type: n.type,
      tier: n.tier,
      names: n.names,
      romanized_aliases: n.romanized_aliases,
    };
    if (n.tier === 'canonical') {
      canonical[n.id] = record;
    } else if (n.tier === 'contextual_phrase') {
      contextual[n.id] = record;
    } else {
      throw new Error(`Unexpected node_tier "${n.tier}" for ${n.id}`);
    }
  }

  const canonicalDoc = {
    schema_version: 1,
    tier: 'canonical',
    source_release: PINNED_SOURCE.release,
    source_commit: PINNED_SOURCE.commit,
    source_sha256: PINNED_SOURCE.sha256,
    count: Object.keys(canonical).length,
    concepts: canonical,
  };

  const contextualDoc = {
    schema_version: 1,
    tier: 'contextual_phrase',
    source_release: PINNED_SOURCE.release,
    source_commit: PINNED_SOURCE.commit,
    source_sha256: PINNED_SOURCE.sha256,
    count: Object.keys(contextual).length,
    concepts: contextual,
  };

  const canonicalText = stableJson(canonicalDoc);
  const contextualText = stableJson(contextualDoc);

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const manifestDoc = {
    schema_version: 1,
    package_version: pkg.version,
    pinned_source: PINNED_SOURCE,
    core_build_id: rawCore.build_id ?? null,
    counts: {
      canonical: canonicalDoc.count,
      contextual_phrase: contextualDoc.count,
      total: canonicalDoc.count + contextualDoc.count,
    },
    artifacts: {
      'canonical-concepts.json': {
        bytes: Buffer.byteLength(canonicalText, 'utf8'),
        sha256: sha256(Buffer.from(canonicalText, 'utf8')),
      },
      'contextual-phrases.json': {
        bytes: Buffer.byteLength(contextualText, 'utf8'),
        sha256: sha256(Buffer.from(contextualText, 'utf8')),
      },
    },
  };
  const manifestText = stableJson(manifestDoc);

  const outputs = [
    ['canonical-concepts.json', canonicalText],
    ['contextual-phrases.json', contextualText],
    ['manifest.json', manifestText],
  ];

  if (CHECK_ONLY) {
    for (const [name, expected] of outputs) {
      const target = path.join(ONTOLOGY_DIR, name);
      if (!fs.existsSync(target)) {
        throw new Error(`Missing artifact: ontology/${name}`);
      }
      const actual = fs.readFileSync(target, 'utf8');
      if (actual !== expected) {
        throw new Error(`Drift detected in ontology/${name}; run "npm run build".`);
      }
    }
    console.log(
      `Verified exact match: ${canonicalDoc.count} canonical concepts + ${contextualDoc.count} contextual phrases.`
    );
    return;
  }

  fs.mkdirSync(ONTOLOGY_DIR, { recursive: true });
  for (const [name, content] of outputs) {
    fs.writeFileSync(path.join(ONTOLOGY_DIR, name), content, 'utf8');
  }
  console.log(
    `Built ontology/${manifestDoc.package_version}: ${canonicalDoc.count} canonical concepts, ${contextualDoc.count} contextual phrases (SHA-256 verified).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

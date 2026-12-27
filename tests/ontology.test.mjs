import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getConcept,
  listByType,
  loadCanonicalConcepts,
  loadContextualPhrases,
  searchConcepts,
  verifyOntologyIntegrity,
} from '../src/index.mjs';

const ASCII_ID = /^[a-z0-9_]+$/;
const SINHALA_SCRIPT = /[\u0d80-\u0dff]/u;

test('manifest SHA-256 digests and counts verify cleanly', () => {
  const res = verifyOntologyIntegrity();
  assert.equal(res.ok, true, res.errors.join('; '));
  assert.equal(res.manifest.counts.canonical, 214);
  assert.equal(res.manifest.counts.contextual_phrase, 82);
  assert.equal(res.manifest.counts.total, 296);
});

test('canonical concepts and contextual phrases are strictly disjoint with valid multilingual fields', () => {
  const canonical = loadCanonicalConcepts().concepts;
  const contextual = loadContextualPhrases().concepts;

  for (const [id, entry] of Object.entries(canonical)) {
    assert.match(id, ASCII_ID, `Invalid canonical ID: ${id}`);
    assert.equal(entry.id, id);
    assert.equal(entry.tier, 'canonical');
    assert.ok(['Concept', 'Person'].includes(entry.type), `Unexpected type for ${id}`);
    assert.match(entry.names.pi, SINHALA_SCRIPT, `Pāli label must use Sinhala script for ${id}`);
    assert.match(entry.names.si, SINHALA_SCRIPT, `Sinhala label must use Sinhala script for ${id}`);
    assert.ok(entry.names.en.length > 0, `Missing English label for ${id}`);
    assert.equal(Object.hasOwn(contextual, id), false, `Overlap between tiers: ${id}`);
  }

  for (const [id, entry] of Object.entries(contextual)) {
    assert.match(id, ASCII_ID, `Invalid contextual ID: ${id}`);
    assert.equal(entry.id, id);
    assert.equal(entry.tier, 'contextual_phrase');
    assert.ok(entry.names.en.length > 0);
  }
});

test('getConcept and listByType return exact stable records', () => {
  const nibbana = getConcept('nibbana');
  assert.ok(nibbana);
  assert.equal(nibbana.names.en, 'Nibbāna');
  assert.equal(nibbana.type, 'Concept');

  const people = listByType('Person');
  const ids = new Set(people.map((p) => p.id));
  assert.ok(ids.has('buddha'));
  assert.ok(ids.has('mara'));
});

test('searchConcepts matches ASCII IDs, English, Sinhala, and diacritic-folded Romanized Pāli', () => {
  const byId = searchConcepts('tanha');
  assert.equal(byId[0]?.id, 'tanha');

  const bySinhala = searchConcepts('තණ්හා');
  assert.equal(bySinhala[0]?.id, 'tanha');

  const byRomanized = searchConcepts('nibbana');
  assert.equal(byRomanized[0]?.id, 'nibbana');

  const byEnglish = searchConcepts('Suffering');
  assert.equal(byEnglish[0]?.id, 'dukkha');
});

# Dhamma Ontology

> **Status:** Planned / Incubation (Private)

A planned shared canonical Buddhist concept ontology, ASCII entity-ID registry, and multilingual headword specification for the **DhammaAtlas** ecosystem.

## Why this repository exists

Canonical headwords and strict bilingual matching rules are currently incubated inside [	ipitaka-knowledge-graph](https://github.com/DhammaAtlas/tipitaka-knowledge-graph) (203 canonical concepts across 13 indexed Buddha Jayanthi Tipiṭaka books) and pinned read-only by [waharaka-deshana-cosmos](https://github.com/DhammaAtlas/waharaka-deshana-cosmos).

This repository is reserved for extracting that ontology into a versioned, independently testable package once a third corpus needs shared canonical concept releases.

## Core design principles

- **Stable ASCII entity IDs** (e.g. `nibbana`, `tanha`, `dukkha`, `sati`, `jati`) paired with intact Sinhala-script Pāli, Romanized Pāli, Sinhala, and English display labels.
- **Canonical vs. contextual separation:** keep broad canonical concepts distinct from narrower contextual phrase nodes.
- **Strict bilingual evidence gates:** never equate a single-language gloss with a verified canonical attestation; quarantine ambiguous lexical matches.
- **Cryptographic pinning:** publish deterministic, quote-free JSON manifests with SHA-256 verification.

## Activation checklist

- [ ] Define versioned schema for entities, aliases, headword matchers, and deprecation rules.
- [ ] Extract canonical headword definitions from `tipitaka-knowledge-graph/scripts/ontology_headwords.py` without breaking existing IDs.
- [ ] Publish reproducible verification tests and manifest checksums consumed by downstream DhammaAtlas repos.
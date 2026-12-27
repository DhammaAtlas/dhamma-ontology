# Dhamma Ontology (`@dhamma-atlas/ontology`)

> **Status:** Active v0.1 (Public · MIT) · Pinned to `tipitaka-release-assets` **v151**

Shared canonical Buddhist concept ontology, stable ASCII entity-ID registry, and multilingual headword lookup package for the **DhammaAtlas** ecosystem.

## Current Verified Inventory (v151 Pin)

| Tier | Count | Artifact |
| --- | ---: | --- |
| Canonical concepts & figures | **203** | [`ontology/canonical-concepts.json`](ontology/canonical-concepts.json) |
| Contextual phrases (separated) | **82** | [`ontology/contextual-phrases.json`](ontology/contextual-phrases.json) |
| Cryptographic manifest | SHA-256 pinned | [`ontology/manifest.json`](ontology/manifest.json) |
| JSON Schema (Draft 2020-12) | Validated | [`schema/ontology.schema.json`](schema/ontology.schema.json) |

All records are deterministically decoded from the immutable, quote-free `data/core_graph.json` published in [`DhammaAtlas/tipitaka-release-assets`](https://github.com/DhammaAtlas/tipitaka-release-assets) (commit `39a0544c07c44a73c3fb78d494e302c4548f5452`). No primary-source prose is copied.

## Core Design Principles

- **Stable ASCII entity IDs** (`^[a-z0-9_]+$`, e.g. `nibbana`, `tanha`, `dukkha`, `sati`, `jati`) paired with NFC-normalized Sinhala-script Pāli (`pi`), Sinhala (`si`), English (`en`), and `romanized_aliases`.
- **Canonical vs. contextual separation:** canonical concepts and narrower contextual phrases are stored in separate artifacts with zero ID overlap.
- **Cryptographic provenance:** `npm run verify` replays the pinned upstream SHA-256 digest and fails closed on any drift or tampering.

## Usage (Zero Dependencies, Node 22+)

```js
import { getConcept, searchConcepts, verifyOntologyIntegrity } from '@dhamma-atlas/ontology';

const nibbana = getConcept('nibbana');
const matches = searchConcepts('තණ්හා');
const integrity = verifyOntologyIntegrity();
```

## Reproduce & Verify

```sh
npm run build   # Fetch pinned core_graph.json, verify SHA-256, regenerate ontology/*
npm run verify  # Fail-closed drift check against pinned upstream asset
npm test        # Run schema, script, disjointness, search, and SHA-256 integrity tests
```

/**
 * Lossless decoder for Tipiṭaka Release Assets `core_graph.json` wire encodings:
 * - browser-node-columns-v1
 * - front-code-v1 / front-code-v2
 * - sinhala-labels-v1 / sinhala-labels-v2
 */

const WIRE_ALPHABET = [
  ...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).filter(
    (c) => c !== '"' && c !== '\\' && c !== '~'
  ),
  ...Array.from({ length: 36 }, (_, i) => String.fromCharCode(0x100 + i)),
];
const WIRE_INDEX = new Map(WIRE_ALPHABET.map((c, i) => [c, i]));
const SINHALA_RE = /[\u0d80-\u0dff]/u;

function restoreCoreNodeColumns(core) {
  if (!Object.hasOwn(core ?? {}, 'node_column_encoding')) return core;
  const { node_column_encoding, ...rest } = core;
  if (
    node_column_encoding !== 'browser-node-columns-v1' ||
    !Array.isArray(rest.nodes) ||
    rest.nodes.length !== 2
  ) {
    throw new Error('Invalid browser core node columns.');
  }
  const [tails, cols] = rest.nodes;
  if (
    !Array.isArray(tails) ||
    !Array.isArray(cols) ||
    cols.length !== 3 ||
    !cols.every((c) => Array.isArray(c) && c.length === tails.length)
  ) {
    throw new Error('Malformed browser core node columns.');
  }
  const [ids, types, en] = cols;
  const nodes = tails.map((row, i) => [ids[i], types[i], row[0], row[1], en[i], ...row.slice(2)]);
  return { ...rest, nodes };
}

function restoreCoreFrontcode(core) {
  if (!Object.hasOwn(core ?? {}, 'frontcode_encoding')) return core;
  const { frontcode_encoding, ...rest } = core;
  if (!['front-code-v1', 'front-code-v2'].includes(frontcode_encoding)) {
    throw new Error(`Unsupported frontcode_encoding: ${frontcode_encoding}`);
  }
  const localLabels = frontcode_encoding === 'front-code-v2';
  const labelColumns = [0, 2, 3, 4];
  const nodes = [];
  for (const raw of rest.nodes) {
    const previous = nodes.at(-1);
    const row = [...raw];
    for (const col of labelColumns) {
      const value = row[col];
      const prior = previous?.[col];
      if (Array.isArray(value)) {
        const [length, suffix, local] = value;
        const useLocal = localLabels && value.length === 3 && local === 1 && col === 3;
        const base = useLocal ? row[2] : prior;
        if (typeof base !== 'string' || !Number.isSafeInteger(length) || length < 3 || length > base.length) {
          throw new Error('Invalid front-coded label tuple.');
        }
        row[col] = base.slice(0, length) + suffix;
      }
    }
    nodes.push(row);
  }
  return { ...rest, nodes };
}

function restoreSinhalaString(value) {
  if (typeof value !== 'string') throw new Error('Expected string label.');
  if (!value.startsWith('~')) return value;
  if (value.startsWith('~~')) return value.slice(1);
  if (!value.startsWith('~:') || SINHALA_RE.test(value)) {
    throw new Error('Invalid packed Sinhala core label.');
  }
  const chars = Array.from(value.slice(2));
  let text = '';
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c === '~') {
      const literal = chars[++i];
      if (literal !== '~' && !WIRE_INDEX.has(literal)) {
        throw new Error('Invalid escape in packed Sinhala core label.');
      }
      text += literal;
    } else if (WIRE_INDEX.has(c)) {
      text += String.fromCharCode(0x0d80 + WIRE_INDEX.get(c));
    } else {
      text += c;
    }
  }
  return text;
}

function restoreViewerScript(core) {
  if (!Object.hasOwn(core ?? {}, 'script_encoding')) return core;
  const { script_encoding, ...rest } = core;
  if (!['sinhala-labels-v1', 'sinhala-labels-v2'].includes(script_encoding)) {
    throw new Error(`Unsupported script_encoding: ${script_encoding}`);
  }
  const nodes = rest.nodes.map((row) => [
    row[0],
    row[1],
    restoreSinhalaString(row[2]),
    restoreSinhalaString(row[3]),
    ...row.slice(4),
  ]);
  return { ...rest, nodes };
}

export function decodeCoreGraphNodes(rawCore) {
  const decoded = restoreViewerScript(restoreCoreFrontcode(restoreCoreNodeColumns(rawCore)));
  const typeDict = decoded.node_type_dictionary ?? [];
  return decoded.nodes.map((row) => {
    const [id, typeIdx, pi, si, en, description, nodeTier, romanizedAliases] = row;
    const type = typeof typeIdx === 'number' ? typeDict[typeIdx] : typeIdx;
    return {
      id,
      type,
      tier: nodeTier ?? 'canonical',
      names: {
        pi: pi.normalize('NFC'),
        si: si.normalize('NFC'),
        en: en.normalize('NFC'),
      },
      romanized_aliases: Array.isArray(romanizedAliases)
        ? [...new Set(romanizedAliases.map((a) => String(a).normalize('NFC')))]
        : [],
      description: typeof description === 'string' ? description : '',
    };
  });
}

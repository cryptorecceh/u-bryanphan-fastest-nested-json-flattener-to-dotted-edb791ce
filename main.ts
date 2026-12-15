import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

// Fastest nested JSON flattener to dotted CSV.
// One JSON.parse, one recursive walk per row, columns interned in a Map,
// rows kept as sparse [columnIndex, text] pairs until the header order is
// known, then a single joined output string.

const NEEDS_QUOTE = /[",\n\r]/;

function field(text) {
  return NEEDS_QUOTE.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

function scalarText(value) {
  const t = typeof value;
  if (t === 'string') return value;
  if (t === 'number' || t === 'boolean') return String(value);
  if (value === null) return '';
  return JSON.stringify(value); // arrays: compact JSON text
}

const columnIndex = new Map();
const columnNames = [];

function intern(name) {
  let idx = columnIndex.get(name);
  if (idx === undefined) {
    idx = columnNames.length;
    columnIndex.set(name, idx);
    columnNames.push(name);
  }
  return idx;
}

function walk(obj, prefix, cells) {
  for (const key of Object.keys(obj)) {
    const value = obj[key];
    const name = prefix === '' ? key : prefix + '.' + key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      walk(value, name, cells);
    } else {
      cells.push(intern(name), scalarText(value));
    }
  }
}

function solve(inputText) {
  const rows = JSON.parse(inputText);
  const sparseRows = new Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const cells = [];
    walk(rows[i], '', cells);
    sparseRows[i] = cells;
  }

  const sorted = columnNames.slice().sort();
  const ncols = sorted.length;
  // perm[discoveryIndex] = position in sorted header
  const perm = new Int32Array(ncols);
  for (let i = 0; i < ncols; i++) perm[columnIndex.get(sorted[i])] = i;

  const out = new Array(rows.length + 1);
  out[0] = sorted.map(field).join(',');
  const line = new Array(ncols);
  for (let r = 0; r < rows.length; r++) {
    line.fill('');
    const cells = sparseRows[r];
    for (let c = 0; c < cells.length; c += 2) {
      line[perm[cells[c]]] = field(cells[c + 1]);
    }
    out[r + 1] = line.join(',');
  }
  return out.join('\n') + '\n';
}

let inputPath = null;
try {
  const files = readdirSync('/input');
  if (files.length > 0) inputPath = '/input/' + files[0];
} catch {
  inputPath = null;
}

if (inputPath !== null) {
  const id = inputPath.slice(7).replace(/\.in$/, '');
  writeFileSync('/output/' + id + '.out', solve(readFileSync(inputPath, 'utf8')));
} else {
  // Local sample check: stdin -> stdout.
  process.stdout.write(solve(readFileSync(0, 'utf8')));
}

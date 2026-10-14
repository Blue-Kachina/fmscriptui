import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { BUILT_IN_SET, CONSTANT_SET, FUNCTION_SET, GET_CONSTANT_SET, KEYWORD_SET } from '../src/filemaker-grammar.js';

const catalogue = JSON.parse(readFileSync(new URL('../data/fm-calc-catalogue.json', import.meta.url), 'utf8'));

test('generated name lists are up to date with data/fm-calc-catalogue.json', () => {
    const generator = fileURLToPath(new URL('../tools/generate-calc-names.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [generator, '--check'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
});

test('every catalogue name is in the lowercased sets', () => {
    assert.equal(FUNCTION_SET.size, catalogue.functions.length);
    for (const { name } of catalogue.functions) assert.ok(FUNCTION_SET.has(name.toLowerCase()), name);
    for (const { name } of catalogue.getConstants) assert.ok(GET_CONSTANT_SET.has(name.toLowerCase()), name);
    for (const { name } of catalogue.constants) assert.ok(CONSTANT_SET.has(name.toLowerCase()), name);
    assert.equal(BUILT_IN_SET.size, new Set([...CONSTANT_SET, ...GET_CONSTANT_SET]).size);
});

test('If and Case are functions, not keywords', () => {
    assert.deepEqual([...KEYWORD_SET], ['and', 'or', 'xor', 'not']);
    assert.ok(FUNCTION_SET.has('if') && FUNCTION_SET.has('case'));
});

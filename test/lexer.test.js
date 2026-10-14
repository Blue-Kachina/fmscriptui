import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { tokenize } from '../src/filemaker-lexer.js';

const golden = JSON.parse(readFileSync(new URL('./fixtures/golden-lexer-cases.json', import.meta.url), 'utf8'));

for (const { id, calc, tokens } of golden.cases) {
    test(`golden lexer case: ${id}`, () => {
        const actual = tokenize(calc)
            .filter((t) => t.type !== 'WHITE_SPACE')
            .map((t) => `${t.type}:${calc.slice(t.start, t.end)}`);
        assert.deepEqual(actual, tokens);
    });
}

test('tokens cover the whole text without gaps', () => {
    const calc = 'Let ( [ ~a = 1 ; $$b = "x" ] ; ~a & ¶ ) // done';
    let pos = 0;
    for (const t of tokenize(calc)) {
        assert.equal(t.start, pos);
        pos = t.end;
    }
    assert.equal(pos, calc.length);
});

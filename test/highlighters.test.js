// The three highlighters must classify every character the way the shared lexer does (the lexer itself is pinned
// by the golden cases in lexer.test.js).
import { highlightTree, tagHighlighter, tags } from '@lezer/highlight';
import hljs from 'highlight.js/lib/core';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { filemakerCalcLanguage } from '../src/filemaker-codemirror.js';
import { highlightFileMakerCalc } from '../src/filemaker-highlight.js';
import { isVariable, tokenize } from '../src/filemaker-lexer.js';
import filemakerHljsLanguage from '../src/hljs-language.js';

hljs.registerLanguage('filemaker', filemakerHljsLanguage);

const fixtures = new URL('./fixtures/', import.meta.url);
const golden = JSON.parse(readFileSync(new URL('golden-lexer-cases.json', fixtures), 'utf8'));

const samples = [
    ...golden.cases.map(({ id, calc }) => [`golden: ${id}`, calc]),
    ...readdirSync(new URL('fmcalc/', fixtures))
        .filter((name) => name.endsWith('.fmcalc'))
        .map((name) => [`fixture: ${name}`, readFileSync(new URL(`fmcalc/${name}`, fixtures), 'utf8')]),
    ['names next to digits', 'x1 + 1abc(2) + a.5 - 2.5e3'],
    ['any-case calls and constants', 'trim ( "a" ) & If ( not IsEmpty ( $x ) ; TRUE ; false ) & JSONString'],
    ['Get across lines', 'Get (\n  CurrentDate\n) & get(ScriptParameter) & GET ( Foo ( 1 ) )'],
    ['calls with their ( on the next line', 'Substitute\n( a ; "b" ; "c" ) & MyFunction\n\n  ( 1 )'],
    ['let variables', 'Let ( [ ~x = 1 ; ~sub.total~2 = ~x ] ; ~x & $~y )'],
    ['string continued by a trailing backslash', 'Let ( [\n  $$b = "x\\\n y" ;\n  c = 2\n] ; c )'],
    ['quoted names', '${Table::If} & ${across\nlines} & Table :: Field[2]'],
    ['unterminated block comment', '1 /* open\n comment ; Left ( x ; 1 )'],
    ['unterminated string', '"open\nstring ; Left ( x ; 1 )'],
    ['bad characters', "'a' ~b # @"],
];

// Class names per highlighter -> one shared vocabulary
const HLJS = {
    'hljs-comment': 'comment',
    'hljs-string': 'string',
    'hljs-number': 'number',
    'hljs-operator': 'operator',
    'hljs-keyword': 'keyword',
    'hljs-title function_': 'function',
    'hljs-built_in': 'getConstant',
    'hljs-literal': 'constant',
    'hljs-property': 'name',
    'hljs-symbol': 'paragraph',
    'hljs-variable': 'variable',
};
// Highlights a parsed tree straight into the shared vocabulary (a tag also matches the rules for its parents,
// e.g. lineComment -> comment, operatorKeyword -> keyword)
const CODEMIRROR = tagHighlighter([
    { tag: tags.comment, class: 'comment' },
    { tag: tags.string, class: 'string' },
    { tag: tags.number, class: 'number' },
    { tag: tags.operator, class: 'operator' },
    { tag: tags.keyword, class: 'keyword' },
    { tag: tags.special(tags.variableName), class: 'function' },
    { tag: tags.atom, class: 'getConstant' },
    { tag: tags.literal, class: 'constant' },
    { tag: tags.typeName, class: 'name' },
    { tag: tags.escape, class: 'paragraph' },
    { tag: tags.local(tags.variableName), class: 'variable' },
]);
const LEXER = {
    LINE_COMMENT: 'comment',
    BLOCK_COMMENT: 'comment',
    STRING: 'string',
    NUMBER: 'number',
    OPERATOR: 'operator',
    KEYWORD_LOGICAL: 'keyword',
    KEYWORD_FUNCTION: 'function',
    GET_CONSTANT: 'getConstant',
    CONSTANT: 'constant',
    FIELD_REFERENCE: 'name',
    QUOTED_NAME: 'name',
    PARAGRAPH_MARK: 'paragraph',
};

function lookup(table, key) {
    if (key == null) return null;
    assert.ok(key in table, `unexpected class ${JSON.stringify(key)}`);
    return table[key];
}

/** One entry per UTF-16 code unit of `code`: the expected class, or null for plain text. */
function expectedClasses(code) {
    const out = [];
    for (const t of tokenize(code)) {
        const text = code.slice(t.start, t.end);
        const cls = t.type === 'IDENTIFIER' ? (isVariable(text) ? 'variable' : null) : (LEXER[t.type] ?? null);
        for (let i = t.start; i < t.end; i++) out.push(cls);
    }
    return out;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#x27': "'" };

/** Per-character classes of highlight.js-style markup; nested spans (e.g. comment doctags) take the outer class. */
function htmlClasses(html) {
    const out = [];
    const stack = [];
    for (const [part, open, entity] of html.matchAll(/<span class="([^"]*)">|<\/span>|&([a-z#0-9]+);|[^<&]+/g)) {
        if (open !== undefined) stack.push(open);
        else if (part === '</span>') stack.pop();
        else {
            const text = entity !== undefined ? ENTITIES[entity] : part;
            assert.ok(text !== undefined, `unexpected entity ${part}`);
            for (let i = 0; i < text.length; i++) out.push(lookup(HLJS, stack[0]));
        }
    }
    return out;
}

/**
 * Per-character classes of `code.slice(from)`, parsed as an embedded range starting at `from`. Like any parse
 * result, the tree's positions are relative to the start of its range.
 */
function codeMirrorClasses(code, from = 0) {
    const tree = filemakerCalcLanguage.parser.parse(code, undefined, [{ from, to: code.length }]);
    assert.equal(tree.length, code.length - from);
    const out = new Array(tree.length).fill(null);
    highlightTree(tree, CODEMIRROR, (start, end, cls) => {
        assert.ok(!cls.includes(' '), `one class per token, got ${cls}`);
        out.fill(cls, start, end);
    });
    return out;
}

/** Readable diff: the text with each run of characters labelled by its class. */
function runs(code, classes) {
    const out = [];
    for (let i = 0; i < code.length; i++) {
        const last = out.at(-1);
        if (last && last.cls === classes[i]) last.text += code[i];
        else out.push({ cls: classes[i], text: code[i] });
    }
    return out.filter((r) => r.cls !== null || r.text.trim() !== '').map((r) => `${r.cls ?? 'plain'}:${r.text}`);
}

for (const [label, code] of samples) {
    test(`highlighters match the lexer: ${label}`, async (t) => {
        const expected = runs(code, expectedClasses(code));
        await t.test('fallback', () => assert.deepEqual(runs(code, htmlClasses(highlightFileMakerCalc(code))), expected));
        await t.test('highlight.js', () => {
            const html = hljs.highlight(code, { language: 'filemaker', ignoreIllegals: true }).value;
            assert.deepEqual(runs(code, htmlClasses(html)), expected);
        });
        await t.test('CodeMirror', () => assert.deepEqual(runs(code, codeMirrorClasses(code)), expected));
    });
}

test('CodeMirror parses an embedded range at its document position', () => {
    const prefix = '```filemaker\n';
    const calc = 'Left ( $text ; 2 ) // first two';
    assert.deepEqual(runs(calc, codeMirrorClasses(prefix + calc, prefix.length)), runs(calc, expectedClasses(calc)));
});

test('fallback escapes HTML', () => {
    assert.equal(highlightFileMakerCalc('a<b & "<i>"'), 'a<span class="hljs-operator">&lt;</span>b <span class="hljs-operator">&amp;</span> <span class="hljs-string">"&lt;i&gt;"</span>');
});

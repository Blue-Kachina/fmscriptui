/**
 * FileMaker calculation lexer.
 *
 * A plain-JS port of FMCuttingBoard's vscode/src/core/CalcLexer.ts, which is itself a port of its JetBrains JFlex
 * lexer: the same rules in the same order, longest match wins, earlier rule wins ties. It is pinned by the golden
 * cases vendored into test/fixtures/golden-lexer-cases.json, and it is the reference the three highlighters are
 * tested against.
 *
 * Token types: WHITE_SPACE, BAD_CHARACTER, IDENTIFIER ($variables, ~variables and plain names), NUMBER, STRING, LINE_COMMENT,
 * BLOCK_COMMENT, OPERATOR, LPAREN, RPAREN, LBRACKET, RBRACKET, LBRACE, RBRACE, KEYWORD_LOGICAL, FIELD_REFERENCE,
 * QUOTED_NAME, PARAGRAPH_MARK, KEYWORD_FUNCTION (any name followed by '('), GET_CONSTANT (a name inside
 * Get ( ... )) and CONSTANT (a named constant such as True or JSONString).
 */
import {
    CONSTANT_SET,
    FIELD_REFERENCE_SOURCE,
    LET_VARIABLE_SOURCE,
    NAME_SOURCE,
    NUMBER_SOURCE,
    QUOTED_NAME_SOURCE,
    VARIABLE_SOURCE,
} from './filemaker-grammar.js';

const RULES = [
    [/[ \t\f\r\n]+/uy, 'WHITE_SPACE'],
    [/\/\/[^\n\r]*/uy, 'LINE_COMMENT'],
    // Unterminated block comments and strings run to the end of the text
    [/\/\*[\s\S]*?(?:\*\/|$)/uy, 'BLOCK_COMMENT'],
    [/"(?:[^\\"]|\\[\s\S])*"?/uy, 'STRING'],
    [new RegExp(NUMBER_SOURCE, 'uy'), 'NUMBER'],
    [new RegExp(QUOTED_NAME_SOURCE, 'uy'), 'QUOTED_NAME'],
    [new RegExp(FIELD_REFERENCE_SOURCE, 'uy'), 'FIELD_REFERENCE'],
    [/(?:and|or|xor|not)/iuy, 'KEYWORD_LOGICAL'],
    [new RegExp(VARIABLE_SOURCE, 'uy'), 'IDENTIFIER'],
    [new RegExp(LET_VARIABLE_SOURCE, 'uy'), 'IDENTIFIER'],
    [/¶/uy, 'PARAGRAPH_MARK'],
    [/(?:<=|>=|<>|≠|≤|≥|::)/uy, 'OPERATOR'],
    [/[+\-*/=^<>&;,]/uy, 'OPERATOR'],
    [/\(/uy, 'LPAREN'],
    [/\)/uy, 'RPAREN'],
    [/\[/uy, 'LBRACKET'],
    [/\]/uy, 'RBRACKET'],
    [/\{/uy, 'LBRACE'],
    [/\}/uy, 'RBRACE'],
    [new RegExp(NAME_SOURCE, 'uy'), 'IDENTIFIER'],
    [/[\s\S]/uy, 'BAD_CHARACTER'],
];

// Characters for which Java's Character.isWhitespace() is true (the reference lexer is Java; no-break spaces are
// excluded, unlike JS \s)
export const JAVA_WHITESPACE_CLASS = '[\\u0009-\\u000D\\u001C-\\u0020\\u1680\\u2000-\\u2006\\u2008-\\u200A\\u2028\\u2029\\u205F\\u3000]';
const JAVA_WHITESPACE = new RegExp(`^${JAVA_WHITESPACE_CLASS}$`);
const JAVA_LETTER_OR_DIGIT = /^[\p{L}\p{Nd}]$/u;

/**
 * The longest raw token starting at `pos`, before identifiers are classified. Exposed for line-at-a-time
 * tokenizers (filemaker-codemirror.js), which pass one line as `text`.
 */
export function matchAt(text, pos) {
    let best = null;
    for (const [re, type] of RULES) {
        re.lastIndex = pos;
        const m = re.exec(text);
        if (m && m[0].length > 0 && (!best || pos + m[0].length > best.end)) {
            best = { type, end: pos + m[0].length };
        }
    }
    // The last rule always matches one code point, so best is set
    return best;
}

/** Whether an IDENTIFIER token's text is a $local, $$global or ~let variable rather than a plain name. */
export function isVariable(identifierText) {
    return identifierText.startsWith('$') || identifierText.startsWith('~');
}

/** Splits a calculation into `{ type, start, end }` tokens covering all of `text`. */
export function tokenize(text) {
    const tokens = [];
    let pos = 0;
    while (pos < text.length) {
        const { type, end } = matchAt(text, pos);
        tokens.push({ type: type === 'IDENTIFIER' ? classify(text, pos, end) : type, start: pos, end });
        pos = end;
    }
    return tokens;
}

// FMCuttingBoard's FileMakerCalculationLexerAdapter.classify: calls, Get ( X ) constants and named constants
function classify(text, start, end) {
    if (text[start] === '$') return 'IDENTIFIER';

    let next = end;
    while (next < text.length && JAVA_WHITESPACE.test(text[next])) next++;
    if (next < text.length && text[next] === '(') return 'KEYWORD_FUNCTION';

    if (isInsideGetCall(text, start)) return 'GET_CONSTANT';

    return CONSTANT_SET.has(text.substring(start, end).toLowerCase()) ? 'CONSTANT' : 'IDENTIFIER';
}

function isInsideGetCall(text, start) {
    let i = start - 1;
    while (i >= 0 && JAVA_WHITESPACE.test(text[i])) i--;
    if (i < 0 || text[i] !== '(') return false;
    i--;
    while (i >= 0 && JAVA_WHITESPACE.test(text[i])) i--;
    const wordEnd = i + 1;
    while (i >= 0 && (JAVA_LETTER_OR_DIGIT.test(text[i]) || text[i] === '_' || text[i] === '.')) i--;
    return text.substring(i + 1, wordEnd).toLowerCase() === 'get';
}

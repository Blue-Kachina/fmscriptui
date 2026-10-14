/**
 * highlight.js language definition for FileMaker Calculation syntax.
 *
 * Classifies tokens the same way as the shared lexer (filemaker-lexer.js); test/highlighters.test.js checks that
 * character by character. Needs highlight.js 11.6+ for `unicodeRegex` (FileMaker names may use any letters).
 */
import {
    CONSTANT_NAMES,
    FIELD_REFERENCE_SOURCE,
    LET_VARIABLE_SOURCE,
    LOGICAL_KEYWORDS,
    NAME_SOURCE,
    NUMBER_SOURCE,
    OPERATOR_SOURCE,
    PARAGRAPH_MARK,
    QUOTED_NAME_SOURCE,
    VARIABLE_SOURCE,
} from './filemaker-grammar.js';

const NAME_CHAR = String.raw`[\p{L}\p{Nd}_.]`;
// highlight.js searches for each mode anywhere in the text, so a mode must not start partway through a longer
// name: a number not after any name character (the "1" in "x1"), a name not after a letter, '_' or '.' (a digit
// before it is fine: "1abc(" is the number 1 followed by a call, as in the lexer)
const NOT_IN_NAME = `(?<!${NAME_CHAR})`;
const NAME_START = String.raw`(?<![\p{L}_.])`;
const LOGICAL_WORD = `(?:${LOGICAL_KEYWORDS.join('|')})(?!${NAME_CHAR})`;

function re(source) {
    return new RegExp(source, 'u');
}

export default function (hljs) {
    return {
        name: 'FileMaker',
        aliases: ['fmfn'],
        case_insensitive: true,
        unicodeRegex: true,
        keywords: {
            $pattern: re(NAME_SOURCE),
            keyword: [...LOGICAL_KEYWORDS],
            literal: [...CONSTANT_NAMES],
        },
        contains: [
            hljs.COMMENT('//', '$'),
            hljs.COMMENT('/\\*', '\\*/'),
            {
                // Strings may span lines; an unterminated one runs to the end, as in FileMaker
                scope: 'string',
                begin: '"',
                end: '"',
                contains: [{ match: /\\[\s\S]/ }],
            },
            { scope: 'property', match: re(QUOTED_NAME_SOURCE) },
            { scope: 'property', match: re(`${NAME_START}${FIELD_REFERENCE_SOURCE}`) },
            {
                // Get ( AccountName ): any name inside a Get call is one of its parameters
                match: [re(`${NAME_START}get`), /\s*\(\s*/, re(`${NAME_SOURCE}(?!${NAME_CHAR}|\\s*\\()`)],
                scope: { 1: 'title.function', 3: 'built_in' },
            },
            // Any name followed by '(' is a call: built-in, custom or plug-in function
            { scope: 'title.function', match: re(`${NAME_START}(?!${LOGICAL_WORD})${NAME_SOURCE}(?=\\s*\\()`) },
            { scope: 'variable', match: re(VARIABLE_SOURCE) },
            { scope: 'variable', match: re(LET_VARIABLE_SOURCE) },
            { scope: 'symbol', match: re(PARAGRAPH_MARK) },
            { scope: 'number', match: re(`${NOT_IN_NAME}(?:${NUMBER_SOURCE})`), relevance: 0 },
            { scope: 'operator', match: re(OPERATOR_SOURCE) },
        ],
    };
}

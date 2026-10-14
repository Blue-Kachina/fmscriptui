/**
 * CodeMirror 6 language support for FileMaker Calculation syntax.
 *
 * Its parser runs the shared lexer (filemaker-lexer.js) over the whole calculation and hands CodeMirror a flat
 * syntax tree with one node per token, so it classifies tokens exactly like hljs-language.js and
 * filemaker-highlight.js do. Unlike those two (which produce static HTML for a read-only preview), it lets a
 * ```filemaker fence be edited directly with live syntax highlighting, the same as any other CodeMirror-backed
 * language, rather than needing a separate rendered preview pane.
 *
 * Each edit re-tokenizes the whole calculation instead of only the changed lines. That's a single linear pass,
 * and calculations are small, so it isn't noticeable; in return there's no line-at-a-time approximation of the
 * lexer (a call whose '(' is on the next line, strings and comments spanning lines, Get ( ... ) across lines).
 *
 * `@codemirror/language` is a required peer dependency of this one export (there's no meaningful
 * "no CodeMirror" fallback for a CodeMirror language, unlike the optional highlight.js peer), along with the
 * `@lezer/common` and `@lezer/highlight` packages it already depends on.
 */
import { defineLanguageFacet, Language, languageDataProp, LanguageSupport } from '@codemirror/language';
import { NodeSet, NodeType, Parser, Tree } from '@lezer/common';
import { styleTags, tags } from '@lezer/highlight';
import { isVariable, tokenize } from './filemaker-lexer.js';

// Highlight tags per node. Most avoid the bare tags because this app's only active HighlightStyle
// (@codemirror/language's own `defaultHighlightStyle`, consumed at fallback priority via `basicSetup`; there's no
// fuller theme layered on top) has no rule for them, so anything landing on one silently renders with no color:
// - local(variableName) for $var/$$global/~let, not plain variableName.
// - special(variableName) for functions, not standard(variableName).
// - typeName for Table::Field, which reads as a qualified name; plain propertyName has no rule.
const NODES = [
    ['LineComment', tags.lineComment],
    ['BlockComment', tags.blockComment],
    ['String', tags.string],
    ['Number', tags.number],
    ['Operator', tags.operator],
    ['LogicalOperator', tags.operatorKeyword],
    ['FunctionName', tags.special(tags.variableName)],
    ['GetConstant', tags.atom],
    ['Constant', tags.literal],
    ['FieldReference', tags.typeName],
    ['QuotedName', tags.typeName],
    ['ParagraphMark', tags.escape],
    ['Variable', tags.local(tags.variableName)],
    ['Name', tags.name],
    ['Paren', tags.paren],
    ['SquareBracket', tags.squareBracket],
    ['Brace', tags.brace],
    // Left unstyled, like the other highlighters do (tags.invalid would turn it red)
    ['Invalid', null],
];

// Lexer token type -> node name. Whitespace gets no node; IDENTIFIER is split into Variable and Name below.
const NODE_BY_TOKEN = {
    LINE_COMMENT: 'LineComment',
    BLOCK_COMMENT: 'BlockComment',
    STRING: 'String',
    NUMBER: 'Number',
    OPERATOR: 'Operator',
    KEYWORD_LOGICAL: 'LogicalOperator',
    KEYWORD_FUNCTION: 'FunctionName',
    GET_CONSTANT: 'GetConstant',
    CONSTANT: 'Constant',
    FIELD_REFERENCE: 'FieldReference',
    QUOTED_NAME: 'QuotedName',
    PARAGRAPH_MARK: 'ParagraphMark',
    LPAREN: 'Paren',
    RPAREN: 'Paren',
    LBRACKET: 'SquareBracket',
    RBRACKET: 'SquareBracket',
    LBRACE: 'Brace',
    RBRACE: 'Brace',
    BAD_CHARACTER: 'Invalid',
};

const languageData = defineLanguageFacet({
    commentTokens: { line: '//', block: { open: '/*', close: '*/' } },
    closeBrackets: { brackets: ['(', '[', '{', '"'] },
});

const TOP_ID = 0;
const nodeSet = new NodeSet([
    NodeType.define({ id: TOP_ID, name: 'Calculation', top: true, props: [[languageDataProp, languageData]] }),
    ...NODES.map(([name], index) => NodeType.define({ id: index + 1, name })),
]).extend(styleTags(Object.fromEntries(NODES.filter(([, tag]) => tag))));
const NODE_ID = Object.fromEntries(NODES.map(([name], index) => [name, index + 1]));

/** Builds the tree for text that starts at document position `from`. */
function buildTree(text, from) {
    const buffer = [];
    for (const token of tokenize(text)) {
        const node =
            token.type === 'IDENTIFIER'
                ? isVariable(text.slice(token.start, token.end)) ? 'Variable' : 'Name'
                : NODE_BY_TOKEN[token.type];
        if (node) buffer.push(NODE_ID[node], from + token.start, from + token.end, 4);
    }
    return Tree.build({ buffer, nodeSet, topID: TOP_ID, start: from, length: text.length });
}

class FileMakerCalcParser extends Parser {
    createParse(input, fragments, ranges) {
        // A calculation is parsed in one step. When embedded (e.g. a fenced block in markdown) it is one range;
        // if it ever spans several, the text between them is tokenized too, which only affects highlighting there.
        const from = ranges[0].from;
        const to = ranges[ranges.length - 1].to;
        return {
            parsedPos: from,
            stoppedAt: null,
            stopAt(pos) {
                this.stoppedAt = pos;
            },
            advance() {
                this.parsedPos = to;
                return buildTree(input.read(from, to), from);
            },
        };
    }
}

/** The bare Language, in case a consumer wants to compose it into a larger extension set. */
export const filemakerCalcLanguage = new Language(languageData, new FileMakerCalcParser(), [], 'filemaker');

/**
 * Matches the convention CodeMirror language packages use: export a factory that returns a
 * LanguageSupport instance, ready to drop into an EditorState's extensions (or, as in this app's
 * case, to hand back from a LanguageDescription's `load()`).
 */
export function filemakerCalc() {
    return new LanguageSupport(filemakerCalcLanguage);
}

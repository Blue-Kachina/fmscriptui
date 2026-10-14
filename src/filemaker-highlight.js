/**
 * Dependency-free FileMaker calculation syntax highlighter.
 *
 * This is the fallback used by render.js when no `window.hljs` is present. It renders the tokens of the shared
 * lexer (filemaker-lexer.js) as the same `.hljs-*`-classed markup the highlight.js integration produces, so
 * filemaker-script.css styles both paths identically. It intentionally only implements this one grammar; it is
 * not a general-purpose highlighting engine.
 */
import { isVariable, tokenize } from './filemaker-lexer.js';

// Lexer token type -> highlight.js class. Types not listed (whitespace, plain names, brackets) are left unwrapped.
const CLASS_BY_TYPE = {
    LINE_COMMENT: 'hljs-comment',
    BLOCK_COMMENT: 'hljs-comment',
    STRING: 'hljs-string',
    NUMBER: 'hljs-number',
    OPERATOR: 'hljs-operator',
    KEYWORD_LOGICAL: 'hljs-keyword',
    KEYWORD_FUNCTION: 'hljs-title function_',
    GET_CONSTANT: 'hljs-built_in',
    CONSTANT: 'hljs-literal',
    FIELD_REFERENCE: 'hljs-property',
    QUOTED_NAME: 'hljs-property',
    PARAGRAPH_MARK: 'hljs-symbol',
};

function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function classFor(token, text) {
    if (token.type === 'IDENTIFIER') return isVariable(text) ? 'hljs-variable' : null;
    return CLASS_BY_TYPE[token.type] ?? null;
}

/** Returns HTML markup for a FileMaker calculation source string. */
export function highlightFileMakerCalc(code) {
    let out = '';
    for (const token of tokenize(code)) {
        const text = code.slice(token.start, token.end);
        const cls = classFor(token, text);
        out += cls ? `<span class="${cls}">${escapeHtml(text)}</span>` : escapeHtml(text);
    }
    return out;
}

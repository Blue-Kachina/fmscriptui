/**
 * CodeMirror 6 language support for FileMaker Calculation syntax.
 *
 * Built on the same shared grammar data as hljs-language.js / filemaker-highlight.js (see
 * filemaker-grammar.js) so all three highlighters classify tokens identically. Unlike those two
 * (which produce static HTML for a read-only preview), this is a StreamLanguage: it lets a
 * ```filemaker fence be edited directly with live syntax highlighting, the same as any other
 * CodeMirror-backed language, rather than needing a separate rendered preview pane.
 *
 * `@codemirror/language` is a required peer dependency of this one export (there's no meaningful
 * "no CodeMirror" fallback for a CodeMirror language, unlike the optional highlight.js peer).
 */
import { LanguageSupport, StreamLanguage } from '@codemirror/language';
import {
    BUILT_IN_SET,
    FUNCTION_SET,
    KEYWORD_SET,
    NUMBER_PATTERN,
    OPERATOR_PATTERN,
    VARIABLE_PATTERN,
} from './filemaker-grammar.js';

const WORD_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*/;
const DOUBLE_STRING_PATTERN = /^"(?:\\.|[^"\r\n])*"/;
const SINGLE_STRING_PATTERN = /^'(?:\\.|[^'\r\n])*'/;
const BLOCK_COMMENT_END_PATTERN = /^[\s\S]*?\*\//;

function tokenBase(stream, state) {
    if (state.inBlockComment) {
        if (stream.match(BLOCK_COMMENT_END_PATTERN)) {
            state.inBlockComment = false;
        } else {
            stream.skipToEnd();
        }
        return 'comment';
    }
    if (stream.eatSpace()) {
        return null;
    }
    if (stream.match('/*')) {
        if (!stream.match(BLOCK_COMMENT_END_PATTERN)) {
            state.inBlockComment = true;
        }
        return 'comment';
    }
    if (stream.match('//')) {
        stream.skipToEnd();
        return 'comment';
    }
    if (stream.match(DOUBLE_STRING_PATTERN) || stream.match(SINGLE_STRING_PATTERN)) {
        return 'string';
    }
    if (stream.match(VARIABLE_PATTERN)) {
        return 'variable';
    }
    if (stream.match(NUMBER_PATTERN)) {
        return 'number';
    }
    if (stream.match(OPERATOR_PATTERN)) {
        return 'operator';
    }
    if (stream.match(WORD_PATTERN)) {
        const word = stream.current();
        if (KEYWORD_SET.has(word)) return 'keyword';
        if (BUILT_IN_SET.has(word)) return 'atom';
        if (FUNCTION_SET.has(word)) return 'builtin';
        return null;
    }
    stream.next();
    return null;
}

/** The bare StreamLanguage, in case a consumer wants to compose it into a larger extension set. */
export const filemakerCalcStreamLanguage = StreamLanguage.define({
    name: 'filemaker',
    startState: () => ({ inBlockComment: false }),
    token: tokenBase,
});

/**
 * Matches the convention CodeMirror language packages use: export a factory that returns a
 * LanguageSupport instance, ready to drop into an EditorState's extensions (or, as in this app's
 * case, to hand back from a LanguageDescription's `load()`).
 */
export function filemakerCalc() {
    return new LanguageSupport(filemakerCalcStreamLanguage);
}

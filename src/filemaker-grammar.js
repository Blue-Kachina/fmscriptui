/**
 * Shared FileMaker calculation grammar data.
 *
 * Single source of truth for the name lists and token patterns, consumed by filemaker-lexer.js (the reference
 * tokenizer, which the dependency-free fallback highlighter filemaker-highlight.js renders from),
 * hljs-language.js (the highlight.js integration, for consumers that provide `window.hljs`) and
 * filemaker-codemirror.js (a CodeMirror 6 language for inline-editable syntax highlighting).
 *
 * The names come from the calculation catalogue that fmscriptinventory scrapes from Claris' help, via the
 * generated filemaker-calc-names.generated.js. The token rules mirror FMCuttingBoard's .fmcalc lexer, so the
 * same calculation highlights the same way here, in its JetBrains/VS Code plugins, and in its golden tests.
 *
 * FileMaker names are case-insensitive, so every Set below holds lowercased names: look words up with
 * `SET.has(word.toLowerCase())`.
 */
import { CATALOGUE_SOURCE, CONSTANT_NAMES, FUNCTION_NAMES, GET_CONSTANT_NAMES } from './filemaker-calc-names.generated.js';

export { CATALOGUE_SOURCE, CONSTANT_NAMES, FUNCTION_NAMES, GET_CONSTANT_NAMES };

/** Word operators. If, Case and Let are not keywords in FileMaker: they are ordinary functions. */
export const LOGICAL_KEYWORDS = Object.freeze(['and', 'or', 'xor', 'not']);

// Regex sources (no flags) for the token rules. Every one of them needs the 'u' flag for the \p{...} classes.

/** A table, field, function or Let variable name; FileMaker allows any letters, digits, '_' and '.'. */
export const NAME_SOURCE = String.raw`[\p{L}_][\p{L}\p{Nd}_.]*`;
/** $local and $$global variables. '~' is allowed, e.g. $~private. */
export const VARIABLE_SOURCE = String.raw`\$\$?[\p{L}_~][\p{L}\p{Nd}_.~]*`;
/** ~name Let variables, a convention for marking a Let binding as local. */
export const LET_VARIABLE_SOURCE = String.raw`~[\p{L}\p{Nd}_.~]*`;
export const NUMBER_SOURCE = String.raw`[0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|\.[0-9]+(?:[eE][+-]?[0-9]+)?`;
/** Table::Field, one token even with blanks around the '::'. */
export const FIELD_REFERENCE_SOURCE = String.raw`${NAME_SOURCE}[ \t]*::[ \t]*${NAME_SOURCE}`;
/** ${ ... } quotes a table or field name that collides with a reserved word, e.g. ${Table::If}. */
export const QUOTED_NAME_SOURCE = String.raw`\$\{[^}]*\}?`;
export const OPERATOR_SOURCE = String.raw`<=|>=|<>|≠|≤|≥|::|[+\-*/=^<>&;,]`;
export const PARAGRAPH_MARK = '¶';

export const VARIABLE_PATTERN = new RegExp(VARIABLE_SOURCE, 'u');
export const NUMBER_PATTERN = new RegExp(NUMBER_SOURCE, 'u');
export const OPERATOR_PATTERN = new RegExp(OPERATOR_SOURCE, 'u');

// Space-joined forms, for consumers that hand word lists to a scanner that does its own lookup
export const KEYWORDS = LOGICAL_KEYWORDS.join(' ');
export const FUNCTIONS = FUNCTION_NAMES.join(' ');
export const BUILTIN_CONSTANTS = [...CONSTANT_NAMES, ...GET_CONSTANT_NAMES].join(' ');

function lowerSet(names) {
    return new Set(names.map((name) => name.toLowerCase()));
}

export const KEYWORD_SET = lowerSet(LOGICAL_KEYWORDS);
export const FUNCTION_SET = lowerSet(FUNCTION_NAMES);
export const CONSTANT_SET = lowerSet(CONSTANT_NAMES);
export const GET_CONSTANT_SET = lowerSet(GET_CONSTANT_NAMES);
/** Named constants plus Get ( ... ) parameter names. */
export const BUILT_IN_SET = new Set([...CONSTANT_SET, ...GET_CONSTANT_SET]);

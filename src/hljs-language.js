/** highlight.js language definition for FileMaker Calculation syntax */
import {
    KEYWORDS,
    BUILTIN_CONSTANTS,
    FUNCTIONS,
    VARIABLE_PATTERN,
    NUMBER_PATTERN,
    OPERATOR_PATTERN,
} from './filemaker-grammar.js';

export default function (hljs) {
    const VARIABLE = {
        scope: 'variable',
        begin: VARIABLE_PATTERN,
    };

    const OPERATOR = {
        scope: 'operator',
        match: OPERATOR_PATTERN,
    };

    const NUMBER = {
        scope: 'number',
        match: NUMBER_PATTERN,
        relevance: 0,
    };

    const DOUBLE_STRING = {
        scope: 'string',
        begin: '"',
        end: '"',
        illegal: /[\r\n]/,
        contains: [{ begin: /\\./ }],
    };

    const SINGLE_STRING = {
        scope: 'string',
        begin: "'",
        end: "'",
        illegal: /[\r\n]/,
        contains: [{ begin: /\\./ }],
    };

    return {
        name: 'FileMaker',
        aliases: ['fmfn'],
        case_insensitive: false,
        keywords: {
            keyword: KEYWORDS,
            built_in: BUILTIN_CONSTANTS,
            'title.function': FUNCTIONS,
        },
        contains: [
            hljs.COMMENT('//', '$'),
            hljs.COMMENT('/\\*', '\\*/'),
            DOUBLE_STRING,
            SINGLE_STRING,
            VARIABLE,
            NUMBER,
            OPERATOR,
        ],
    };
}

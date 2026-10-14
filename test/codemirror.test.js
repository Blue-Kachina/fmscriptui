import { ensureSyntaxTree } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filemakerCalc } from '../src/filemaker-codemirror.js';

test('works as an editor language', () => {
    const doc = 'Substitute\n( $text ; "a" ; ¶ )';
    const state = EditorState.create({ doc, extensions: [filemakerCalc()] });
    const tree = ensureSyntaxTree(state, doc.length, 5000);
    assert.equal(tree.type.name, 'Calculation');
    assert.equal(tree.resolve(1, 1).name, 'FunctionName');
    assert.equal(tree.resolve(doc.indexOf('$text') + 1, 1).name, 'Variable');
    assert.deepEqual(state.languageDataAt('commentTokens', 3)[0], { line: '//', block: { open: '/*', close: '*/' } });
    assert.deepEqual(state.languageDataAt('closeBrackets', 3)[0].brackets, ['(', '[', '{', '"']);
});

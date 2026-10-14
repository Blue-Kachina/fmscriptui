# fmscriptui

Renders ` ```filemaker-script ` fenced code blocks into accordion-style HTML, similar to how [mermaid](https://github.com/mermaid-js/mermaid) turns ` ```mermaid ` blocks into diagrams. Ships with a matching [highlight.js](https://github.com/highlightjs/highlight.js) language definition for embedded FileMaker calculation syntax, and a plain CSS stylesheet.

No build step, no required dependencies. `highlight.js` (11.6+) is an optional peer — if `window.hljs` is present, embedded calculation blocks get highlighted through it; otherwise a small built-in, dependency-free tokenizer (`filemaker-highlight.js`) highlights them instead, using the same grammar data and producing the same `.hljs-*` classes, so `filemaker-script.css` styles either path identically.

## Install

```json
"dependencies": {
    "fmscriptui": "github:Blue-Kachina/fmscriptui"
}
```

## Usage

Given markdown that's already been rendered to HTML (e.g. via `Str::markdown()`, `marked`, `commonmark`, etc.), a ` ```filemaker-script ` fence becomes:

```html
<pre><code class="language-filemaker-script">1. If [ Get ( CurrentDate ) &gt; myDate ]
    → Calculation:
        Get ( CurrentDate ) &gt; myDate
2. Exit Script
</code></pre>
```

Call `renderFileMakerScripts()` after the HTML is in the DOM (e.g. after a markdown preview swap) to transform every such block into an accordion:

```js
import { renderFileMakerScripts } from 'fmscriptui';
import filemakerHljsLanguage from 'fmscriptui/hljs-language';
import 'fmscriptui/filemaker-script.css';
import hljs from 'highlight.js';

hljs.registerLanguage('filemaker', filemakerHljsLanguage);
hljs.registerAliases('fmfn', { languageName: 'filemaker' });
window.hljs = hljs; // renderFileMakerScripts looks for window.hljs to highlight embedded calculations

document.addEventListener('DOMContentLoaded', () => renderFileMakerScripts());
```

`renderFileMakerScripts(root)` accepts an optional root element/document to scope the query (defaults to `document`), which is useful when re-rendering only a swapped-in fragment (e.g. htmx).

## The `filemaker-script` fence grammar

Each line is either a **step header** (column 0) or, indented beneath a step, an **option line** (`   → Key: Value`, with an optional multi-line calculation value). A step with no options renders as a simple row; a step with one or more options renders as a `<details>` accordion.

See **[FENCE_FORMAT.md](FENCE_FORMAT.md)** for the full, authoritative spec — every rule, edge case, and a worked example. That's the doc to point at if you're generating this content from another tool or LLM skill, not just consuming it.

## Exports

| Export | Description |
|---|---|
| `fmscriptui` | `renderFileMakerScripts(root = document)` |
| `fmscriptui/hljs-language` | default export: `(hljs) => languageDefinition`, for `hljs.registerLanguage('filemaker', ...)` |
| `fmscriptui/filemaker-highlight` | `highlightFileMakerCalc(code)` — the dependency-free fallback used automatically by `render.js` when `window.hljs` is absent; also importable directly |
| `fmscriptui/filemaker-codemirror` | `filemakerCalc()` — a CodeMirror 6 `LanguageSupport` for editing/highlighting a `filemaker` fence inline, the same as any other CodeMirror-backed language. Its parser runs the shared lexer, so it highlights exactly like the other two. Also exports the bare `filemakerCalcLanguage`. Requires `@codemirror/language` as a peer (plus `@lezer/common` and `@lezer/highlight`, which it already depends on). |
| `fmscriptui/filemaker-lexer` | `tokenize(code)` — the reference tokenizer the highlighters above are tested against; returns `{ type, start, end }` tokens |
| `fmscriptui/filemaker-grammar` | raw name lists, lowercased lookup sets (`FUNCTION_SET`, `CONSTANT_SET`, …) and token patterns shared by the highlighters above |
| `fmscriptui/filemaker-script.css` | plain CSS for `.fm-*` classes and `language-filemaker` syntax colors |

## Calculation syntax: where it comes from

The highlighters don't keep their own word lists or token rules:

- **Names** (231 functions, 138 `Get ( … )` parameters, 46 named constants) are generated from the calculation catalogue that [fmscriptinventory](https://github.com/Blue-Kachina/fmscriptinventory) builds from Claris' help. It's vendored as `data/fm-calc-catalogue.json`. `tools/generate-calc-names.mjs` turns it into `src/filemaker-calc-names.generated.js`; don't edit that file by hand.
- **Token rules** follow FMCuttingBoard's `.fmcalc` lexer, the one its JetBrains and VS Code plugins use. `src/filemaker-lexer.js` is a port of it, pinned by FMCuttingBoard's golden lexer cases (`test/fixtures/golden-lexer-cases.json`). The tests check that the fallback, highlight.js and CodeMirror highlighters classify every character the way the lexer does.

In short, names are case-insensitive. Any name followed by `(` is a function call, including custom and plug-in functions. A name inside `Get ( … )` is a `Get` parameter. Strings use double quotes only and may span lines. The highlighters also recognize `Table::Field`, `${quoted names}`, `¶`, `$var`/`$$var`/`~var`, and `and`/`or`/`xor`/`not` as word operators. `If`, `Case` and `Let` are ordinary functions.

To pull newer data from the sister repos, then review the diff and run the tests:

```sh
node tools/sync-upstream.mjs --catalogue ../fmscriptinventory/export/fm-calc-catalogue.json \
                             --fmcuttingboard ../FmCuttingBoard
npm test
```

### CodeMirror usage

```js
import { filemakerCalc } from 'fmscriptui/filemaker-codemirror';
import { EditorState } from '@codemirror/state';

const state = EditorState.create({
    doc: 'Get ( CurrentDate ) + 1',
    extensions: [filemakerCalc()],
});
```

To make `filemaker` selectable from a `@codemirror/language-data`-style language picker (e.g.
`@milkdown/components`' `CodeMirrorBlock`), register it as a `LanguageDescription`:

```js
import { LanguageDescription } from '@codemirror/language';

const filemakerLanguage = LanguageDescription.of({
    name: 'FileMaker',
    alias: ['filemaker', 'fmfn'],
    load: () => import('fmscriptui/filemaker-codemirror').then((m) => m.filemakerCalc()),
});
```

# fmscriptui

Renders ` ```filemaker-script ` fenced code blocks into accordion-style HTML, similar to how [mermaid](https://github.com/mermaid-js/mermaid) turns ` ```mermaid ` blocks into diagrams. Ships with a matching [highlight.js](https://github.com/highlightjs/highlight.js) language definition for embedded FileMaker calculation syntax, and a plain CSS stylesheet.

No build step, no required dependencies. `highlight.js` is an optional peer — if `window.hljs` is present, embedded calculation blocks get highlighted through it; otherwise a small built-in, dependency-free tokenizer (`filemaker-highlight.js`) highlights them instead, using the same grammar data and producing the same `.hljs-*` classes, so `filemaker-script.css` styles either path identically.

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
| `fmscriptui/filemaker-codemirror` | `filemakerCalc()` — a CodeMirror 6 `LanguageSupport` (built on `StreamLanguage`) for editing/highlighting a `filemaker` fence inline, the same as any other CodeMirror-backed language. Requires `@codemirror/language` as a peer. |
| `fmscriptui/filemaker-grammar` | raw keyword/function/pattern data shared by the highlighters above |
| `fmscriptui/filemaker-script.css` | plain CSS for `.fm-*` classes and `language-filemaker` syntax colors |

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

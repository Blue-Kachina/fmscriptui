# fmscriptui

Renders ` ```filemaker-script ` fenced code blocks into accordion-style HTML, similar to how [mermaid](https://github.com/mermaid-js/mermaid) turns ` ```mermaid ` blocks into diagrams. Ships with a matching [highlight.js](https://github.com/highlightjs/highlight.js) language definition for embedded FileMaker calculation syntax, and a plain CSS stylesheet.

No build step, no required dependencies. `highlight.js` is an optional peer — if `window.hljs` is present, embedded calculation blocks get syntax highlighted; otherwise they render as plain text.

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

Each line is either a **step header** or, indented beneath a step, an **option line**.

### Step header

```
N. Step Name [ optional summary ] *(disabled)*
```

- `N.` — an optional leading step number followed by `. `. Omit it entirely for an unnumbered step.
- `Step Name` — required, must start with a non-whitespace character.
- `[ optional summary ]` — optional bracketed one-line summary, shown next to the step name.
- `*(disabled)*` — optional trailing marker; renders the step with a disabled/struck style.
- A step name starting with `#` is treated as a comment step and renders differently (no step number, summary text folded directly after the `#`).

Certain step names (e.g. `If`, `Else If`, `Loop`, `Exit Script`, `Perform Script`, `Set Error Capture`, and other control-flow steps — see `HIGHLIGHTED_STEPS` in `src/render.js`) are highlighted with a distinct color when not disabled.

### Option lines

Indented directly beneath a step header:

```
   → Key: Value
```

- Single-line value: `→ Key: Value` renders as a plain key/value row.
- Multi-line value (e.g. a calculation): leave the value empty after the colon and indent continuation lines beneath it — they're joined and rendered as a `language-filemaker` code block with a copy button:

```
1. Set Variable [ $result ]
    → Calculation:
        Get ( CurrentDate ) +
        1
```

A step with no option lines renders as a simple (non-collapsible) row. A step with one or more options renders as a `<details>` accordion.

## Exports

| Export | Description |
|---|---|
| `fmscriptui` | `renderFileMakerScripts(root = document)` |
| `fmscriptui/hljs-language` | default export: `(hljs) => languageDefinition`, for `hljs.registerLanguage('filemaker', ...)` |
| `fmscriptui/filemaker-script.css` | plain CSS for `.fm-*` classes and `language-filemaker` syntax colors |

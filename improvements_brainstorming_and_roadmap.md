# Script Format: Improvements Brainstorming & Roadmap

Working document. Nothing here is decided until it's moved into the **Decisions** section at the bottom.
Current spec: [FENCE_FORMAT.md](FENCE_FORMAT.md). Current parser: `src/render.js` (`parseScript`).

## 1. Goals / pain points (from initial discussion)

1. Typing `   → ` (3 spaces + arrow) is awkward on a standard keyboard.
2. The syntax isn't familiar to typical markdown writers.
3. Content should read well in **standard markdown viewers** that know nothing about `filemaker-script` (GitHub, VS Code preview, Obsidian, etc.).
4. Open to dropping the `filemaker-script` fence.
5. Leaning toward a **markdown table**.
6. Want a **unique, detectable identifier** so consumers can find and act on these tables, as they do with the fence's language tag today.
7. Possibly store extra per-step details as **JSON in the last column**.

Implicit goals worth stating explicitly:

- **LLM-friendly**: models must produce it reliably, ideally with less prompt than the current spec needs.
- **Round-trippable** with FileMaker's `fmxmlsnippet` (step IDs, option values), if that's a future direction.
- **Backward compatible**: existing `filemaker-script` fences keep rendering.
- **Copy/paste safe**: a user who edits the raw markdown by hand shouldn't break it easily.

## 2. What the current format actually does well (don't lose this)

- Multi-line calculations are natural (indented continuation lines → highlighted code block).
- Nesting/indent is derived by the renderer (If/Loop pairing), not authored.
- In a viewer that doesn't know the fence, it degrades to a monospace code block, which is *readable* (just not pretty and not interactive).
- Detection is trivial: `<code class="language-filemaker-script">`, and any markdown renderer emits that class for free.

The weaknesses are authoring ergonomics (the arrow, exact whitespace) and the fact that "readable as raw code" is the *best* fallback, never a *good* one.

## 3. Constraints that shape any table-based design

GFM table facts that matter (these are the real design drivers):

| Constraint | Consequence |
|---|---|
| A row must be a single physical line | Multi-line calcs need `<br>` or a `<pre>` HTML block in the cell; raw-markdown readability suffers |
| `\|` inside a cell must be escaped as `\|` (even inside backticks in GFM) | Any calc or JSON containing a pipe needs escaping; parser must un-escape |
| Leading whitespace in a cell is trimmed | Indentation for nesting needs `&nbsp;`/`&emsp;`, a tree glyph (`└`), or a depth column, or renderer-derived depth (already done today) |
| Cells render inline markdown | `*`, `_`, `<`, `[` in calcs/values can be mangled unless wrapped in backticks |
| Column widths are cosmetic only | Fine; but long JSON makes raw source ugly and wide |
| Not all viewers sanitize identically | HTML comments are often stripped in rendered output; `<br>` is mostly kept; `<details>` mostly kept on GitHub |
| Renderers differ on tables nested in lists/blockquotes | Keep tables top-level |

Important: **`render.js` operates on already-rendered HTML**, so a table-based detector has to find the marker in the *DOM* (e.g. a specific `<th>` text), not in the markdown source. HTML comments won't survive that. This favors a marker that is *visible text in the table itself*.

## 4. Candidate formats

### A. Keep the fence, fix the typing problem (low-effort baseline)

Accept more input variants in `parseScript`, canonicalize internally:

- Arrow alternatives: `→`, `->`, `=>`, `>`, `-`, `*` (so it feels like a markdown list).
- Any indentation depth (tabs or ≥1 space), not exactly 3.
- Optionally allow a real markdown list:

````
```filemaker-script
1. Set Variable [ $result ]
   - Name: $result
   - Value:
       Get ( CurrentDate )
```
````

Pros: tiny change, fully backward compatible, no detection changes. Fixes goal #1 and part of #2.
Cons: does nothing for #3 (still a code block in plain viewers) or #6.

### B. Markdown table, one row per step, visible "Details" column

```markdown
| # | Step | Details | fm:script |
|--:|------|---------|-----------|
| 1 | Allow User Abort | Off | |
| 2 | Set Variable | `$param` = `Get ( ScriptParameter )` | |
| 3 | If | `$param ≠ ""` | |
| 4 | &emsp;Perform Script | "Cleanup" | `{"off":true}` |
| 5 | End If | | |
```

- Looks like a real table everywhere.
- Marker = the last header cell text (`fm:script`, see §5).
- Multi-line calc: `<br>` between lines inside a `<code>`/backtick span, or a separate "calc blocks" area below the table (see D).
- Weakness: complex steps (Perform Script with parameters, Set Field with target/repetition, Show Custom Dialog with 3 buttons + 3 inputs) don't fit one "Details" cell without becoming noise.

### C. Markdown table, one row per **option** (long/tidy form)

```markdown
| Step | Option | Value | fm:script |
|------|--------|-------|-----------|
| 1. Set Variable | Name | `$result` | |
|  | Value | `Get ( CurrentDate )` | |
| 2. If | Condition | `$result > 0` | |
```

- Maps 1:1 to today's step/option model, so the renderer logic carries over almost unchanged (blank "Step" cell = continuation of previous step).
- Handles many-option steps well; readable in plain viewers (essentially the accordion's table, flattened).
- Verbose for simple steps (`End If` is a whole row; `Allow User Abort` is a row).
- Mixed: step header rows only when there are no options.

### D. Hybrid: step table + calc blocks via footnote/anchors

Table stays compact; heavy calculations live in ordinary fenced ```` ```filemaker ```` blocks directly below, referenced by id:

```markdown
| # | Step | Details | fm:script |
|--:|------|---------|-----------|
| 1 | Set Variable | `$total` = see **calc-1** | |

**calc-1**
```filemaker
Sum ( Invoice::Amount ) *
( 1 + $taxRate )
```
```

- Best raw-markdown rendering of calculations (real code blocks with highlighting in *every* viewer).
- Cost: two-part structure; harder for LLMs and humans to keep in sync; parser must stitch table and following blocks.

### E. Heading + nested list (no table)

```markdown
1. **Set Variable**
   - Name: `$result`
   - Value: `Get ( CurrentDate )`
```

- Pure idiomatic markdown; renders well everywhere; list nesting gives free indentation for If/Loop.
- Detection is the hard part (needs a marker; there's no natural one), and multi-line calcs again need a nested fenced block (which *does* work inside list items).
- Worth keeping as an "input dialect" even if the table is primary.

### F. Hybrid fence + table

Keep a fence for detection (`filemaker-script`) but let the *content* be a markdown table. In plain viewers it shows as a monospace code block of table syntax: readable-ish, but defeats goal #3. Probably the worst of both worlds; listed for completeness.

### Quick comparison

| | Typing ease | Familiar to md writers | Plain-viewer look | Multi-line calc | Detectable | Effort |
|---|---|---|---|---|---|---|
| Current fence | ✗ | ✗ | OK (code) | ✓✓ | ✓✓ | n/a |
| A. fence + loosened syntax | ✓ | ~ | OK (code) | ✓✓ | ✓✓ | very low |
| B. table, 1 row/step | ✓ | ✓ | ✓✓ | ✗ (`<br>`) | ✓ (header) | medium |
| C. table, 1 row/option | ✓ | ✓ | ✓✓ | ~ (`<br>`) | ✓ (header) | medium |
| D. table + calc blocks | ✓ | ✓ | ✓✓✓ | ✓✓ | ✓ (header) | high |
| E. nested list | ✓✓ | ✓✓ | ✓✓✓ | ✓ (nested fence) | ✗ (needs marker) | medium |

## 5. The unique identifier

Needs to survive: markdown → HTML rendering, sanitizers, and be cheap for humans/LLMs to type. Options:

1. **Magic header cell text** (recommended starting point). E.g. the last column header is exactly `fm:script` (or `FileMaker Script`, or an emoji + text). Detection in the DOM: `table > thead th:last-child` matches. Pros: visible, survives every sanitizer, self-documenting, works in the post-render pipeline `render.js` already uses. Cons: slightly ugly header in plain viewers (mitigated: it can double as the JSON column's label).
2. **Specific full header row** (`| # | Step | Details | Meta |`). Pros: no odd token. Cons: accidental collisions with other tables; header text must stay stable forever.
3. **Caption/preceding line** (`**FileMaker Script:** Name`). Pros: human-friendly, doubles as the script's title. Cons: detection is positional/fragile in the DOM.
4. **HTML comment** (`<!-- fm-script -->`) before the table. Pros: invisible. Cons: stripped by many renderers/sanitizers before `render.js` sees it; only usable by pre-render (remark/markdown-it) plugins.
5. **Link-reference or attribute list** (`{.fm-script}` after the table, kramdown/pandoc style). Pros: standard-ish. Cons: GitHub/CommonMark don't support it; shows as literal text.
6. **Marker inside a cell** (e.g. header cell `Step` contains a zero-width or `⟦fm⟧` token). Pros: invisible-ish. Cons: invisible chars get mangled by editors/LLMs.

Suggestion: support #1 as canonical (post-render DOM detection) and #4 as an optional additional signal for source-level tooling (remark plugin, LLM skill output checks). Both can coexist.

Also consider a **format version** in the marker (`fm:script v2`) so the parser can evolve without guessing.

## 6. JSON in the last column

What JSON is *good* for here:

- Flags that don't deserve a visible column: `disabled`, FileMaker step ID (`"id": 89`), original step name vs. display name, unknown/uncommon options.
- A lossless path back to `fmxmlsnippet`.
- Forward-compatible extension point (unknown keys are ignored).

What it's bad for:

- **Readability in plain viewers**: raw JSON in every row is noise.
- **Escaping**: `|` must be `\|`; calcs contain quotes/backslashes/newlines (`\n` makes calcs unreadable). Don't put calculations in JSON.
- **Drift**: if a value appears both in the visible column and in JSON, they will diverge when someone edits one.

Rules that would keep it healthy:

1. **Single source of truth per datum.** Visible column = human content (including calcs). JSON = *only* metadata that isn't otherwise visible.
2. Empty cell when there's nothing to say (most rows). Keeps tables clean.
3. Compact keys, e.g. `{"off":1}`, `{"id":89}`, `{"opt":{"Repetition":"2"}}`.
4. Alternatives to a raw JSON cell worth weighing:
   - A short **flag syntax** (`off`, `id=89`) instead of JSON; far more typeable and readable, JSON only for rare complex data.
   - JSON in a **`<details>`/`<code>` HTML element** or `title=` attribute so plain viewers collapse it.
   - A **single JSON blob after the table** (one place, keyed by row number) rather than per row.

## 7. Cross-cutting design questions

- **Indentation/nesting**: derive from If/Loop pairing (as today) vs. author with `&emsp;`. Deriving is easier to type and can't desync; authoring shows nesting in plain viewers. Possible: derive in renderer, and let generators emit `&emsp;` for the plain-viewer benefit (parser strips it).
- **Disabled steps**: `~~strikethrough~~` in the Step cell is markdown-native, renders everywhere, and is more familiar than `*(disabled)*`. Parser can treat `~~…~~` as disabled.
- **Comments**: row where Step is `#` and Details holds the text, or a full-width bold row. Tables can't span columns, so `# | # (comment) | MAIN LOGIC |`.
- **Step numbering**: a `#` column is optional; the renderer can auto-number. Auto-numbering removes a class of LLM mistakes.
- **Multi-line calcs in a table**: choose between `<br>` inside backticks/`<code>` (everything in one place, ugly raw), or Option D's out-of-line blocks (pretty, split). Possibly allow both.
- **Multiple scripts per document**: each table is one script; optional preceding heading becomes the script title.
- **Both parsers in one lib**: keep `parseScript` (fence) and add `parseTable`; both emit the same internal `steps[]` model so `renderStep`, collapse toggles, copy buttons and CSS don't change.
- **Server/pre-render path**: a remark/markdown-it plugin could convert marked tables into the same HTML directly (consumers like Laravel `Str::markdown()` users would benefit).

## 8. Recommended direction (to react to)

1. **Phase 0 (quick win, no commitment):** loosen the fence parser (Option A): accept `->`, `-`, `*`, any indentation. Update FENCE_FORMAT.md. Solves the typing pain immediately.
2. **Phase 1:** design **Option C** (table, one row per option, with step header rows) or **Option B** as the primary new format with marker `fm:script` in the last header cell, feeding the *same* `steps[]` model. Pick B vs. C based on a trial with real scripts (§10).
3. **Phase 2:** metadata column: flags first, JSON only for the long tail; round-trip with fmxmlsnippet.
4. **Phase 3:** deprecation story for the fence (keep supporting indefinitely; just stop recommending it).

## 9. Open questions

1. Who are the main producers: humans typing, LLMs, or generators (e.g. XML → markdown)? Table ergonomics differ a lot between them.
2. How important is multi-line calc fidelity *in the raw markdown view* vs. in the rendered accordion?
3. Is round-tripping to `fmxmlsnippet` a real goal? It determines whether JSON metadata is essential or optional.
4. Are there consumers that only see rendered HTML (so only DOM markers work), or ones that see markdown source (so comments work)?
5. Should the table render *as* the accordion (replace the table) or enhance it in place (progressive enhancement)? Replacing is simplest; enhancing keeps copy/select behavior.
6. Marker spelling: `fm:script`, `FileMaker Script`, something else?
7. Which markdown renderers must be supported in plain mode (GitHub, VS Code, Obsidian, Str::markdown/commonmark)? Test each for `<br>`, `&emsp;`, `~~`, and `\|` behavior.

## 10. Next steps / experiments

- [ ] Hand-convert 3–4 real scripts (simple, nested If/Loop, one with a long calc, one with many-option steps like Show Custom Dialog) into B, C and D; paste into GitHub and VS Code preview; compare.
- [ ] Measure LLM reliability: give a model the minimal spec for each candidate and count malformed outputs.
- [ ] Prototype `parseTable(tableElement)` producing the existing `steps[]` shape; confirm renderer works unchanged.
- [ ] Decide marker spelling and whether to version it.
- [ ] Decide metadata encoding (flags vs. JSON vs. blob).
- [ ] Update FENCE_FORMAT.md (or add TABLE_FORMAT.md) once decided.

## Decisions

_(none yet)_

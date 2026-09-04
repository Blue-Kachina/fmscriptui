# Fence Format Specification

Canonical authoring reference for the two fenced code block languages `fmscriptui` renders. This is the source of truth for anyone generating this content — human authors, documentation generators, or LLM system prompts/skills. If you're writing a prompt or tool that produces FileMaker content for `fmscriptui` to render, generate output that matches this spec exactly; the parser in `src/render.js` is intentionally strict about line-start whitespace (see "Parsing rules" below).

There are two independent fence languages:

| Fence | Content | Rendered as |
|---|---|---|
| `` ```filemaker `` | A single calculation/expression | Plain syntax-highlighted code block (via `src/hljs-language.js`) — no special structure, no parsing |
| `` ```filemaker-script `` | One or more script steps | Collapsible accordion, one panel per step (via `src/render.js`) |

## `filemaker` fence (calculations)

Just a calculation expression, verbatim. No structure requirements — it's highlighted with the FileMaker hljs language definition and nothing else.

````
```filemaker
Get ( CurrentDate ) + 1
```
````

You will rarely author this fence directly — see "Embedding a calculation in a script step" below for the common case of a calculation that's a step's option value.

## `filemaker-script` fence (scripts)

Each line inside the fence is either a **step header** (column 0, no leading whitespace) or, indented beneath a step header, an **option line** or an **option's continuation line**. Whitespace at the start of a line is what the parser uses to tell these apart — get it right and everything else follows.

### Step header

```
N. Step Name [ optional summary ] *(disabled)*
```

- `N. ` — optional. A step number followed by `. `. Omit the whole prefix (no number, no period) for an unnumbered step.
- `Step Name` — required. Must start with a non-whitespace character (this is what makes it a header instead of an option/continuation line). Use the exact GUI step name (e.g. `Set Variable`, `If`, `Perform Script`).
- `[ optional summary ]` — optional. A single bracketed clause shown next to the step name (e.g. `[ $result ; Get ( CurrentDate ) ]`). At most one per header.
- `*(disabled)*` — optional. Trailing literal marker that renders the step disabled/struck-through. Must be exactly `*(disabled)*`.
- The whole line must match: no other trailing content is permitted after these three pieces.

**Comment steps**: a step name starting with `#` (i.e. `# (comment)`) is a comment. It renders without a step number, and its summary text is folded directly after the `#` instead of shown as a separate bracketed clause.

**Highlighted steps**: certain control-flow step names (`If`, `Else If`, `Else`, `End If`, `Loop`, `Exit Loop If`, `End Loop`, `Exit Script`, `Halt Script`, `Perform Script`, `Perform Script on Server`, `Perform Script on Server with Callback`, `Set Error Capture`, `Allow User Abort`, transaction steps, `Pause/Resume Script` — see `HIGHLIGHTED_STEPS` in `src/render.js` for the exact list) get a distinct highlight color when not disabled. This is cosmetic only; any step name works, this list just changes color.

### Option lines

Indented beneath a step header, exactly 3 spaces then an arrow:
 
```
   → Key: Value
```

- `Key` — the option's label, shown as-is (e.g. `Name`, `Value`, `Condition`, `Repetition`).
- `Value` — one of:
  - **Single-line** — a plain value on the same line: `→ Name: $result`. Renders as a plain text row.
  - **Multi-line (calculation)** — leave the value empty after the colon, then indent continuation lines beneath it (6 spaces is the house convention; the parser itself only requires *some* leading whitespace, see "Parsing rules"). All continuation lines are joined with newlines and rendered as a `` ```filemaker `` code block — syntax-highlighted, with a copy button. Use this for any calculation, not just ones under a "Calculation:" key.

A step with **zero** option lines renders as a simple, non-collapsible row. A step with **one or more** option lines renders as a `<details>` accordion.

### Embedding a calculation in a script step

Don't use a separate `` ```filemaker `` fence inside a `` ```filemaker-script `` fence — there's no nested-fence syntax. Instead, use the multi-line option form:

```
3. Set Variable [ $result ]
   → Name: $result
   → Value:
      Get ( CurrentDate ) +
      1
```

### Full example

````
```filemaker-script
1. Allow User Abort [ Off ]
   → Allow user to abort: Off

2. Set Error Capture [ On ]
   → Capture errors: On

3. Set Variable [ $param ; Value: Get(ScriptParameter) ]
   → Name: $param
   → Value:
      Get ( ScriptParameter )

4. If [ $param ≠ "" ]
   → Condition:
      $param ≠ ""

5. # (comment) [ MAIN LOGIC ]

6. Perform Script [ "Cleanup" ] *(disabled)*

Exit Script [ Result: 1 ]
   → Result: 1
```
````

Step 6 shows a disabled step; the final `Exit Script` shows an unnumbered step (no leading `N. `).

## Parsing rules (for spec authors / tooling authors)

The exact behavior implemented in `src/render.js`, in case you're building a second parser or need to know what's strict vs. conventional:

- **A blank line only closes an in-progress multi-line option value** — it is *not* required between steps. A new unindented header line always starts a new step regardless of whether a blank line precedes it. The blank line between steps shown in the examples above is a **readability convention, not a parser requirement**.
- **Any line that starts with a non-whitespace character is treated as a step header**, provided it matches the header pattern. There is no keyword or marker required beyond "starts at column 0."
- **Any line that starts with whitespace is never a header** — it's either an option line (if it matches `   → Key: Value`) or, failing that, a continuation line appended to the current multi-line option (if one is open).
- A multi-line option's continuation lines are joined with `\n` and rendered as a `` ```filemaker ``-equivalent block regardless of content — there's no detection of "is this actually a calculation." Only use the multi-line form for calculation-like content.
- Lines before the first step header are ignored.

## For LLM system prompts / skills

If you're writing a prompt that instructs a model to produce this fence format (the `filemaker-assist` skill's `SKILL.md` is a working example of this), the minimum instruction set is:

1. Use `` ```filemaker `` for standalone calculations, `` ```filemaker-script `` for scripts — never `xml`, `sql`, or a bare fence.
2. Step header: `N. Step Name [ optional summary ]`, number optional, `*(disabled)*` suffix optional.
3. Option line: exactly `   → Key: Value` (3 spaces, arrow, space).
4. Multi-line/calculation values: empty after the colon, continuation lines indented further, joined automatically.
5. One blank line between steps, for human readability (not required by the parser, but keeps model output consistent and easy to review).

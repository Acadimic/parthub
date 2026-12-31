# Authored content: the editor, the reading view, and everything that feeds them

This is the reference for how authored content — study material, questions, options, solutions —
is written, stored, rendered, imported and exported. It covers `@repo/ui/editor`,
`@repo/ui/content`, and the shared utilities in `@repo/shared/utils` they depend on. The design
rationale lives in `.claude/plans/CONTENT_EDITOR_AND_EQUATIONS.md`; this file records what is
built and how to use it. Updated 2026-10-03 (pronunciation).

## 1. The model in one paragraph

Content is a **ProseMirror document** stored as JSON, wrapped in an `IRichText` envelope with a
plain-text projection beside it. Equations are **atomic nodes carrying LaTeX**, never text. The
teaching app edits the document with Tiptap; every app renders it with React, never `innerHTML`,
except for KaTeX's own output. Markdown is the **interchange format**: models write it, imports
parse it, exports produce it, and nothing edits it in place. The document is canonical.

```ts
interface IRichText {
  format: 'doc/v1'; // RichTextFormat.DOC_V1
  doc: IRichTextDoc; // { type: 'doc', content: IRichTextNode[] }
  text: string; // plain-text projection: search, sort, previews, CSV
}
```

`text` is denormalised on every write by `docToPlainText`; equations appear as their LaTeX. Never
hand-write it and never walk `doc` for a preview — read `text`. `createEmptyRichText()` gives a
fresh empty value (one empty paragraph, because ProseMirror needs a block to put the caret in).

## 2. The two subpaths

| Subpath            | Depends on                | Exports                                                                                                                                                              | Who imports it                                            |
| ------------------ | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `@repo/ui/content` | KaTeX (+ mhchem)          | `RichTextView`, `MathRender`, `renderLatex`                                                                                                                          | every app — what a student reads                          |
| `@repo/ui/editor`  | Tiptap 3, MathLive, KaTeX | `RichTextEditor`, `toRichText`, `collectEquations`, `docToMarkdown`, the math and table extensions, `EquationEditor`, `ChemistryEditor`, the symbol and formula data | teaching (and support later) — what a teacher writes with |

`editor` imports from `content`, never the reverse. The editor is heavy, so screens that can be
read without it load it through `next/dynamic`.

```
content/
  MathRender.tsx        one LaTeX string → KaTeX; memoised (500 entries), trust off, mhchem on
  RichTextView.tsx      stored document → React; safe links; unknown nodes fall through as text
editor/
  RichTextEditor.tsx    the Tiptap instance: frame, toolbar, placeholder, projection
  document.ts           toRichText (wrap a doc as a stored value), collectEquations
  markdown/doc-to-markdown.ts   document → Markdown (export). Import lives in @repo/shared.
  toolbar/              EditorToolbar, TableInsertMenu, TableToolbar, ToolbarButton
  extensions/           math-names, math-nodes, MathNodeView, table
  equation/             EquationEditor, SymbolPalette, FormulaGallery, ChemistryEditor, data
```

Shared, in `packages/shared/src/utils/`:

| File                     | What                                                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `rich-text.util.ts`      | `createEmptyRichText`, `docToPlainText`, `isRichTextEmpty`, `richTextFromMarkdown`, `repairRichText`                                     |
| `rich-text-math.util.ts` | `splitInlineMath` — prose and equations in a line; internal to the importer                                                              |
| `latex-repair.util.ts`   | `repairJsonEscapes`, `repairLatexControlEscapes`, `repairLeadingLostEscape`, `escapeLatexPercent`, `escapeLatexDollar`, `normaliseLatex` |

## 3. What a document can contain

The schema is Tiptap's StarterKit trimmed and extended. Every node below is edited, rendered,
exported to Markdown and imported from Markdown — all four, or it would be lost on one path.

### Blocks

| Node                                                          | Notes                                                                                                                                |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `paragraph`                                                   |                                                                                                                                      |
| `heading`                                                     | levels **1–3 only**; deeper headings are not admitted                                                                                |
| `bulletList`, `orderedList`, `listItem`                       | list items hold paragraphs                                                                                                           |
| `blockquote`                                                  |                                                                                                                                      |
| `codeBlock`                                                   | fenced, with its language (`python, `text for output); contents are literal; the reader colours it                                   |
| `horizontalRule`                                              |                                                                                                                                      |
| `hardBreak`                                                   | Shift+Enter                                                                                                                          |
| `table`, `tableRow`, `tableHeader`, `tableCell`               | `bordered` flag on the table; cells hold **inline content only** (no blocks in cells); optional header row                           |
| `blockMath`                                                   | a display equation; `attrs.latex`, optional 3D graph `graph`/`graphView` (§3c)                                                       |
| `image`                                                       | a picture block; `attrs.src`, `alt`, `caption`, `width` (`small`, `medium`, `full`). See §3a                                         |
| `listening`                                                   | a listening passage or dialogue; `attrs.lang`, `mode` (`passage`, `dialogue`), `audio`; paragraphs only. §3b                         |
| `scene3d`                                                     | an interactive 3D scene; `attrs.spec` is its JSON (`IScene`), `attrs.template` the editor form it came from; printed as a still. §3d |
| `reveal` (`revealPrompt`, `revealAnswer`)                     | Show answer: a question and an answer folded away until the learner opens it. §3f                                                    |
| `check` (`checkPrompt`, `checkOption`, `checkWhy`)            | Quick check: 2–6 options, `checkOption.attrs.correct`; any right option counts; the why opens on a right answer. §3f                 |
| `soundboard`                                                  | Sound board: wraps one table; each cell with a pronounced run is a tile that speaks when tapped. §3f                                 |
| `flashcards` (`flashcard`, `flashcardFront`, `flashcardBack`) | Flashcards: front (usually pronounced) and back, turned with a tap. §3f                                                              |
| `sayIt`                                                       | Say it: paragraphs, each with Listen, Record and My voice (recorded on the device only). §3f                                         |
| `problem`                                                     | a question answered by doing: `attrs.spec` is its JSON (`IProblem`); typed answer, number line, chart with sliders. §3g              |

### Inline

| Node / mark                                     | Notes                                                                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `text`                                          | with marks                                                                                                               |
| `inlineMath`                                    | an inline equation; `attrs.latex`, optional 3D graph `graph`/`graphView` (§3c); atomic, selectable, draggable            |
| `bold`, `italic`, `underline`, `strike`, `code` | marks                                                                                                                    |
| `link`                                          | mark with `attrs.href`; only `http(s):`, `mailto:` and `tel:` are rendered as links, anything else renders as plain text |
| `pronunciation`                                 | mark with `attrs.lang` (BCP-47), `ipa`, `translit`, `audio`; a pronounceable word, phrase or sentence. §3b               |

### 3a. Images

An image is an atomic block node. `src` holds one of three things:

- the **address of an object in our bucket** (`https://<bucket>.s3.<region>.amazonaws.com/<prefix>orgs/<org>/content/<id>`),
  stored without a signature and signed by the reader on display, so the document never expires;
- any other **`https:` address**, shown as it is;
- **`figure:<ref>`**, a placeholder that exists only inside an AI reply until the importer uploads
  the figure and swaps in its address.

The file is never inlined into the document. Uploads go through the host app: `RichTextMediaContext`
(`@repo/ui/contexts`) carries `resolveMediaUrl(src)` and, in the teaching app only,
`uploadImage(file)`. Each app provides it at its root from its own attachment helpers
(`src/hooks/rich-text-media.hook.ts`), because this package must not reach an app's HTTP layer.
Without a provider only plain external `https:` images can be shown, and the editor offers no image
button.

On display, `RichTextImage` shows a shimmer of fixed height until the file has downloaded, then
grows its frame to the picture's height while the picture fades in, so the text below glides
rather than jumps. A new block that shows a picture (as `PictureLabels` does) uses the same
`useImageReveal` hook; the rules are under "Loading images" in `packages/ui/README.md`.

An image is uploaded **the moment it is inserted**, into the organization's `content/` folder, unlike
attachments, which upload when their form saves. That is what lets the document hold a real
address straight away. A picture deleted before the record is saved stays in the bucket with
nothing pointing at it; it is small and not worth a second upload path.

### 3b. Pronunciation

A `pronunciation` mark makes a run pronounceable; a `listening` block wraps paragraphs as a passage
or a dialogue (each paragraph a line, opening with the speaker in bold, which is read but not
spoken). Languages come from `SPEECH_LANGUAGES` in `@repo/shared/utils`. The reader shows a dotted
underline and a speaker; the text opens a card with the transliteration, `/ipa/`, Listen and Slow.

Playback goes through one shared player in `content/speech/` — one sound at a time: a stored
`audio` file first (signed through `resolveMediaUrl`), then the device's voice, otherwise the
control is disabled and says the device has no voice for that language. `audio` is empty by
default; see `.claude/plans/PRONUNCIATION.md` for when audio is generated.

In the editor: the speaker button marks the selection, or the word at the caret
(`Ctrl/⌘ + Alt + P`); its caret wraps the selected paragraphs in a passage or dialogue. With the
caret in a marked run, a second toolbar row edits its language, IPA and transliteration and
previews it. `RichTextEditor`'s `defaultLanguage` sets the language new marks start in — the teaching app
passes the course standard's `locale` (`useSpeechLocale`); without one, the language last picked.

A listening block with `transcript: hidden` is a listening task: the reader shows Play and Slow and
a "Show text" button instead of the lines, so a quiz can ask about what the learner hears. The
editor toggles it on the block (Text shown / Text hidden).

Markdown is Pandoc's: `[Hola]{lang=es-ES ipa="ˈola"}` and `::: listening lang=es-ES mode=dialogue`
… `:::`. `audio` is not written to Markdown.

### 3c. 3D graphs

Either equation node may carry `graph`, a plain expression that is plotted (`a*(x^2 - y^2)`,
`(cos(t), sin(t), t/4)` for a curve, or `(cos(u)*sin(v), sin(u)*sin(v), cos(v))` for a parametric
surface such as a sphere, drawn true to scale), and `graphView`, the ranges and sliders that differ
from the defaults (`x=-2..2 t=0..4pi a=1[0.1..5]`). Both are null on an ordinary equation. The language, its
compiler (closures over a fixed list of functions, never `eval`), the view format and sampling live
in `@repo/shared/utils` (`utils/graph/expression.util.ts`, `sample.util.ts`).

- **Reading view**: the graph plays inline (`GraphBlock` in `content/GraphButton.tsx`): under a
  display equation, or under the paragraph that holds an inline one, since a canvas cannot sit in
  a line. It shows the equation, the graph and a full-screen button; the popup (`GraphModal`) has
  the sliders, colours and downloads. Like a scene, it is drawn only near the screen, falls back
  to the cube button (`GraphButton`) under 320px, stops click and key events so it never selects
  an answer option, and is left out of print. The viewer (`src/graph/` on the shared engine in
  `src/three/`, three.js) is a lazy chunk.
- **Editor**: the cube in the equation panel's header opens `equation/GraphPanel.tsx`, pre-filled by
  `graphExpressionFromLatex`. Only an expression that compiles and draws is written to the node.
- **Markdown**: `$z = x^2${graph="x^2" x=-2..2}` and `$$ … $${graph="…"}`, read before the marks
  pass so an expression's `*` is never taken for italic.

The map of graphs, scenes and figures: `src/three/README.md`. The decisions behind graphs:
`.claude/plans/GRAPH_3D.md`.

### 3d. 3D scenes

A `scene3d` block holds one scene: `spec` is its JSON (`IScene`, checked by `parseScene` in
`@repo/shared/utils`), `template` the editor template and form values it came from (`''` for a
scene written by hand or imported). Both are strings, as node attributes must be.

- **Reading view**: `content/SceneCard.tsx` — the scene plays inline (title, scene, step bar) once it
  scrolls near and is let go when it scrolls far off, so only nearby scenes hold a WebGL context;
  the wheel scrolls the page and a vertical swipe scrolls it on a phone. The toolbar, read-out,
  sliders and downloads are only in the full-screen popup. Where the content is narrower than 320px
  (a two-up answer option) it falls back to a card with "Open in 3D". In print the card holds a
  still of the first step (`scene/ScenePrintStill.tsx`).
- **Editor**: "3D scene" in the toolbar opens `scene/SceneDialog.tsx` — the template gallery, a form
  beside a live preview, the JSON behind "Advanced"; Edit on a scene's card reopens it. Only a scene
  the parser accepts is saved. Every editor offers it, answer options included.
- **Markdown**: a ` ```scene3d ` fence holding the JSON. On import a fence the parser refuses
  stays a code block, so nothing broken reaches a learner; `checkMarkdownScenes` names why.

The decisions behind scenes: `.claude/plans/3D_SCENES.md`.

### 3e. Drawn figures

A figure drawn from numbers — a chart, a triangle, a net, die views — is an ordinary `image` (§3a)
whose file is an SVG: an AI reply carries it in `figures` and places it as `figure:<ref>`, and the
import uploads it. Drawn figures are made with `tools/course-agent/svg.mjs`, still on a white
ground (`transparent()` drops it, for the planned redraw). `RichTextImage` inverts every SVG image in
dark mode (hues turned back), so a white figure shows as a dark card with light ink; photos are left
alone and print stays light. A teacher-side figure gallery is planned:
`.claude/plans/FIGURES_2D.md`.

### 3f. Interactive blocks

Five containers from `.claude/plans/INTERACTIVE_LESSONS.md`, named in `@repo/shared/utils`
`activity.util.ts`. Their text stays ordinary rich text, so pronunciation marks, generated audio,
transliteration and the topic reader work inside them unchanged. Nothing a learner does in them is
scored or stored.

- **Reading view**: `content/activities/` — `RevealBlock`, `CheckBlock`, `SoundBoard`,
  `FlashcardDeck`, `SayItBlock`, all in the shared `ActivityFrame`. A pronounced option or card
  shows its words as plain text with its own speaker beside it, because the option is itself a
  button. Print shows every answer (the right options marked, reveals open, cards listed).
- **Editor**: the hand icon in Insert adds any of these, and Step by step, with placeholder text; each part is a
  labelled frame, and a check option has a right/wrong toggle (`extensions/activities.ts`).
- **Markdown**: fenced like `listening`, with `---` separating a question from its answer:

  ```
  ::: check
  Which word means "he reads"?
  - [ ] [पठामि]{lang=sa}
  - [x] [पठति]{lang=sa}
  ---
  The ending -ति is he or she.
  :::
  ```

  A check may name its skill and a hint on the opening line, and a wrong option may say what
  picking it shows after `::` (2026-12-28, `LEARN_BY_DOING.md` §3a):

  ```
  ::: check skill=fractions.compare hint="Which pieces are bigger?"
  Which is bigger?
  - [x] $\frac{1}{2}$
  - [ ] $\frac{1}{3}$ :: A bigger bottom number means smaller pieces.
  :::
  ```

  `::: reveal` (question, `---`, answer), `::: soundboard` (a pipe table), `::: cards`
  (`- front :: back` lines), `::: say` (paragraphs). A fence that does not hold what its kind needs
  stays text, and `checkActivities` in `@repo/shared/ai` reports it as an error on import.

**Visual blocks (2026-10-16).** Two more containers and two reader changes, for concepts a learner
should see rather than read:

- `steps` (`step`): **Build it, step by step.** Each step is a line shown large (bold marks what
  changed; bold whole syllables, never a lone vowel sign) and a caption. `::: steps`, steps
  separated by `---`.
- `picture` (`pictureLabel`): **Picture with labels.** `attrs.src/alt/mode` (`explore` | `find`);
  each label has `x`, `y` (% of the picture) and holds a word paragraph and an optional meaning.
  `::: picture src=figure:F1 alt="…" mode=find` then `- 24,40 [बालकः]{lang=sa g=m} :: boy`. Its `src`
  is mapped, signed and transferred like an image's.
- `soundmap`: **Where the sound is made.** Wraps a table like `soundboard`; a row's first cell names
  a place (throat, palate, roof, teeth, lips), column headers may say puff, buzz or nose. Tapping
  a letter plays it and lights its place on a head in profile, with the manner drawn and named.
- `sentence` (`sentenceVariant`, `sentenceTile`): **Sentence picture.** Each variant is a sentence
  of role tiles (`attrs.role`: doer, action, object, place, time, with, for, from, whose) plus a
  caption; switching variants lights the tiles that changed. `::: sentence`, `- doer word ::
meaning` per tile, variants separated by `---`.
- **Gender colour**: a pronunciation mark may carry `gender` (`m` | `f` | `n`; Markdown `g=m`). The
  word is coloured with a categorical chart token everywhere it appears (text, tiles, cards,
  options, picture points) and its card names the gender. Set it in the editor's pronunciation row.
- **Dialogue as a comic**: a `listening` dialogue whose every line opens with "**Name:**" renders as
  speech bubbles beside coloured initials, the line being spoken lit up. No schema change.

**Concept (2026-10-17).** `concept` holds any blocks (paragraphs, a pipe table, lists) under
`attrs.title`: a short reading that teaches one idea before the learner practises it. The reader
shows it as a tinted panel with a rule down its left edge and a "Concept" label (`ConceptBlock`), so
reading screens look different from the interactive frames. `::: concept title="The past of -ar
verbs"` … `:::`; it cannot hold another `:::` block. Lessons alternate a few concepts with playable
blocks and end with a `::: concept title="Key points"` that lists the key items of every concept.

### 3g. Problem blocks (2026-12-28)

A `problem` block is one question a reader answers by doing: `spec` is its JSON (`IProblem` in
`@repo/shared/interfaces`), stored as one string because a node attribute must be a primitive. Kinds: `input` (type a number or words;
a microphone where the browser can listen), `numberline` (place a point) and `explore` (a chart
that redraws as a slider moves; see below). `params` give
whole-number ranges, `{a}` in the text is the drawn value and `answer` is arithmetic over them,
so **New numbers** gives a fresh problem; `hint`, `why` and per-answer `mistakes` give feedback.
`parseProblem` checks a spec and `gradeProblem` marks a response — the reader and the server call
the same function. Markdown is a ` ```problem ` fence; the editor shows the reader's card with its
JSON to edit (`extensions/ProblemNodeView.tsx`).

```problem
{ "kind": "input", "prompt": "What is {a} × {b}?", "params": { "a": [2, 9], "b": [2, 9] },
  "answer": "a*b", "skill": "multiply.tables", "mistakes": [{ "answer": "a+b", "why": "You added." }] }
```

**Explore.** `chart` names one of `EXPLORE_CHARTS`; each chart has named settings
(`EXPLORE_SETTINGS` in `utils/problem/explore.util.ts`), and a setting is moved by one of the one or
two `sliders`, pinned in `fixed`, or left at its default. The first slider is the marked one:
`answer` is its right value and `tolerance` the range either side, so it is graded by the same
`gradeProblem` as a typed answer, on the server too. The picture (`ExploreChart.tsx`) and the numbers
under it (`exploreReadouts`) come from the same shared functions. To add a chart: its settings and
readouts in `explore.util.ts`, its name in `ExploreChart`, its drawing in `ExploreChart.tsx`.
A slider named `draws` (`EXPLORE_DRAWS`) is shown as a "draw more" button and "Start again": the
charts `flips`, `means`, `intervals` and `shuffle` (`ExploreDrawCharts.tsx`) build up a random run that depends
only on its `seed`, so the count drawn can be graded like any other setting.
`EXPLORE_DATA` says which charts read `data` and in what form. A chart may also let the learner drag
on the picture (`point`): it reports the new settings through `onMove`, and `ExploreAnswer` snaps
them to the sliders' stops, so the sliders stay the keyboard route to the same answer.

```problem
{ "kind": "explore", "chart": "threshold", "prompt": "Move the cut-off until recall is at least 90%.",
  "sliders": [{ "name": "t", "label": "Cut-off score", "from": 0.2, "to": 0.9, "step": 0.05, "start": 0.7 }],
  "answer": "0.35", "tolerance": 0.15, "skill": "classifier.recall" }
```

**Recorded answers.** A check and a problem are _answerable_: `listAnswerableBlocks` gives each an
id hashed from its question, so an edit elsewhere in the lesson keeps its records. Inside an
`AnswerReporter` (`content/answers.tsx`; the learning app wraps every lesson in one) each try is
reported; the server's `attempt` module grades it again and keeps it, and mastery per skill is
read from first tries (`mastery.util.ts`). Outside one — the editor, print — answering works and
nothing is reported.

**Read aloud.** `speechLinesOf` in `@repo/shared/utils` turns a topic into the lines a voice reads,
equations as words (`latexToSpeech`); it never reads a check's "why" or a reveal's answer.

### Not supported, deliberately

Raw HTML, footnotes, task lists, callouts, toggles, nested tables, headings 4–6, colours
and font sizes. A model or an import that produces any of these gets a paragraph of text instead
(nothing is dropped silently), and the AI prompts tell models not to use them. The plan's
`callout` and `toggle` blocks (§5.10) are not built.

## 4. The editor

`RichTextEditor` takes an `IRichText` (only its `doc` is loaded) and fires `onChange` with a
complete `IRichText`, projection included. Props follow the input-wrapper contract: `label`,
`required`, `error`, `helperText`, `placeholder`, `className`, `editorClassName`.

**Toolbar**: undo/redo · block type (Text, Heading 1–3, Quote, Code block) · Bold, Italic,
Underline, Strikethrough, Inline code · bulleted and numbered lists · table (rows × columns
picker with header-row and borders toggles), image (when the host can upload) and divider ·
Equation (Inline, Display, Chemistry).

**Images**: the toolbar button opens a file picker (PNG, JPEG, WebP, GIF, SVG); pasting or dropping
an image file uploads it too. Selecting an image shows its alt text and caption fields, a
Small / Medium / Full width switch and a remove button. Raster images are compressed to WebP
before upload (`compressImage`). Every image is shown at its natural size, capped by the column
and the chosen width, so a photo never blurs and a small SVG tile (an answer option) stays small;
a generated SVG declares `width` and `height` for this.
Inside a table a second row adds and deletes rows and columns, toggles the header row and the
borders, or deletes the table.

**Keyboard**: the usual `Ctrl/⌘` B, I, U, Z, Shift+Z; `Ctrl/⌘+E` inline equation (with text
selected, converts the selection); `Ctrl/⌘+Shift+E` display equation; Markdown-style input rules
for headings, lists, quotes and code; `$…$` typed inline becomes an equation; `$$` then space
starts a display equation.

**Paste**: `$…$` and `$$…$$` in pasted text become equation nodes; a pasted URL becomes a link
(a typed one does not until the author makes it one).

**Links**: `openOnClick` is off in the editor so a click edits rather than navigates.

**Placeholder**: shown in an empty document; default "Start writing. Ctrl/⌘ + E adds an
equation, or type $x^2$".

**Tables on a phone**: the reading view sizes columns to their content and scrolls a wide table
sideways; a cell never narrows below 6rem, and a first column headed by a short label ("No.",
"#") stays only as wide as its text.

**Rendering**: the content area carries `DOCUMENT_CLASS`, the same typography `RichTextView`
uses, so what an author edits is what a reader sees. Tiptap renders client-side only
(`immediatelyRender: false`) because of the Pages Router.

### Equations in the editor

An equation is a node; clicking it opens the **equation panel** in place (one open at a time).
Enter or clicking away commits, Esc cancels, a blank equation is removed. Header actions: inline
↔ display, duplicate, copy source, show source, on-screen keyboard, delete, cancel, done.

- **Field**: MathLive — a WYSIWYG maths field that produces LaTeX. A teacher never has to see a
  backslash; the LaTeX source is one click away for those who want it.
- **Symbol palette**: grouped, searchable by label, keyword and LaTeX; templates with `#?`
  placeholders that Tab moves between; the last twelve picks lead the list (localStorage).
- **Formula gallery**: complete formulas, searchable, filtered by subject.
- **Chemistry**: a reaction is a chain of species and arrows; arrows carry a direction and a
  condition (Heat, Light, Catalyst…); chips insert state symbols, charges, isotopes, gas and
  precipitate marks. Output is mhchem `\ce{…}`.
- **Commands** (on the math extensions, usable by any host): `insertInlineMath`,
  `insertBlockMath`, `setMathLatex`, `duplicateMath`, `toggleMathDisplayMode`.

### Where it is used

- Teaching: study material content (`UpsertMaterialModal`), question body, options and solution
  (`AddQuestion`, `AddOption`, `AddSolution`), and the **Editor Lab** at `/editor` (see §9).
- Learning: read-only through `RichTextView` (exam questions, options, answers, content view).
- Support: not yet.

## 5. The reading view

`RichTextView` walks the document and renders each node type with React elements. Marks wrap
text in `strong`, `em`, `u`, `s`, `code` or `a`. Unknown node types render their children as text
and unknown marks are ignored, so content is never lost when a newer document meets an older
build. `fallback` renders when the value is empty. Equations go through `MathRender`.

Security: no `dangerouslySetInnerHTML` anywhere except the KaTeX output in `MathRender`, produced
with `trust: false`, so `\href`, `\url` and `\includegraphics` are disabled and an equation cannot
smuggle a link or a remote image. `maxExpand` and `maxSize` bound macro bombs. A link's `href` is
checked against `http(s):`, `mailto:`, `tel:` before it renders as a link.

Images: `RichTextImage` resolves `src` through the media context, shows a pulse while signing,
the image with its caption beneath, and a dashed box with the alt text if it cannot be loaded.

Errors: KaTeX runs with `throwOnError: false`, so a bad expression renders as a red monospace chip
carrying the source and the error in its title, and never takes down the page. `strict: 'ignore'`
keeps it lenient about Unicode in maths.

Performance: `renderLatex` memoises by `(displayMode, latex)` up to 500 entries, cleared wholesale
on overflow. The same formula across sixty rows renders once.

## 6. Markdown in: `richTextFromMarkdown`

The write path for everything that does not come from the editor: AI replies, imports, pastes.
Deliberately narrow — it accepts what the editor can store and turns unknown lines into
paragraphs, so no input is dropped.

| Markdown                                                                         | Becomes                                                                |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `#`, `##`, `###`                                                                 | heading 1–3                                                            |
| blank-line separated text                                                        | paragraphs                                                             |
| `- `, `* `, `+ `                                                                 | bullet list                                                            |
| `1. `, `1) `                                                                     | ordered list                                                           |
| `> `; a quoted `- ` or `1. ` list stays a list                                   | blockquote                                                             |
| ` ``` ` fences                                                                   | code block                                                             |
| `---`, `***`, `___`                                                              | horizontal rule                                                        |
| GFM pipe table (header row, separator, body rows); `<br>` in a cell              | table, bordered, header row; `<br>` is a hard break                    |
| `$$…$$` on one line, or a `$$` … `$$` block over several lines; `\[…\]` likewise | display equation                                                       |
| `$…$`, `\(…\)`, `$$…$$` inside a line                                            | inline equation                                                        |
| `**bold**`, `_italic_` or `*italic*`, `***both***`, `~~strike~~`, `` `code` ``   | marks                                                                  |
| `[text](https://…)`                                                              | link mark                                                              |
| `\$`                                                                             | a literal dollar sign                                                  |
| `![alt](src "caption")` alone on a line; `src` is `https:` or `figure:<ref>`     | image                                                                  |
| `[text]{lang=es-ES ipa="ˈola" translit=…}` (a `lang` is required)                | pronunciation mark                                                     |
| `::: listening lang=… mode=passage\|dialogue [transcript=hidden]` … `:::`        | listening block; anything but paragraphs inside is flattened to text   |
| a ` ```scene3d ` fence holding a scene's JSON                                    | `scene3d` block when `parseScene` accepts it; a code block otherwise   |
| a ` ```problem ` fence holding a problem's JSON                                  | `problem` block when `parseProblem` accepts it; a code block otherwise |

Rules worth knowing:

- **`$` follows Pandoc's rule.** It opens an equation only when followed by a non-space, and
  closes one only when preceded by a non-space and not followed by a digit. So "costs $5000 at 8%
  and returns $800" has no equation in it, while "$x = 5$" does. Inside a code span nothing is an
  equation.
- **Marks are parsed before equations**, so `**Answer: $x$ and $y$**` is one bold run with two
  equations in it.
- **Every equation is normalised** (`normaliseLatex`): control characters that were lost
  backslashes are restored (`<TAB>imes` → `\times`), a command that lost its first letter at the
  start is restored (`rac{a}{b}` → `\frac{a}{b}`), a bare `%` becomes `\%` (otherwise it is a
  LaTeX comment), a bare `$` becomes `\$` (a price inside an equation), and whitespace is trimmed.
- **`*italic*`** counts only when the stars hug a word on both sides, so `a*b` and `2 * 3` stay
  text or maths.
- **Not imported**: `<u>` underline, an
  image inside a paragraph or with any other scheme (it stays text), HTML, nested lists, task
  lists, hard breaks.

## 7. Markdown out: `docToMarkdown`

The export path, and what proves the stored JSON is a document rather than a private encoding.
Every node in §3 serialises: headings, marks in a fixed order (`**_x_**` and `_**x**_` are the
same document and must be the same string), underline as `<u>…</u>` (Markdown has none), lists,
quotes, fenced code, rules, pipe tables (with `|` escaped in cells), `$…$` and `$$\n…\n$$`,
`---`, images as `![alt](src "caption")` (width is not expressible and comes back as `full`), and
hard breaks as a backslash before the newline (as `<br>` inside a table cell). Bare `$` in prose is escaped as `\$` so
a re-import does not invent an equation.

The AI-safe subset — what round-trips `doc → Markdown → doc` exactly — is everything in §3 except
underline (exported as HTML the importer does not read) and hard breaks.

## 8. The AI path, end to end

Models write **Markdown inside a JSON envelope**; the app parses, checks, converts and imports.
The generators live in `apps/teaching/src/utils/ai/` and are documented in
`TEST_PAPER_GENERATOR.md` and `STUDY_MATERIAL_GENERATOR.md` there. What matters to content:

1. **The prompt** states the Markdown subset above (`MARKDOWN_RULES` in `common.ts`), asks for
   `$…$` and `$$…$$` only, `20\%` inside maths, `\$5000` for money, and **doubled backslashes**
   inside JSON strings — because `"\frac"` in JSON is a form feed followed by `rac`.
2. **Before parsing**, `repairJsonEscapes` doubles every backslash that is not a JSON escape
   (`\pi`, `\div`, `\(`), and doubles `\b \f \n \r \t` when the letters after them spell a LaTeX
   command, so a real line break survives. The count is shown to the teacher as a warning.
3. **Validation** (`checkMarkdownMath`) warns on leftover control characters, currency `$`, an odd
   number of `$`, and `\( \)` delimiters.
4. **Figures**: a reply may draw pictures as SVG in `figures: [{ ref, alt, caption, svg }]`,
   placed as `![alt](figure:<ref>)`. `checkFigures` refuses an undefined ref and an SVG with a
   script, an event attribute, foreign content, an external link or resource, no `viewBox`, or more
   than 200 kB. Once a reply passes, the importer uploads each figure (`uploadReplyFigures` in the
   CLI, `uploadAiFigures` + `withFigureSources` in the teaching app's drawers) and points the image
   at the stored file. The prompts' "Figures" section (`FIGURE_RULES`) tells the model all of this.
5. **Pronunciation**: for a language course (its standard has a `locale`) the prompt asks for
   pronunciation spans and listening blocks (§3b); `checkPronunciation` warns on a span with no
   `lang`, an unknown code, or a block left open.
6. **Conversion** is `richTextFromMarkdown`, with the normalisation of §6.
7. **Import** writes `IRichText` values through the bulk routes.

Content imported before these safeguards existed can be repaired in place with **Repair
equations** on a subject's material page (header button for every content, card menu for one).
`repairRichText` restores commands, escapes `%` and `$`, turns parenthesised equations that lost
their `\(` back into nodes, re-joins a paragraph a `\n` inside an equation had split, converts prose
swallowed into an equation back to text, re-pairs bold that was split around an equation, and
also turns a quote whose list was flattened into one line (`- a - b - c`, how older imports stored
"Important notes") back into a bulleted list. It returns how many places changed.

## 9. The Editor Lab (`/editor` in the teaching app)

A scratch page for trying the editor on preset documents and seeing the same document as the
reading view, as Markdown, as JSON, and as TOON (Token-Oriented Object Notation — the JSON encoded
for a model, to make the token cost of structure visible). It also hosts `MathFieldPlayground`
for the bare MathLive field. Nothing on it is saved.

## 10. Storage and validation

`RichTextDto` (`packages/shared/src/dtos/validations/rich-text.dto.ts`) validates the envelope:
`format` is the enum, `doc` is an object, `text` is a string. The server does **not** yet rebuild
the tree against the schema (`Schema.nodeFromJSON`), which the plan calls for; a client can store
a node type the apps do not know, and the reading view will render it as text. Fields holding
content: `Material.content`, a question's `body` and the `body` of each of its options and its
solution, and `TestPaper.instruction`.

## 11. Adding things

- A **symbol**: one entry in `equation/symbols.ts`, with `keywords` for what a teacher would type.
- A **formula**: one entry in `equation/formulas.ts` with a `subject`.
- A **chemistry chip** or **arrow condition**: `CHEMISTRY_INSERTS` / `ARROW_CONDITIONS` in
  `equation/chemistry.ts`.
- A **node type**: an extension under `extensions/`, a renderer in `content/RichTextView.tsx`, a
  serializer entry in `markdown/doc-to-markdown.ts`, and a reader in
  `@repo/shared/src/utils/rich-text.util.ts` — all four, or the type is lost on one path. Then add
  it to the AI prompts' rules and to §3 here.
- An **equation action**: a command on `extensions/math-nodes.ts` and a `PanelButton` in
  `equation/EquationEditor.tsx`.
- A **repair** for a new way content arrives broken: a pure function in `latex-repair.util.ts`,
  wired into `normaliseLatex` (equations) or `repairRichText` (stored documents), with a case in
  the scratch checks before shipping.

## 12. Known gaps

- Server-side structural validation of `doc` (§10).
- Hindi and other Indic text inside `\text{}` renders through KaTeX's fallback fonts; not yet
  verified on devices (plan §6.6, §6.10).
- An image's width does not survive Markdown. Images inside table cells or list items are not
  supported (the node is a block).
- The Notion-style block chrome of the plan (drag handles, slash menu) is not built; the toolbar
  is the whole UI.
- `<u>` is not imported from Markdown.

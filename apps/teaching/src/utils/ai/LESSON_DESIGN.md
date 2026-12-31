# How a lesson is built

The rules every generated lesson follows, whoever writes it: the teaching app's prompts
(`packages/shared/src/ai/study-material-prompt.ts`, `course-generator.ts`, which follow this guide
since 2026-10-18), the `course-builder` agent, or a course workspace's writer brief. They come from rebuilding the Spanish
(A1–C2) and Sanskrit courses in October 2026 and from what learners and Manish said about them. A
course brief adds only what is particular to its subject; it does not restate these.

The blocks themselves (syntax, what each renders as, how Markdown converts) are documented in
`packages/ui/src/editor/README.md` §3; the decisions behind them in
`.claude/plans/INTERACTIVE_LESSONS.md`.

## 1. The shape: screens (Manish, 2026-12-28)

Lessons are played one screen at a time in a full-screen player (`.claude/plans/BRILLIANT_COURSES.md`
§4): each `##` heading is a screen, a question waits for **Check**, a sheet says what the answer
shows, and **Continue** moves on. So a lesson is a short run of things to _do_, not a page to read.
This replaced "learn, then play" (concepts and practice alternating on long pages) after the
Fractions pilot.

```
# Title                  one line: what you will be able to do
## Hook                  a question the lesson will answer, before any explanation
## Idea                  ::: concept: the rule in one or two lines, with a figure
## Try / Explore         one question (check or problem), a figure where it helps
## Practice …            one question each; problems with params so New numbers works
## Wrap-up               ::: concept title="Key point" + one mixed question
```

- **8–12 screens**, about 10 minutes; one idea per lesson, two at most. A course is many short
  lessons, grouped into **levels** (a week of the blueprint is a level).
- **One question per screen** (`::: check` or ` ```problem `). An **Idea** screen has one concept
  instead; at most three of them.
- **At most about 40 words of prose on a screen** outside its block. A figure does more than a
  paragraph.
- **Ask first, then explain.** The first attempt gives the explanation a purpose.
- **Every question has a `skill`** (a short id, the same across the course), a hint where a nudge
  helps, and a note on every wrong option saying what that answer shows.
- **No repeats.** No Summary, Answers or Key terms sections; every answer sits inside its block.

`checkLessonScreens` in `@repo/shared/ai` checks a reply for this shape; the Fractions workspace
(`.course-agent/work/fractions/`) has the brief, figure catalogue and validator the pilot used.

## 2. Ideas (the explanation)

A `::: concept` on an Idea screen teaches one idea, **after** the learner has tried a question on it.

- **One to three short lines**, plain words, and a figure: the rule, one example, and where it helps
  one common mistake ("Watch out: …").
- **Title only when the heading does not already name the idea**; never repeat it.
- **No questions inside**, and no other `:::` block inside it.
- **Accurate first.** Say "usually" and give the counter-example instead of a false "always" or
  "never"; teach a form by the rule that really governs it; check a claim against a reliable source
  rather than memory. An audit of the old Sanskrit series found 50 errors, most of them confident
  "always" rules and explanations that contradicted the course's own examples.

## 3. Questions (practice)

| Block                               | Use it for                                                                                                                                                                                                                                                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `::: check skill=… hint="…"`        | choose one answer; **exactly one `[x]`**; ` :: note` after each wrong option; the "why" after `---`                                                                                                                                                                                                   |
| ` ```problem ` `input`              | type a number, a fraction or a word; `params` give fresh numbers; `mistakes` give notes on likely wrong answers                                                                                                                                                                                       |
| ` ```problem ` `numberline`         | place a point on a line from `from` to `to` in steps of `step`                                                                                                                                                                                                                                        |
| ` ```problem ` `explore`            | a chart redrawn as the learner drags a slider (`outlier`, `normal`, `binomial`, `bayes`, `sampling`, `threshold`, `likelihood`, `posterior`, `fit`, `point`, `complexity`), or grown by a "draw more" button (`flips`, `means`, `intervals`, `shuffle`); the answer is where the first slider is left |
| `::: steps`                         | a form or derivation built one change at a time (bold the part that changes)                                                                                                                                                                                                                          |
| `::: sentence`                      | a sentence as coloured tiles by role (doer, action, object, place, time…)                                                                                                                                                                                                                             |
| `::: soundboard` / `::: soundmap`   | sounds to tap and hear, a whole closed set at once                                                                                                                                                                                                                                                    |
| `::: picture`                       | labelled points on a figure; `mode=find` turns it into "tap the …"                                                                                                                                                                                                                                    |
| `::: say`                           | lines the learner says aloud (every lesson has one in a language course)                                                                                                                                                                                                                              |
| `::: listening … transcript=hidden` | a dialogue or passage heard first, then a check about it                                                                                                                                                                                                                                              |

- **One right pick solves a check**, so never write "pick all that apply". Two `[x]` options are
  fine only when each alone is a complete right answer (2/3 and 4/6).
- **Typed answers are compared by value** (3/4 and 6/8 both count): to ask for simplest form, ask
  for one number or use a check.
- **A figure cannot follow New numbers**: keep the pictured amount fixed, or caption it "for example".
- **Check every parameter combination**: no zero where it means nothing, no result the text rules out,
  no mistake that equals the answer. The checks try them all.
- **Teach a closed set whole** (an alphabet, a paradigm), then practise the tricky members.
- **Build on what came before**: earlier forms freely; a later form only as a labelled phrase.

## 4. Visualisation

Use a picture wherever it is clearer than words, and make every picture carry the lesson.

- **Figures** (`![alt](figure:F1 "caption")` with an SVG in `figures`): charts, geometry, timelines,
  clocks, scenes, mouth diagrams. One `<svg>` with a `viewBox`, no script or external resource. Drawn
  figures invert in dark mode; photos do not.
- **Picture with labels** (`::: picture`): label a figure's parts; `mode=find` needs a figure with
  **no words on it**, or the answer is printed on the picture.
- **3D graphs** on an equation whose shape is the point, and **3D scenes** for solids, nets, dice,
  molecules and unit cells. The graph plots exactly the equation beside it; its sliders are
  quantities the lesson explains; its range shows the feature the text talks about.
- **Language courses**: a dialogue whose every line opens with `**Name:**` shows as a comic; nouns
  carry gender colour (`g=m|f|n`); the changing ending is bold; sentence tiles show who does what.
- **Media agree with the text and the question**: a listening text, a figure (drawing, alt and
  caption) and the question that uses them state the same counts, names, times and positions.
- **Maps** come from an authoritative boundary (for India, the official outline via the datameet
  data), never sketched freehand.
- **Look at every picture** before import (`render.mjs` in the Sanskrit workspace, a browser walk
  for the rest): a figure that reads wrong teaches wrong.

## 5. Closing every lesson

- The **last screen** holds `::: concept title="Key point"`: the lesson's idea in one or two lines,
  then one mixed question.
- A **level check** (the last lesson of a level) is 8–10 practice screens across the level's skills,
  mostly problems with params; it needs no Key point.
- Language courses may still close a lesson with `::: cards` for its new words (`keyTerms` match);
  older courses' grouped "Key points" tables (below) stay until a course is converted.

<details><summary>The older Key points table format, kept for courses not yet converted</summary>

- `## Key points` holding `::: concept title="Key points"`: every concept of the lesson, grouped
  under 2–5 `###` headings, one two-column table per group (`| # | Rule |`, the number on the left,
  the name in bold then one rule per line with `<br>`, then an `_e.g._` line). Never head a column
  "Formula" in the workspaces whose `build.mjs` collapses formula sheets.

</details>

## 6. Coverage

Plan the forms first, then prove the lesson covers them. Each lesson's plan lists its `forms` (words,
paradigm members, phrases); every one must **appear and be practised in a block, or be tested** in
the week's test. `coverage.mjs <days> --strict` (Spanish and Sanskrit workspaces) fails a form that
is neither. Coverage is checked again after every rewrite.

## 7. Accuracy and standards

- **Never mark a valid answer wrong.** A single-choice item has exactly one correct option; a
  distractor that is also correct (another gender, an optional sandhi, a valid word order, a regional
  form) is a defect. Accept all valid forms, or set the context so one answer is uniquely right.
- **State the standard a course follows**, and note where another valid standard differs. Sanskrit
  follows spoken (Samskrita Bharati) usage with a one-line note where classical usage differs; Spanish
  labels Spain and Latin American forms rather than hiding either.
- **Real texts**: a verse or passage is quoted only after it is found in a named source and cited
  (text, chapter.verse, and the edition where numbering or readings differ); a metre is scanned
  syllable by syllable against its pattern, with any licence named. If a line cannot be confirmed, use
  another or label it "teacher-created".
- **Check facts, quotations and verses against a source** (DLE/RAE, Wiktionary, Monier-Williams/Apte
  via the Cologne dictionaries, GRETIL), and say "from memory, unchecked" when one cannot be found.
- **Label modern words** ("(spoken Sanskrit)", "(modern usage)") and regional ones ("Spain", "Mexico").
- An auditor's "debatable but consistent with the course" is a defect to fix, not a pass.

## 8. Tests

- Test what was taught, after it was taught; distractors are real misconceptions.
- Every solution says why, and ends `Review: <exact lesson name>`.
- **Options written inline** (`{ body, isCorrect }`); positional helpers once put 67 wrong keys live.
- Spread the correct option across A–D (`rebalance-options.mjs`), then run the key check
  (`keycheck.mjs` / `keys.mjs`) and read every suspect: the check is a heuristic, a person decides.
- Language tests include listening, a picture question, a situation and a mediation item.
- When a rewrite keeps stored question ids, keep each question's position, type and option count.

## 9. Vocabulary by topic

A course may close with a **"Vocabulary by topic"** module (the last module, after the final week):
one lesson per topic in the topic groups of a learner's dictionary, 30–50 new words in 3–5 groups,
each group a concept → a soundboard of the whole group → practice; a say block, a hidden listening,
Key points and cards with every word. It **adds** words the lessons did not teach (a "You know
already" line at most), its examples use only grammar the course taught, and every word is checked
in a dictionary. Never copy a dictionary's wording: choose the words and write the examples.

- **Look every word up**, not from memory (for Sanskrit, Monier-Williams or Apte through the Cologne
  dictionaries; for Spanish, the DLE or Wiktionary), and label a modern coinage ("spoken Sanskrit") or a
  modern sense ("modern usage").
- **No word twice**: a word taught on one topic, at any level of the series, is not taught again on
  another; check every topic's `forms` before importing (writers in parallel cannot see each other).
- An independent dictionary check of the finished topics still finds errors (gender counts, a group
  rule with an exception, a modern sense unlabelled); run it before import.

## 10. The workflow that catches mistakes

1. **Plan** (blueprint: each lesson's name, can-do, teach, practice, `forms`), reviewed by Manish.
2. **Write**, one writer per week or day, against the course brief and an approved exemplar.
3. **Check**: the lesson validator (`check.mjs`), coverage `--strict`, the concept rhythm
   (`concept-rules.mjs`: at least two concepts, at most two in a row, a closing Key points).
4. **Audit**: an independent read-only reviewer per week for accuracy, keys and facts; a dictionary
   check for vocabulary. Fix every finding, then check again.
5. **Fold the writers' findings back into the plan**: writers find errors in the blueprint itself
   (a wrong form, a wrong source, a misattributed verse); the plan is corrected to match the lessons.
6. **Import to dev**, add audio (and regenerate it after an update that drops it), look at it in the
   learning app at phone width, then hand it over for review.
7. **Production** only after Manish's yes.

## 11. Naming modules (Manish, 2026-10-18)

Textbooks show the grammar plainly: a reference grammar names each unit by it (Murphy: "Present
continuous (I am doing)"); a coursebook titles the unit by its situation and lists the grammar beside
it (Aula Internacional's communicative / grammar / vocabulary resources, Headway's contents table). We
do both: a grammar-first title, the situation as a subtitle, and a contents row.

- **Title: the grammar first, with an example, then the situation** — `Grammar (example) · situation`:
  "Past tense (अपठम्) · yesterday", "Present -ar verbs (hablo) · what you do", "Object pronouns
  (lo, la) · the restaurant". The sidebar shows one line and cuts at about 40 characters, so the part
  a learner searches for comes first; keep the whole title **under about 45 characters**.
- Use the **ordinary grammar name** a textbook would ("past tense", "third case (instrumental)",
  "adjectives", "pronouns"), with the native term where learners will meet it (लङ्, तृतीया).
- A **review or lab day** names what it reviews: "Review: past and future · my weekend".
- A day **without new grammar** (sounds, script, vocabulary, a skill) names that: "Vowels (अ आ इ ई) ·
  one beat or two", "Vocabulary · words by topic".
- **Subtitle** (courses generated from 2026-12-28): the importer writes the **week's theme**, which
  is the level's name, to every module of that week; the course page shows it as "Level 2 · Comparing
  fractions". Older courses keep the rule below.
- **Subtitle** (older courses): the module's `subtitle` names the situation or theme in words a learner relates to
  ("How Spanish sounds, and saying hello", "ह्यः अपठम्: what I did yesterday" — the names the
  modules carried before this rule). The course preview page shows it under the title in place of
  the progress count; the learning sidebar keeps the count ("2 of 2 items done").
- **Contents row**: the module's `description` holds exactly three lines joined by line breaks —
  `You'll be able to: …`, `Grammar: …`, `Words: …` — about 15 words each, plain text. The preview page
  shows it when a module is opened, and the printed course under each module (both keep the breaks).
- **Where they live**: `CourseModule.name`, `.subtitle` and `.description` (server schema
  `course-module.schema.ts`, `CourseModuleDto`, `ICourseModuleFields`). A course workspace keeps them
  in `<course>/module-names.json` (`[{ day, name, subtitle, description }]`) and applies them with
  `.course-agent/work/module-names.mjs <courseId> <file> [--apply]`; where an update script copies
  module names from a blueprint (the Spanish `blueprint-v*.mjs` `module:` field), the blueprint
  holds the new title too, or the next update renames it back.
- Lesson titles keep their form: the example in the language, then the point in plain English
  ("Hablo, hablas, habla: -ar verbs").

## 12. Lessons learnt

- Concepts missing → readers could practise but not understand. Practice missing → they read and
  forgot. Then (2026-12) the screen shape: ask, explain in a line, practise, one screen at a time.
- Writers given "pick all" wording wrote checks that one tap solves; the checks now refuse it.
- A concept title that repeats its heading shows twice; leave it out.
- Long rewrites drift: re-run coverage and the key check after every pass.
- Subagents treat the latest user message as their whole task; state the authorisation and the
  context in every writer prompt.
- Writers find errors in the plan itself (a wrong form in `weeks.mjs`): fix the plan, not just the
  lesson.
- Bulk updates write large change logs: check the dev database's size first (the free tier stops
  all writes at 512 MB).

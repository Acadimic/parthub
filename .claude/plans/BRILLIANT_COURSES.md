# Courses the Brilliant way: shape, screens and UI

Plan, 2026-12-28. Manish wants courses, and the learning app's UI, built on brilliant.org's concept.
Kids' courses are off the table for now (their courses and code were removed the same day; "we'll
think later"). This plan is for readers: Class III and up, exam prep, languages, coding, adults.
It builds on `LEARN_BY_DOING.md`, whose phases 1–2 (problem blocks, saved answers, mastery, read
aloud) are built.

**Status 2026-12-28:** Manish accepted every recommendation in §9 (Check with a small Skip; a new
short maths pilot course; long courses become paths of short ones; mockup first; one accent and
illustration per course and level). Phase A, the clickable mockup, is built (2026-12-28):
https://claude.ai/artifact/35y752uwABuWu7UmPx8fdD — the lesson player as a playable flow (Try first →
Idea → Explore slider → number-line Practice → Lesson complete), its "Not quite" state, a dark screen, Home,
the course gameboard, the catalogue, Home in dark, and the player on a laptop. Awaiting Manish's review.

## 1. The concept in one paragraph

Brilliant teaches by making you **do something on every screen**. A lesson is a short run of
screens (about 10–15 minutes). Each screen asks a question or hands you a thing to move *before* it
explains, gives feedback while your reasoning is still on screen, and turns a wrong answer into an
explanation you can explore. Lessons sit in **levels**, levels in **courses**, and courses in
**paths**. Around that are a streak, XP, a daily goal and a celebration at the end, so you come back
tomorrow. The UI is calm and focused: one screen at a time, big type, one picture, one action.

## 2. What changes from today

| | Today | Brilliant way |
| --- | --- | --- |
| Unit of study | A **day**: 1–3 long lessons (Spanish averages ~10 checks per lesson, 76 lessons) | A **lesson** of 8–15 screens, ~10 minutes, one idea |
| A screen | A `##` topic: reading with an activity somewhere in it | One interaction, ≤ 40 words of text, usually a picture |
| Order | Explain, then check | **Ask first**, then explain, then practise |
| Wrong answer | "Not this one. Try another." plus the "why" | A note on *that* mistake, then "Show me" opens an explanation you can act on |
| Course page | A syllabus list of days | A **level gameboard**: a path of lesson tiles, the next one glowing |
| Home | Marketing page with Continue learning | Your day: Continue, streak, goal, review |
| Reading view | Topic reader inside the course frame, with toolbars | **Full-screen lesson player**: progress bar, card, one big button |

The storage does not change: a lesson stays one rich-text document and a screen stays one `##`
topic (TOPIC_READER), so the editor, Markdown, the AI pipeline and print keep working.

## 3. Course shape

```
Path        "Foundational Maths", "Python", "Spanish", "Aptitude for placements"
 └ Course   "Fractions" — 3–6 levels, 15–30 lessons, a few hours in total
    └ Level "Comparing fractions" — 4–6 lessons, ends with a level check
       └ Lesson "Same top, different bottoms" — 8–15 screens, one idea
          └ Screen  one interaction
```

Mapped onto what exists (no new collection):

- **Course** = course. **Path** = a course with nested courses (`courses` already exists), shown as a row.
- **Level** = the modules sharing one `week` number, named by the module `subtitle` (both exist).
- **Lesson** = one module holding **one** material (today a day often holds two or three).
- **Level check** = a short test paper on the level's last module (test papers, sections and the
  result page exist).
- **Screen** = one `##` topic in the lesson.

Courses are **shorter and more numerous** than today: "Spanish A1–A2" (76 lessons) becomes a path
of four or five courses. Each one can be finished in a couple of weeks, which is what makes the
gameboard feel winnable.

## 4. The lesson

### 4a. Screen types (every screen is one of these)

| Type | What it does | Built from |
| --- | --- | --- |
| **Hook** (first screen) | A question or puzzle the lesson will answer; no explanation | `check`, `problem` |
| **Try** | Predict or guess before being told | `check`, `problem`, `slider` |
| **Explore** | Move something and watch the result change | graph, 3D scene, `slider`, `numberline`, code Run |
| **Idea** | The rule in one or two lines, with a picture | `concept` + figure |
| **Practice** | One problem, fresh numbers each time | `problem` (parameterised), `check` |
| **Wrap-up** (last screen) | Key point and one mixed question | `concept` "Key point" + `check` |

Rules the importer checks (warnings first, then errors once the writers follow them):
- every screen holds at least one interactive block (an Idea screen may hold a figure instead);
- at most about 40 words of prose per screen, and at most 15 screens per lesson;
- the first screen is a Hook or a Try, never an Idea;
- every practice block has a `skill`.

### 4b. The lesson player (new, learning app)

Full screen, focus mode (the existing `FocusLayout`). On a phone it is the whole screen; on a
laptop it is a centred column about 680 px wide.

```
┌───────────────────────────────────────────┐
│ ✕   ▰▰▰▰▰▰▱▱▱▱▱▱             🔥 4   🔊     │  close · segmented progress · streak · voice
│                                           │
│        Which is bigger?                   │  the screen: big text, one picture,
│        [ ½ ]      [ ⅓ ]                   │  one interaction, centred
│                                           │
│                                           │
├───────────────────────────────────────────┤
│              [   Check   ]                │  one big button, bottom, thumb reach
└───────────────────────────────────────────┘
        ↓ after Check
┌───────────────────────────────────────────┐
│ ✓ Correct!  One half is bigger: the pizza │  feedback sheet slides up: green / amber,
│   is shared between 2, not 3.             │  the explanation, "Show me" for a wrong one,
│              [ Continue ]                 │  then Continue
└───────────────────────────────────────────┘
```

- **Check → feedback sheet → Continue** is the rhythm. A screen with nothing to answer (an Idea)
  shows Continue straight away.
- **Wrong answer:** amber sheet with the note for that mistake, **Try again**, and after two tries
  **Show me** (the worked explanation, or the block's interactive explanation).
- **Hint** is a small lightbulb by the question, not a button in a header.
- **Voice:** the speaker in the top bar reads the screen; Listen mode carries on into the next Idea
  screen and stops at each question (both built).
- **Finish screen:** a short celebration (confetti, a sound), accuracy ("8 of 10 first time"), XP
  and streak once phase 4 adds them, skills moved up, and **Next lesson** as the one big button.
- The existing reader stays for teachers, print and long reading ("Read whole lesson").

## 5. The course and home screens

### 5a. Course page: the level gameboard

```
 Fractions                              ▓▓▓▓░░░░ 9 / 24
 ─────────────────────────────────────────────────────
 Level 1 · What a fraction is         ✓ ✓ ✓ ✓ ★
 Level 2 · Comparing fractions        ✓ ✓ ● ○ ○ ◆      ● = next lesson (glows)
 Level 3 · Adding fractions           ○ ○ ○ ○ ◆        ◆ = level check
```

On a phone, each level is a winding vertical path of round lesson tiles with its own illustration.
Tapping a tile shows a tooltip (title, minutes, "Start" or "Review"). Nothing is locked: the next
lesson is emphasised, not enforced (the 2026-10-16 "no gate" rule). Each level ends in a check
tile; passing it gives the level a star.

### 5b. Home (signed in)

- **Continue** card: the next lesson with its illustration and one big button.
- Streak and today's goal ring (phase 4 of LEARN_BY_DOING).
- **Review** card when skills are due (phase 4).
- **Your paths**: progress bars per course.
- The marketing home stays for signed-out visitors.

### 5c. Catalogue

Paths as rows (Maths, Coding, Languages, Aptitude, Science), courses as illustrated cards with level
count, minutes, and your progress.

## 6. Visual language

- **Calm canvas:** white (dark: near-black), lots of space, one card at a time, 18–20 px body
  text in the player.
- **One accent per course**, drawn from a small set of new tokens added to the shared theme (the
  `add-a-theme` skill), so a course is recognisable by colour on its tiles, progress and feedback.
- **Illustration:** one flat SVG per course and per level, in a consistent style (drawn by the
  figure tools, `svg.mjs`/`codefig.mjs`), inverted properly in dark mode as figures already are.
- **Motion with meaning:** a tile fills when done, the progress bar slides, the right answer pops,
  a wrong one nudges sideways, confetti on finishing. Short (≤ 400 ms) and off under
  reduced-motion.
- **Feedback colours:** success green and warning amber from the existing tokens; never red for a
  learner's attempt.

A clickable HTML mockup of the player, the gameboard and home comes first (phase A), so the look
is agreed before any component is built.

## 7. Content pipeline

- **`LESSON_DESIGN.md` rewritten** around §4a: screen types, word limits, ask-first, every screen
  interactive, `skill` on every practice block, problem blocks with parameters.
- **AI prompts and the course builder** (`@repo/shared/ai`, `course-builder` agent) plan courses
  as levels of lessons (§3) and write lessons as screens. The blueprint gains `levels[]`; the
  importer maps them to `week` and `subtitle`.
- **Checks** in the importer for the §4a rules, so a generated lesson that is a wall of text is
  refused, not published.
- **More interaction kinds** (LEARN_BY_DOING §4): `slider`, `balance`, `blocks`, `arrange`, `plot`,
  `predict`, built as the pilot needs them, not all up front.
- **Converting existing courses** happens course by course after the pilot. Each lesson is split
  into Brilliant-size lessons, and long courses become paths. The course agent does the rewrite
  and a person plays each lesson before it ships.

## 8. Order of work: look first, then one course, then scale

| Phase | Build | Done when |
| --- | --- | --- |
| **A. Mockup** | Clickable HTML mockup: lesson player (question, feedback right/wrong, finish), course gameboard, home, catalogue; light and dark; phone and laptop | Manish approves the look |
| **B. Player** | Full-screen lesson player (§4b) over the existing content: Check → sheet → Continue, finish screen, voice in the top bar; "Read whole lesson" keeps the old reader | An existing lesson plays well in it |
| **C. Pilot course** | One course written the new way (§3, §4a), 3 levels × 5 lessons, with problem blocks and skills; the `slider` kind if it needs it | Manish plays a whole level on his phone and wants the next one |
| **D. Course & home** | Gameboard course page, signed-in home, catalogue rows, course accents and illustrations | The pilot course looks like a Brilliant course end to end |
| **E. Pipeline** | LESSON_DESIGN rewrite, prompts, blueprint levels, import checks | The course builder writes a level that passes the checks with no hand edits |
| **F. Motivation** | XP, streak, daily goal, review (LEARN_BY_DOING phase 4) | Coming back tomorrow shows a streak and a review |
| **G. Convert** | Existing courses one at a time, most-used first | Each converted course replaces its old version in production |

## 9. Decisions for Manish

- **D1. Continue after Check.** Brilliant shows Continue only after you answer. Today's rule is "no
  gate". *Recommended:* Check is the main button; a small "Skip" is always there, so nothing is
  ever blocked.
- **D2. Pilot course.** *Recommended:* a new short maths course ("Fractions" or "Percentages"),
  because maths is where Brilliant's style shows best and a new course avoids disturbing learners.
  Alternative: rebuild Quantitative Aptitude 1.
- **D3. Long courses become paths of short courses** (e.g. Spanish A1–A2 into four or five courses).
  *Recommended:* yes, for new courses; existing ones only when they are converted.
- **D4. Mockup first.** *Recommended:* yes; agree the look in a clickable mockup before building.
- **D5. Course accents and illustrations.** One accent colour and one illustration per course and
  level. *Recommended:* yes; the colours go through the theme tokens.

## 10. Built — phase B, the lesson player (2026-12-28, uncommitted)

- **Play is a lesson view mode** (`LessonViewMode.PLAY`), first in the view toggle. Topics is
  the default for a learner with no saved choice; whichever view they pick is saved on the device
  and used for every lesson after it (changed 2026-12-31). The player
  (`apps/learning/src/modules/lesson-player/`) opens full screen over the course view, reusing its
  loading, page split and navigation. Close (or Escape) goes to the topic reader on the same topic.
- **Rhythm:** each topic is a screen. A quick check or problem on it waits for the big **Check**; a
  sheet slides up (Correct! with the "why", or Not quite with the note on that mistake), then
  **Continue**, **Try again**, or **Show me** after two wrong tries. Several questions on one screen
  are taken in order. A screen with none has **Continue**; **Skip** is always there.
- **How blocks join in:** `content/player.tsx` in `@repo/ui` — a block inside `PlayerScope` hands the
  player its check, retry and show moves (`usePlayerQuestion`); outside it (reader, editor, print)
  it answers on its own as before. Done for `check` and `problem`.
- **Finish screen:** right on the first try, skill levels, Next (the following lesson or quiz), Play
  again, Read lesson; reaching it marks the lesson complete.
- **Speaker** in the top bar reads the screen; the page behind is `inert` while the player is open.
- **Checked in a browser** (phone 390×844 and laptop 1280×800) on Quantitative Aptitude 1 in dev: a
  whole 16-screen lesson to the finish screen, wrong → Try again → Show me, the answered option kept
  in sight above the sheet, Next onto the quiz and back into the player, Close and Escape.

Not yet: the app's square corners and flat buttons are kept (the mockup's rounded, raised look is a
theme decision for phase D: `--radius` in the preset); no XP or streak (phase F).

## 11. Built — phase C, the pilot course (2026-12-28, dev only)

**Fractions** (dev course `6b328340c54e75c9fbc927ee`, slug `fractions`, Class IV · Mathematics,
published in dev with a free plan): 3 levels × (5 lessons + a level check) = 18 lessons, 187
screens, 159 questions (quick checks, typed answers with New numbers, number lines), 87 drawn
figures. Workspace `.course-agent/work/fractions/` (gitignored):

- `BRIEF.md` — the writer brief: screen types, word limits, block syntax, figure catalogue, skills.
- `validate.mjs` — the §4a rules as checks: screen count, one question per screen, question first,
  Key point last, skills from the level's list, figure ids, every parameter combination computes,
  mistake notes never equal the answer, no "pick all" checks.
- `figures.mjs` — draws `bar`, `bars`, `pizza`, `line` and `set` figures as SVG.
- `build.mjs` — validates, uploads figures, upserts chapter, course, plan, lessons and one module per
  lesson (`week` = level, `subtitle` = level name); ids in `state.json`, so a rerun updates in place.

Written by three writers (one per level) against the brief, then an independent accuracy review
(no mathematical errors; 7 small fixes) and three more fixes (a picture that did not match its
question, two options with 0 at the bottom, a picture that gave the answer away). Played in the
learning app's player on a phone: figures, checks with per-option notes, typed problems.

Learnt for phase E (authoring):
- A quick check is solved by one right pick, so "pick all" questions cannot be written; the
  validator refuses them. (A real multi-select check is a possible later block.)
- A figure cannot follow New numbers; writers keep the pictured amount fixed or say "for example".
  A figure that draws from the problem's parameters would close this.
- Image captions are plain text; the build turns `$\frac{3}{8}$` into "3/8".
- A typed answer accepts any equal value, so simplest-form questions ask for one number or use a check.

## 12. Built — phase D, course page and home (2026-12-28, uncommitted)

Manish chose to **keep the app square** (no radius change); the mockup was squared to match.

- **Your path** (`modules/courses/components/LevelBoard.tsx`) on the course page, above the
  syllabus, for a signed-in learner who can open the course: tiles grouped into levels by the
  module's `week` and named by its `subtitle` (a course without weeks is one level). The level
  holding the next item is open, the next tile is ringed, done tiles are filled with a tick,
  quizzes show a clipboard; tapping a tile shows its name, kind and minutes and Start / Continue /
  Review, which opens it (in the player, for a lesson). Nothing is locked.
- **Signed-in home** (`modules/home/components/LearnerHome.tsx`): welcome and streak (the activity
  page's calculation, now shared from `activity.hook.ts`), a Continue card for the course last
  worked on, the other started courses, and the catalogue as **learning paths**: rows by each
  course's first standard (Spanish, Sanskrit, Programming, General Aptitude, Class IV…), biggest
  first. Signed-out visitors keep the landing page.
- `week` added to the client's course-module type (the server already sent it).
- Checked in a browser at phone and laptop size on Fractions and Quantitative Aptitude 1.

Not done: per-course accent colours (courses keep their generated covers), and the /courses page
is unchanged (its filters stay; the rows live on home).

## 13. Built — phase E, authoring (2026-12-28, uncommitted)

- **`packages/shared/src/ai/screens.ts`**: `SCREEN_RULES` (the lesson as screens, for prompts),
  `PROBLEM_RULES` (problem syntax), and `checkLessonScreens` — errors for a problem that does not
  parse or compute for some parameter value, off-line number-line answers and "pick all" checks;
  warnings for the shape (6–15 screens, one question per screen, ask first, ≤45 words of prose,
  Key point last, skills, notes on wrong options, mistakes equal to the answer).
- **The lesson prompt** (`study-material-prompt.ts`) asks for screens instead of learn-then-play,
  durations of 8–15 minutes, and includes the problem syntax; `ACTIVITY_RULES` asks for one right
  option, a skill, a hint and option notes. The import runs `checkLessonScreens` in place of the old
  `checkLessonShape` (removed).
- **The course blueprint** (`course-generator.ts`): lessons are short (8–15 minutes, several a day),
  weeks are levels with a theme, and the importer writes the week's theme to every module's
  `subtitle`, which the course page shows as "Level N · theme".
- **Docs**: `LESSON_DESIGN.md` §1–3 and §5 rewritten for screens (§11 notes the subtitle change),
  `STUDY_MATERIAL_GENERATOR.md` and the `course-builder` agent updated.
- **Acceptance**: a real two-lesson prompt from the builder, answered blind by a separate writer
  that saw only the prompt, passed the import's parser and validator with **0 errors** (10 and 11
  screens, no shape warnings). Its only warnings were refs: the output template said "M1, M2" while
  a planned lesson must echo "L1, L2"; the template now names the listed refs. The Fractions pilot
  passes the new checks with 0 errors (3 warnings: level checks have no Key point, by design).
  Workspace `.course-agent/work/phase-e/`.

## 14. Built — phase F, motivation (2026-12-28, uncommitted)

- **Rules** (`packages/shared/src/utils/progress.util.ts`): XP 10 for a right first try, 3 for a
  wrong one, 1 for a retry, 20 for a finished lesson; days in the learner's timezone; a streak lasts
  until midnight; review after 1 / 3 / 7 days for learning / practised / mastered skills.
- **`GET attempt/summary`**: today's XP and total, the streak, lessons and answers today, the last
  seven days, and up to five skills due for review with the lesson last used. Worked out on each read
  from answers and completed lessons; **nothing new is stored** (an index `{createdBy, createdAt}`
  added on attempts).
- **Home**: the streak from the server; a **Today** row with the daily-goal ring (1, 2, 3 or 5
  lessons, chosen in one tap; kept on the device for now) and XP today; a **Review** card listing due
  skills with Practise, which opens the lesson.
- **Player**: the streak flame in the top bar; the finish screen shows right-first-try, +XP for this
  visit, the streak, and the goal ("Daily goal met").
- **Voice** (same day): the player and reader ask for British English at 0.95×, and device voices are
  ranked calm British first (Microsoft Ryan/Thomas natural, Google UK English Male, Arthur, Daniel,
  Oliver), never Apple's novelty voices.
- Checked: endpoint against dev, the rules on edge cases (IST midnight, a missed day, month end), Home
  and a whole lesson to the finish screen in a browser.

Not built: leagues (adults only, needs a scheduled job; D3 said later), reminder emails, the goal
stored per learner on the server. Review can only be seen a day after practising.

## 15. Phase G started — Quantitative Aptitude 1 converted (2026-12-28, dev draft)

Manish chose: QA1 first; a **new draft course in dev** beside the old one; **split** each long lesson
into short ones. Draft `6b329caf24e37c186f5c6eca` (slug `…-v2`, unpublished): 10 levels (one per
topic, Revision last), 43 lessons of 10–12 screens (495 screens, 392 questions), and per level a
"level check" module holding the topic's **existing** Easy/Medium/Hard quizzes (29, reused by id, so
their F-number citations still match: every lesson keeps the source's F-numbers). Same standards,
subjects, cover and free plan as the original. Workspace `.course-agent/work/qa1-v2/` (export.mjs
from dev, BRIEF.md, validate.mjs on the shared checks, build.mjs; ids in state.json).

Written by five writers from the exported source; two independent reviews found no mathematical
errors beyond one false option note, fixed with a handful of range and wording fixes.

PUBLISHED in dev 2026-12-28 on his say-so; the old course is still published too. Next, on his word: unpublish the old course (learners' completions stay on
the old course's items), then move it to production with the `course-transfer` agent.

## 16. Built — course Notes (2026-12-28, uncommitted)

Every `::: concept` card in a course (formula, idea, Key point) collected on one page, so a learner
can revise all of it in a couple of minutes before a test. Derived from the lessons on read, never
authored or stored separately: edit a lesson and its notes change with it. QA1 v2 has 146 cards
(43 Key points), Fractions 41.

- **Data:** `listConceptBlocks(doc)` in shared; `GET course/notes/:courseId` (LEARN, enrolled)
  returns only the cards — level, theme, lesson name and id, title, body — not 43 lesson bodies.
- **Notes page** `/courses/<slug>/notes`: one section per level, lesson by lesson, cards in lesson
  order; a level jump bar; each card links back to its lesson; print as an A4 sheet via
  `@repo/ui/print`.
- **Entry points:** a Notes button on the course page; "Revise this level (N cards)" on a level
  check before its quiz starts, opening the notes at that level; the revision level opens all of it.
- Open: shown during a test? whole course or only levels reached? learner's own starred/written
  notes now or later?
- **In the test-paper module** (Manish, same day): beside each paper's card (`TestPaperItem` /
  `TestPaperCard`), a "Formulas for this test" panel with that topic's cards, open by default,
  above Start and Practice. The topic is the paper's own module's lessons, else the lessons of the
  same level (`week`), so it works for old day-based courses (lesson + papers in one module) and
  the new level checks. Practice mode may keep the notes open beside the questions; a timed test
  does not.
- **Built** as proposed, with Manish's choices: notes grouped under each lesson (lesson name + Open
  lesson), whole course visible, test-paper panel open by default and foldable, notes in Practice
  (right-hand drawer) but not in a timed Attempt, learners' own notes later. Code: shared
  `notes.util.ts` (`listConceptCards`, `richTextOfCards`, `ILessonNotes`); server
  `GET course/course/notes/:courseId` (`CourseService.getCourseNotes`, enrolled only); learning
  `stores/notes.store.ts`, `modules/notes/` (`CourseNotes` page at `/courses/<id>/notes`,
  `TopicNotes` panel in `TestPaperItem`, `NoteLessons`), `NotesPrint` (`print?notes=1`), Notes
  buttons on the course page, in the lesson view's Print menu and in the practice header. Checked
  in a browser on QA1 v2: 10 levels / 43 lessons / 146 cards, panel 14 cards for HCF and LCM,
  practice drawer, printout. Old day-based courses work too (old QA1: 83 cards).
- **Changed 2026-12-29 (Manish):** notes are **not** in test papers any more (no panel above
  Start/Practice, no practice drawer). Instead: a **Notes tab** in the course panel (Contents ·
  Tests · Notes · Live · Doubts · Discussion; icons dropped in the learning pane so six fit at
  390/1024/1280 px), and **Module notes** at the end of the reading (full-lesson view, and the topic
  reader's last topic): the module's lessons' cards under their names. The Notes page, print and
  course-page button stay. Code: `NotesLevels` + `useCourseNotes`, `CourseNotesPanel`, `ModuleNotes`
  (from loaded lessons, no request), `ViewTextContent.footer`.
- **Changed again 2026-12-29 (Manish, "its own last page"):** module notes are no longer appended
  under the lesson. Topic reader: a **Module notes** page of its own after the last topic (13/13),
  only on the module's last lesson that has cards, never in the player. Full lesson: the lesson ends
  at Wrap-up, then a **Module notes (N)** button opens them in a side panel. Code: `ILessonPage`
  kind `notes`, `getModuleNotesPage` (lesson-pages.ts), `useLessonReader` adds it in READER mode,
  `ModuleNotesView` / `ModuleNotesButton`.
- **Changed 2026-12-29 (Manish):** no Notes tab; the tab bar is back exactly as it was (five tabs,
  icons). Notes live **inside Contents**: a **Course notes** row styled as a module at the top of the list,
  which opens the whole course's notes in the content area like a lesson (Open as page / Print;
  picking any lesson or test returns; `selector.isCourseNotesOpen`), and a **Module notes** row as the last item of each
  module with cards, opening that module's notes in a side panel. `ContentsNotes.tsx`
  (`CourseNotesRow`, `CourseNotesContent`, `ModuleNotesRow`, both learning view only). The reader's notes page and the
  full view's button stay.
- **2026-12-29:** the per-module "Module notes" row in Contents removed at Manish's request; only the Course notes row remains there.
- **2026-12-29:** the Course notes row also tops the **Tests** tab (same row, opens the notes in the content area).
- **2026-12-29:** "Course notes" renamed **Quick revision** everywhere a learner sees it (Contents/Tests row, heading, Notes page title, course-page button, Print menu, printout). Code names and the /notes route unchanged.
- **Player, 2026-12-29 (Manish):** ~~every lesson starts in Play~~, replaced 2026-12-31: Topics is
  the default, and the chosen view (closing the player chooses Topics) is kept in `lesson-view-mode`
  and applies to every lesson, next or previous. **Back** button beside
  Check/Continue (`PlayerActions`), and the progress strip's segments are buttons: any screen
  already reached can be reopened, ones not reached stay locked.
- **Quick revision one at a time, 2026-12-31:** the content area follows the lesson view: Topics shows
  one card with a level picker and pager (`RevisionReader`), Play runs a level at a time full screen
  (`RevisionPlayer`, on the shared `PlayerFrame`), Full is the old page. Reading only: no questions, no
  XP. Possible next step: hide part of a card, then "I knew it" / "Review again". `/notes` and the
  printout are unchanged.
- **Quick revision printout, 2026-12-29:** now has a cover (`PrintNotesCover` in @repo/ui/print: logo, "Quick revision · standards · subjects", course name, Levels/Lessons/Cards tiles, Made with Acadimic + print date), each level on its own page under `PrintDocHeader` ("Level 02 · Quick revision" / theme / Lessons, Cards), and the closing panel with the course link. The watermark was already there (print-only, from `PrintShell`).
- Quick revision printout: closing panel moved onto the last level's page (was a sheet of its own, leaving a gap / near-empty last page). The course printout still closes on a separate sheet.

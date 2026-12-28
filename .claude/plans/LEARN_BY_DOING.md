# Learn by doing: Brilliant-style lessons, practice and progress

Plan, 2026-12-28. Manish asked for a detailed plan to bring most of brilliant.org's academic features to
this platform. He said kids' courses, all other courses, and the way content is presented should follow
Brilliant's lessons, and he wants voice support so learners understand faster. **Status: plan agreed 2026-12-28; phases 1 and 2 being built.**

**Manish's answers (2026-12-28):** build phases 1 and 2 now. **No gate**: the 2026-10-16 rule stands,
so Continue is always available and §3a rule 2 is dropped. XP, daily goal and streak come in phase 4. Voice: all four
layers of §9; layers 1, 3 and 4 go into phases 1–2, and layer 2's recording step goes into phase 3 with the authoring
work (the player already plays a stored narration when a screen has one).

Sources: brilliant.org (home page, `llms.txt`, "How Brilliant teaches math", the K–5 practice library), and
a screen-by-screen walk-through of the iOS app on screensdesign.com. Where a claim below comes from a
review site and not from Brilliant itself, it says so.

---

## 1. What Brilliant actually does

| Area | Brilliant | Source |
| --- | --- | --- |
| **Lesson** | 5–15 minutes, a short run of screens. Each screen asks the learner to **do** something: drag a tangent, rearrange pieces, move a slider, predict, then answer. | how-brilliant-teaches-math |
| **Question first** | "Asks a question before presenting a procedure. That first attempt gives the explanation a purpose." | same |
| **Feedback** | Immediate, while the reasoning is still on screen. A wrong answer gets an explanation that is itself **interactive**, and the learner may revise. | same; app walk-through |
| **Visual models** | Manipulable diagrams, graphs that answer to the equation, balance scales for variables, ten frames, number lines, base-ten blocks, dice. | same; K–5 library |
| **Checks** | A **skill check** at the end of each concept; a **unit check** covering the unit plus the earlier material it builds on. | same |
| **Learning science** | Retrieval, spacing (coming back across sessions), interleaving (mixed problem types), feedback. | same |
| **Practice** | Personalised practice aimed at where the learner struggled; the same problem again with new numbers. | llms.txt |
| **Placement** | A diagnostic at signup uses real problems, not self-rating, and recommends a path. Unit checks find prerequisite gaps. | llms.txt; app walk-through |
| **Paths** | Courses grouped into ordered learning paths (Foundational Math, … Calculus; Python; AI). Grade bands from Class 4 up; a separate free K–5 practice library. | llms.txt |
| **Tutor ("Koji")** | Guides step by step without giving the answer: asks a guiding question, highlights part of a diagram, splits the problem, explains another way. Learners can upload homework. Usage is limited on the free tier. | home page; llms.txt |
| **Motivation** | XP counter and an animated finish screen ("115 XP"), daily streak, daily goal, weekly leagues of about 30 players. | app walk-through; review sites |
| **Parents / teachers** | A parent dashboard showing activity, practice, topic, skill and tutor use; a classroom programme. | llms.txt |
| **Plans** | Free tier with daily limits, limited tutor and ads; Premium monthly or yearly with a 7-day trial; gifting. | llms.txt; app walk-through |
| **Apps** | Web, iOS, Android, progress synced, some offline use. | llms.txt |

## 2. What we already have

The full inventory is in the 2026-12-28 survey; this is the part that matters here.

- **Content is rich interaction already.** There are ten activity fences: reveal, check, soundboard, cards,
  say, steps, picture, soundmap, sentence and concept. There are 21 kids `play` kinds on `PlayStage`, with Mithu,
  sounds and Kokoro audio. Python and JavaScript run in the browser. There are 3D graphs, 3D scenes, drawn
  figures and spoken text (`content/speech`).
- **Lessons are read topic by topic** (`TOPIC_READER.md`): one `##` heading is one screen, with Prev
  and Next.
- **Kids' courses are already a map** (`KIDS_CONTENT.md` §9–10): islands, replayable games, stars.
- **Progress is a yes/no flag per item.** `CompletedModule` stores only `isCompleted` and `isSkipped`.
  Test papers store full attempts in `TestPaperResult`, but **in-lesson answers are never saved**.
- **There is no XP, no league, no daily goal, no reminder and no stored streak.** The streak on `/activity`
  is calculated in the browser.
- **Nothing adapts.** There is no placement, mastery, review queue or recommendation. Questions do carry
  level, chapter and tag metadata.
- **Payments are one-off Razorpay orders.** There are no subscriptions.
- **No model is called at runtime.** The tutor is planned in `AI_TUTOR.md` and is not built.

**So the gap is not content richness.** It is four things:
1. the **lesson's shape**: a reading page with activities in it, instead of a run of problems;
2. **memory**: nothing records how a learner did inside a lesson;
3. **what happens next**: there are no checks, no review and no placement;
4. **reasons to come back**: no XP, streak, goal or reminder.

## 3. The lesson, re-shaped (all courses)

### 3a. The screen is the unit

A Brilliant-style lesson is a **run of 8–15 screens**, and each one is one of:

| Screen | What is on it | Our blocks today |
| --- | --- | --- |
| **Try** (opens a topic) | A question or prediction **before** any explanation, around a picture or a manipulable figure | `check`, `play`, graph, scene, code |
| **Explore** | Something to move, with the result changing live: slider, drag, toggle | graph (partly), scene, **new `explore` kinds (§4)** |
| **Idea** | The rule in one or two lines, drawn | `concept` |
| **Practice** | One problem, with the answer checked and an explanation (and a hint) | `check`, `play`, **new kinds** |
| **Skill check** | 3–5 mixed problems at the end, recorded | **new** (§5) |

So the reader keeps the **topic reader's one-screen-per-`##`**, and adds three rules:

1. **Every screen ends in an interaction.** A screen that is only text is an authoring defect. The
   import check flags it, the same way it flags a missing alt text today.
2. ~~**Continue appears after the screen's interaction is done.**~~ *Dropped 2026-12-28: no gate.* This is Brilliant's main mechanic and
   it **reverses the 2026-10-16 "no gate" decision** (§11 D1). The proposal is a soft gate: Continue
   is disabled until the learner answers; "Skip" stays available in small type; a wrong answer still
   lets them continue after seeing the explanation.
3. **A wrong answer gets an explanation the learner can act on.** `check` gains `why` per option
   (what that wrong choice shows about the learner's thinking), an optional `hint` shown before the
   answer, and an `explain` that can hold a block (a figure, a slider, steps), not only text.

### 3b. The reader

A **lesson player** in the learning app, separate from the full-page view and close to `PlayStage`:

- full-width screens, one at a time, a **progress bar** across the top, a big **Continue** button;
- a feedback drawer that slides up after an answer: green for right, amber for "not quite" with the
  `why`, and a **"Show me"** button for the interactive explanation;
- a **finish screen**: accuracy, XP earned (if D2 is yes), streak, and "Practice the ones you missed";
- it runs inside the existing `Layout`, and the old full view stays for print, teachers and long reading.

The storage does not change: a lesson stays one `IRichText` document, each screen is a `##` topic,
and the topic reader's split is reused. **No new collection, no content migration.**

### 3c. Stable block ids (a prerequisite for everything below)

To record an answer, every interactive block needs an id that survives edits. Add an `id` attribute
(a short random string) to the activity and `play` nodes, filled in on insert, on Markdown import and by
`repairRichText` for existing documents. This must be done in the shared schema before §5.

## 4. New interactive kinds for readers (Class III and up)

These are the "manipulable visual" problems Brilliant is known for. Most kids' `play` kinds have an
older twin, so **one engine with two skins** (`kids` and `standard`) beats two sets of components:

| Kind | The learner… | Kids twin | Subjects |
| --- | --- | --- | --- |
| `numberline` | drags a point or a jump to a value | `hops` | fractions, integers, inequalities |
| `slider` | moves a parameter; a figure, graph or value updates; then answers about it | — | functions, physics, probability |
| `balance` | puts weights or `x` boxes on a scale until it balances | `tower`, balance | equations, variables |
| `blocks` | builds a number from base-ten blocks or a fraction from strips | `tenframe`, `bus` | place value, fractions |
| `arrange` | drags pieces into an order or a picture (proof steps, tangram, sentence) | `order`, `train` | geometry, logic, grammar |
| `plot` | taps or drags points on a grid; checked against a rule | — | coordinates, lines |
| `input` | types a number or an expression (MathLive), with tolerance and equivalent forms | `fill` | everything |
| `predict` | says what code prints, or what happens next, before running it | — | Python, JavaScript, science |
| `sim` | starts or stops a small simulation (coin flips, a pendulum, a queue) and reads the result | — | probability, physics, CS |

Each kind has: a spec shape in `packages/shared` (beside `play.interface.ts`); **parameter ranges**
(`a: [2, 9]`), so practice gets new numbers every time, as the kids' kinds already do; an answer
checker that is a **pure function in shared**, so the reader and server grade the same way; a
component in `packages/ui/src/content/`; Markdown both ways; and a rule in the AI prompts.

Build `input`, `numberline`, `slider` and `balance` first. They cover most of school maths, and `slider`
reuses the graph engine.

## 5. Memory: attempts, skills and mastery

### 5a. Attempts

A new server module `attempt` (one collection, org-scoped like every other):

```
{ user, course, material, blockId, kind, skill[], correct, tries, hintUsed, timeMs, params, at }
```

- The reader posts an attempt when a block is answered (batched, sent on Continue and on leaving).
- The checker in shared grades it again on the server, so a client cannot fake a result (as test-paper
  marking already works).
- Indexes: `{user, course, at}` for the learner's history and `{user, skill}` for mastery (see the
  `index-with-mongodb` skill). Consider a TTL of 18 months on raw attempts.

### 5b. Skills

- A **skill** is a short tag on a block or question (`fractions.compare`, `py.loops.for`). It is
  course-scoped and declared in the course outline (which already has outcomes and topics).
- Questions already carry `tag` and `chapter`, so they map to skills without a schema change.
- The AI prompts and the course agent tag every block with its skill. The import check refuses a
  practice block without one.

### 5c. Mastery

Keep the rule simple, not a full Bayesian model:

- per learner and skill, a score from the last 5 attempts, weighted to recent ones, with first-try
  correct counting more than a retry and a used hint counting less;
- four states: **new → learning → practised → mastered**;
- it is stored on a small `skill-state` row per learner and skill, updated as attempts arrive, so
  reads are cheap.

## 6. What happens next: checks, practice, review, placement

| Feature | How it works here |
| --- | --- |
| **Skill check** (end of lesson) | The lesson's last screen: 3–5 problems drawn from the lesson's practice kinds with **new parameters**. It is recorded, but it never blocks completion. |
| **Unit check** (end of module/week) | A generated test paper per module: the module's skills plus the prerequisite skills they list. It reuses `TestPaperResult`, so the result screen, insights and question grid already work. |
| **Practice** (personalised) | "Practice" on the course page: 10 problems from skills in *learning* or *practised*, weakest first, **interleaved** across skills. Parameterised kinds make each one new. |
| **Review** (spacing) | A daily **Review** card on home: skills mastered 1, 3, 7, 21 or 60 days ago come back as 3–5 problems (a fixed schedule, Leitner-style). A miss drops the skill one state. |
| **Placement** | Optional, at enrolment on a long course or path: 8–12 adaptive problems across the course's skills. It marks the skills shown as mastered and suggests where to start. Lessons are not locked: it shows "Start at Module 4" with "or from the beginning". |

**Kids are excluded from checks and placement.** Their practice is replaying a game at level 2 or 3
(`KIDS_CONTENT.md` §3). Review for kids is "Play again" on a game Mithu suggests on the map.

## 7. Paths and the home screen

- **Learning paths**: an ordered list of courses with a title, a level band and a picture. Courses
  already have `prerequisites` and nested courses; a path is a small new entity (or a `course` with
  `format: path`, D5). Seed paths: Foundational Maths (Class III–V), Middle-school Maths, Python →
  JavaScript, Spanish A1 → C2, Sanskrit Beginner → Expert, Aptitude.
- **A signed-in home that is the learner's own**, above the existing marketing sections: Continue
  (exists), today's goal ring, streak, today's Review, "Practice your weakest skill", and the path
  progress. Signed-out visitors keep today's home.

## 8. Motivation (only if D2 and D3 are yes)

| Element | Rule |
| --- | --- |
| **XP** | 10 per lesson screen answered, +5 when right on the first try, 20 for a skill check, 50 for a unit check. Kept on the attempt rows and summed per day into a `daily-activity` row per learner. |
| **Daily goal** | The learner picks 1, 3 or 5 lessons a day (or 20/50/100 XP). A goal ring is shown on home and on the finish screen. |
| **Streak** | Stored on the server: one `daily-activity` row per learner per day in **the learner's timezone** (the request context already carries `timezone`). One **streak freeze** a week. This replaces the browser-only calculation on `/activity`. |
| **Leagues** | Weekly groups of about 30 learners with similar XP, top 7 promoted and bottom 5 relegated, built by a Monday job. **Adults only**: no leagues for under-18 accounts and none in kids' courses (D3). This needs a scheduled job, which the server does not have yet. |
| **Finish screen** | XP counting up, the streak flame, the goal ring filling, one sound. Short, then a big Continue. |
| **Kids** | Stickers and stars only, as `KIDS_CONTENT.md` already decided. No XP numbers, no leagues, no streak pressure. |
| **Reminders** | An evening email through SendGrid when the streak is at risk, which the learner can turn off. Push notifications wait for the mobile apps (`MOBILE_APPS.md`). |

## 9. Voice: learning by listening (Manish, 2026-12-28)

He wants voice support to help learners understand faster. The building blocks exist:
`content/speech/player.ts` (a device voice or a stored file, segments, rates), `PronouncedText`,
`ListeningBlock`, and Kokoro audio built at content time for kids (`tools/course-agent/tts/`,
`PRONUNCIATION.md` §7). Four layers, cheapest first:

1. **Read this screen aloud** (all courses). A speaker button on every lesson screen reads its text in
   order: the heading, the paragraphs, the question and then the options. Maths is spoken from
   LaTeX (a small LaTeX-to-speech converter in shared, e.g. `\frac{3}{4}` → "three quarters"). Code
   is announced, not read. The words light up as they are spoken (the per-segment highlighting
   already exists). It uses the device voice live, with 1×, 0.85× and 1.25× speeds.
2. **Narrated lessons** (built at content time, like the kids' audio). The course agent records each
   screen's narration with Kokoro (English) or Indic Parler (Hindi, Sanskrit) and stores it under the
   org's `audio/` folder. The node holds the address, and the device voice is the fallback. This gives
   a natural voice at no running cost, which is why the earlier plan chose free offline TTS.
3. **Auto-play mode** (a "Listen" toggle on the lesson player): each screen narrates itself, the
   figure's highlighted part follows the narration (cues per sentence), and it pauses at each
   interaction. This is the "explain it to me" mode, nearest to a teacher talking over a board.
4. **Voice answers and voice questions** (later). The learner says an answer, using the browser's
   speech recognition where it exists (Chrome, Edge, Safari), as `say` blocks already do. Asking the
   tutor by voice belongs to the tutor (§10) and waits for it.

Layers 1 and 3 are client work only. Layer 2 is content-build work. Layer 4 is deferred.

## 10. Tutor ("Ask for help")

This is Brilliant's Koji. It is already planned in `AI_TUTOR.md`: an open-weight model served by us,
because learners include minors; hint before answer; threads stored where teachers can read them.
What this plan adds is **where it shows up**: a "Help" button in the feedback drawer of a wrong answer,
which opens the tutor with the screen, the block spec, the learner's answer and the skill as context.
Its first move is always a guiding question, not the answer. **It is not part of the first build**, because it
depends on that plan's hosting decision.

## 11. Decisions for Manish

- **D1. Soft gate on Continue.** Reverses the 2026-10-16 "no gate" rule for the new lesson player.
  *Recommended: yes, with Skip kept.*
- **D2. XP, daily goal, server-side streak** for readers. Reverses "no game layer" (2026-10-16) for
  readers, as the stickers already did for kids. *Recommended: yes.*
- **D3. Leagues.** Adults only, and they need a scheduled job. *Recommended: later (phase 5), not first.*
- **D4. Free tier and subscriptions** (Brilliant's model: daily limits, Premium, a trial). This needs
  Razorpay Subscriptions instead of one-off orders, and is a business decision. *Recommended: separate
  plan; out of this one.*
- **D5. Paths** as a new small entity or as a course format. *Recommended: a course with `format: path`
  and nested courses, which already exist.*
- **D6. Voice.** Layer 1 (read aloud) in phase 1; layer 2 (Kokoro narration) for which courses first?
  *Recommended: Python Beginners and Spanish A1.*
- **D7. Converting existing courses.** Rewrite one course into the new shape as the pilot before
  touching the rest. *Recommended: a maths course (Class IV or V fractions), since Brilliant's
  strength is maths and our maths lessons are the least interactive.*

## 12. Order of work: prototype first

`KIDS_CONTENT.md` learnt this the hard way: no content at scale until one unit has been tried.

| Phase | Build | Done when |
| --- | --- | --- |
| **1. Player + one lesson** | Block ids (§3c); lesson player with progress bar, gate, feedback drawer and finish screen (§3b); `check` gains `hint` and per-option `why`; `input` and `numberline` kinds; read-aloud (§9 layer 1); one pilot lesson rewritten | Manish plays the pilot lesson on a phone and a laptop and says it feels like Brilliant |
| **2. Memory** | `attempt` module, shared checkers graded on the server, skills on blocks, `skill-state`, skill check at the end of a lesson | Attempts appear in dev, and mastery moves when they are right or wrong |
| **3. Kinds + authoring** | `slider`, `balance`, `blocks`, `arrange`, `plot`, `predict`; LESSON_DESIGN.md §1 rewritten to the screen types of §3a; the prompts and course agent follow it; the import check flags text-only screens and untagged practice | The course agent writes a whole module in the new shape that passes the check |
| **4. Next steps** | Practice, Review, unit checks, signed-in home, server-side streak, XP and daily goal, finish screen, reminder emails | A learner who returns the next day sees Review and a streak |
| **5. Paths + placement + leagues** | Paths, placement, leagues (if D3), a Monday job, a parent view of skills | — |
| **6. Voice narration + tutor** | Kokoro narration with auto-play (§9 layers 2–3); tutor hooks once `AI_TUTOR.md` is built | — |
| **Kids track (parallel)** | Continue `KIDS_CONTENT.md` §7: levels, grown-up corner, sticker book; adopt the shared kinds' engine where a twin exists | — |

Content conversion (Spanish, Sanskrit, Python, aptitude, primary) follows phase 3, one course at a
time, each checked in the browser before the next.

## 13. Not in this plan

Ads, gifting, homework upload, classroom accounts, offline mode, Common Core mapping (we follow
NCERT/CBSE through standards and subjects), and a K–5 practice library open without sign-in (worth a
separate look, since it is free marketing).

## 14. Built — phases 1 and 2 (2026-12-28, uncommitted)

- **Problem blocks** (§4): `input` and `numberline` kinds; `IProblem` in shared, `parseProblem`,
  `gradeProblem` (one grader for reader and server), parameter ranges with **New numbers**, `hint`,
  `why`, per-answer `mistakes`; a ` ```problem ` fence both ways; `ProblemCard` in the reader; the
  editor shows the card and edits its JSON. Typed answers can be **spoken** (browser recognition,
  number words → digits).
- **Check** (§3a rule 3): `skill` and `hint` on the fence line, per-option feedback after ` :: `,
  a Hint button, and the option's note on a wrong pick. Kept by the editor and Markdown.
- **Block ids** (§3c), differently from planned: no stored attribute; `listAnswerableBlocks` hashes
  each block's question, so no migration and no editor change. A changed question is a new id.
- **Attempts** (§5a): server module `attempt` — `POST attempt/record`, `GET attempt/course/:id`,
  `GET attempt/mastery/:id`, all learn-only under `VIEW_MATERIAL`. Graded on the server through
  `CourseService.getCourseLesson` (course visible and open, module holds the lesson), idempotent on
  the client `_id`. Checked against dev with the test learner: graded rows, resend adds nothing, a
  made-up option is 400, a wrong course 404.
- **Mastery** (§5c): `computeMastery` in shared, **computed on read** from first tries rather than
  kept in a `skill-state` row — simpler, and fast enough at one learner × one course.
- **Reader**: every lesson is wrapped in `LessonAnswers`, which queues tries in `attempt.store` and
  sends them a few seconds later, on leaving the lesson, or when the tab hides. The last topic shows a
  **summary strip** (right first time, skill levels, "Try the one you missed") instead of a finish
  screen, since there is no gate.
- **Voice** (§9): **Read aloud** (layer 1) and **Listen** (layer 3) on every topic, with speed and
  the line being read; **speak answers** (layer 4) on typed problems. `speechLinesOf` and
  `latexToSpeech` in shared.

Not yet: the end-of-lesson **skill check** as its own generated set (the summary links back to the
missed question and New numbers covers practice); **narrated lessons** (layer 2's recording step,
phase 3); a **pilot lesson** written with problem blocks; a browser walk-through; the AI prompts
and `LESSON_DESIGN.md` teaching writers the new blocks (phase 3).

### Review and end-to-end check (2026-12-28)

A review of the phase 1–2 code found no security holes and these defects, all fixed:

- Listen mode could turn the page after an interrupted reading. `playSpeechToEnd` now says how a
  reading ended, and only a finished one turns the page.
- Answers were dropped on a failed send. They are now retried (up to 3 sends), split into batches
  of 100 or fewer, and clamped to the server's limits; the tab-hide send uses a keepalive request.
- A typed sum (`17*23`) was marked right. Answers must be a plain number or one fraction, and
  `1,000,000` is read correctly.
- "Again" on a check, and a hint opened then closed, counted as fresh first tries. Tries now count
  across "Again", and a hint once seen stays counted.
- Number line: Home/End keys, `aria-valuetext`, the page scrolls when a swipe starts on the line,
  and a step must divide the line evenly. Read aloud now includes a concept's title.

Checked in a browser against dev with a demo course, "Learn-by-doing demo (dev)": course
`6b32487ae79b5de0df2da973`, lesson `6b32487a6b5207502113e3e4`, free plan; the test learner is
enrolled.

- **Learner, desktop and phone:** check hint and per-option note, number line wrong then right,
  typed problem with a known mistake then right, New numbers, microphone shown, the summary and
  skill chips (also after a reload), "Try the one you missed", Read aloud, Listen reading and
  turning a topic then stopping at a question.
- **Teacher:** the edit dialog shows the problem cards and option-note field; a bad problem edit is
  refused; a good one saves; skill, hint and option notes survive the save; block ids unchanged.

Known limits: voice is English (no course or lesson language field exists); a ` :: ` inside an
option's own text is read as the start of its note; Read aloud speaks a problem's first numbers,
not the ones drawn by New numbers.

### Kids shelved (Manish, 2026-12-28)

Kids' courses are not being built for now ("we'll think later"). Removed the same day: the dev
courses Mithu's Maths Games and Class 1 Maths (soft-deleted), and all the uncommitted kids' code:
play blocks, the Mithu stage, the play map, the kids layout, `CourseFormat`, the play animations and
§0 of LESSON_DESIGN. The kids rows in this plan (§6, §8, §12) no longer apply. The general speech
fix (a stopped audio file now ends its wait) and `kokoro_tts.py` (for narrated lessons) were kept.
The next plan, for readers, is `BRILLIANT_COURSES.md`.

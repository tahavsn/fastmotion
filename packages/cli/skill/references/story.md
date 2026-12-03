# Story, copy and storyboard

## brief.md format

```markdown
# Brief

- Product: <name>, <what it is in one plain sentence>
- Audience: <who, in what situation>
- Promise (one line, ≤ 7 words): <e.g. "Your inbox, sorted.">
- Tension (what hurts today): <e.g. "Email arrives from everywhere, all day.">
- Moments to show (2–4, each an action you can see):
  1. <user types "Sort everything from this week" and clicks Sort>
  2. <tags land on every email, newest first>
  3. <the hours saved this week>
- Proof / payoff: <a number, a result, a social proof line>
- Call to action: <URL, store badges, platforms>
- Formats: landscape + vertical | vertical only | …
- Length: <20–30s launch | 10–15s social>
- Music: <file in assets/ | placeholder beat>
- Brand: fonts <…>, colors <…>, logo <path>, tone <calm/bold/playful>
- Source: <repo path / URL / screenshots used>
- Assumptions: <anything you decided without asking>
```

Fill it from the product's code, site and docs **before** asking the user. Ask only for what you couldn't find, in one message, with defaults.

## Structures

Pick one and adapt it. Times assume 120 BPM, where 2 beats = 1 second.

### Launch (20–30s): the default

| Part | Beats | What happens |
|---|---|---|
| Hook | 4–6 | The tension, felt in 2–3 seconds. Chaos, a question, a bold claim. No logo yet. |
| Reveal | 4 | The product's name and the one-line promise. |
| Moment ×2–4 | 6–10 each | One action in the product, then its visible result. The camera and cursor do the explaining. |
| Widen | 4–6 | Who it's for, a number, or the scale ("Built for sales / support / everyone"). |
| End card | 6–8 | Logo, promise, platforms or badges, URL. Builds in stages, then rests. |

### Feature drop (10–15s)

The problem in one line (2–3 beats) → the feature in action, one deep moment (8–12 beats, with a camera push to the detail) → the result (2–4 beats) → logo and URL (4 beats).

### AI assistant (20–30s), the Notion AI shape

1. A capabilities hook with `WordSwap`: "One AI to [ask / find / summarize / do it all.]"
2. The user types the request.
3. The assistant works: `Thinking`, then a `StatusCycle` ("Scanning Notion… Slack… Drive…"), with the mascot or `Orb` on a solid panel (`SplitPanel`).
4. The answer streams in (`StreamText`).
5. One or two more asks, with faster cuts.
6. End card.

### Social clip (9:16, 8–15s)

Text and motion in the **first second** (no slow fade-in). Then one moment, a punchline, and the logo. Design it vertical-first, with type ≥ 0.05 unit.

## Hooks that work

| Hook | Shape | Seen in |
|---|---|---|
| Chaos → order | Many items pop in fast (`ScatterGather`), then get pulled into the logo | Peko ("15 different platforms"), the Blitztask notifications |
| The typed question | A prompt types itself; the product answers | Google Vids, the SaaS UI demo |
| Word by word | Single words on the beat: "One. Endless. Endless creativity." | Apple Creator Studio |
| One word swaps | A fixed sentence, one word cycling | Notion AI |
| The number | A huge counter, then what it means | |
| Before → after | The same screen, messy then clean | |

## Moments: action → result

Every moment is one sentence of the form *"user does X, and Y visibly happens."* If you can't say what moves on screen, it isn't a moment yet.

| Weak (feature) | Strong (moment) |
|---|---|
| "AI-powered sorting" | They type "sort this week", click Sort, and tags land on every row |
| "Smart calendar" | Three tasks fly into the free gaps of tomorrow |
| "Insights" | 1.0× counts up to 1.4×, and the bars grow |
| "Collaboration" | A teammate's cursor appears, leaves a comment, and the toast pops |

## On-screen copy

- **2–7 words per headline.** End with a full stop for punch ("Just ask."). Use the second person, present tense, and concrete nouns from the product.
- Use `*accent*` on the one word that carries the scene (`"Sorted *before you look.*"`). Accent at most one phrase per headline.
- **The UI does the explaining.** Real UI copy (button labels, rows, messages) is more convincing than captions. Use the product's real copy, or realistic sample data with names, amounts and times.
- **Never** use: "Revolutionize", "Supercharge", "Unlock", "Seamless", "Next-generation", "AI-powered" as a headline, emoji in headlines, or exclamation marks.
- **Numbers** must be true or clearly illustrative. If unsure, ask, or phrase it as an example.
- **End card:** the promise again (or its twist), then the URL. Don't end on a question.

## storyboard.md format

```markdown
# Storyboard: <product>, <length>s @ <bpm> BPM (<total> beats), formats: landscape + vertical

| # | Scene | Beats | On screen | Motion | Kit | In | Sound |
|---|---|---|---|---|---|---|---|
| 1 | hook | 0–6 | 6 emails, then the logo mark | cards pop every ½ beat, pulled into the mark on beat 4 | ScatterGather, Animate | — | pops, whoosh |
| 2 | reveal | 6–10 | "Meet *Relay.*" / "The inbox that sorts itself." | words on the beat | WordBuild ×2, MeshGradient | cut | — |
| 3 | ask | 10–20 | "Just *ask.*" + command box | typing, cursor clicks Sort (beat 5.5), camera leans in, toast | Typewriter, Camera, Cursor, Toast | blurScale | keys, click, pop |
| … | | | | | | | |
| 7 | end | 40–48 | logo, "Your inbox, *sorted.*", platforms, URL | builds in stages | EndCard | blurScale | — |

9:16 notes: <what changes in vertical: phone instead of browser, stacked layout, bigger type>
```

Check the storyboard before you build:

- Does every scene have one idea and a visible action?
- Does something new happen at least every 3 beats (1.5s at 120 BPM)?
- Does each scene end 1–2 beats after its last action, without hanging around?
- Is the total within ±10% of the target length?
- Is the hook under 3 seconds, and does the logo come no earlier than the reveal?

## Worked example: the `launch` template

A 24-second launch for "Relay", an inbox that sorts itself, at 120 BPM over 48 beats.

| # | Scene | Beats | On screen | Motion |
|---|---|---|---|---|
| 1 | hook | 0–6 | 6 email cards → logo mark | pop in every ½ beat; pulled into the mark at beat 4.2; mark pops at 5 |
| 2 | reveal | 6–10 | "Meet *Relay.*" / tagline | word per beat; tagline at 1.5 |
| 3 | ask | 10–20 | "Just *ask.*", command box | types from beat 1; cursor from 3.5; camera to the button at 4.5; click at 5.5; toast at 6 |
| 4 | sorted | 20–28 | inbox list, cropped big | tags land every ½ beat from beat 1; push onto the first row at beat 5 |
| 5 | numbers | 28–34 | "3.2h" / "back every week." | counts up over 2 beats |
| 6 | everyone | 34–40 | "Built for [sales / support / founders / everyone.]" | the word swaps every 1¼ beats |
| 7 | end | 40–48 | wordmark, "Your inbox, *sorted.*", platforms, URL | EndCard stages |

## How the reference films are built

These are what fastmotion was calibrated against, measured with `fastmotion analyze`.

- **Apple Creator Studio (35s).** Black background. Single words build into lines on the beat ("One → Endless → Endless creativity."). Each verb is acted out by its own effect ("Scrap it." falls into a trash can, "Upscale it." sharpens from pixels). UI appears in tiny bursts on devices. The end is app names and then the logo. Longest mid-video hold: 0.7s.
- **Notion AI (57s).** Off-white backgrounds and solid color panels. "One AI tool to [chip]" with the chip swapping. Real chat UI cropped large beside a mascot on blue. "Scanning Notion… Slack… Drive…", then the answer streams. Each capability gets its own color panel. Holds are always filled with typing or streaming.
- **Google Vids (87s).** Typed sentences ("Help me create a sales training video") turn into UI. A single button ("Creating…", "Play") is isolated huge. The camera pans across style pickers and timelines. The cursor drives everything. Cuts roughly every 1.2s; longest hold 0.6s.
- **Peko (56s).** Warm gradient. "Millions of businesses" blur-reveals letter by letter. "15 different platforms": logos fly in around the text (chaos), then a price table, then "Simpler. Everything in one place." Feature cards slide by in 3D. Logo end card.
- **LangEase (33s).** Light, airy. Words in two weights ("Turn **Books**"). A folder icon flies in, a 3D tunnel of devices, a progress bar to 93/100 → "Done" with a check and confetti. UI cards float in 3D tilt. The end is "Translate. Dub. Distribute." and the logo. Constant motion: 9% of the runtime in holds.
- **SaaS UI animation (21s).** "Turn your ideas / into apps / with intelligence" across three backgrounds in 3 seconds. A prompt box types, a giant "Generate" button gets clicked, "Meet AI Builder" over a word texture, code scrolls, a checklist ticks ("Building backend ✓"), a "Your app is ready!" toast, 3D card carousel, URL end card.

# Handoff: Finalizing the IEOR 240 Report in Overleaf (for ChatGPT)

The task is to take the draft report in Overleaf to a submission-ready PDF. **Deadline: Wednesday, December 16, 2026, on Gradescope.** The report is in English. Communication with the project owner was in Chinese during the original editing round.

Read this document in full first. Section 3 lists content to preserve, along with the reasons. If any rationale seems incorrect, consult the project owner before making changes.

---

## 1. Project background

We use real Bay Wheels bike-share trip records from September–November 2026 to study overnight rebalancing across 166 East Bay stations. Each night, the operator decides how many bikes to move between stations to minimize moving costs plus lost trips the following day. The course method is a deterministic min-cost flow LP (EV), and the non-class method is two-stage stochastic programming solved by Sample Average Approximation (SAA). We replay actual trips chronologically over the last 28 days of November and compare four policies. The main finding is that SAA saves $30 per day (12%) relative to EV, with a larger advantage as lost trips become more costly.

## 2. Status at the time of the handoff

| Item | Status |
| --- | --- |
| Draft | Completed; drafted by Claude, polished by Gemini, reviewed and corrected by Claude |
| Files | `report/overleaf_upload.zip` (`main.tex` and seven PNGs in `figures/`) |
| Compilation | pdfLaTeX, no errors, 11 pages: about 6.5 pages of main text, references on pages 7–8, and four appendix pages |
| Preview | `report/draft_preview.pdf` |
| Remaining TODOs | Three red `\todo{}` placeholders: group member names, video link, and code link |
| Code and results | Local project folder maintained by Codex; all numbers come from CSVs in `results/` |

## 3. Content to preserve and why

| Preserve | Reason |
| --- | --- |
| **All numerical results** (dollars, percentages, bike counts, days, variables, runtimes) | Every number was checked against `results/RUN_LOG.md` and the CSVs. Gemini previously changed "92 days" to "91 days." Request a rerun from Codex for new numbers instead of estimating. |
| **Four numbered equations** (L/U definitions, EV model, true objective, SAA extensive form) | They correspond to `model.py`. A clear formulation is the first grading criterion. |
| **Integrality statement**: equivalent to a min-cost flow problem with integer data, so the LP has an integer optimum | The equivalence was established, but total unimodularity of the original constraint matrix was never proved. Gemini previously wrote "total unimodularity guarantees"; the wording was corrected because it could not be defended to the TA. |
| **L/U lost-trip counts are approximate** (exact only for stations that can run empty alone) | In the replay, bikes remain at their origin when a destination is full, and failed pickups cancel returns at other stations. The approximation is also why evaluation uses replay instead of the model objective. |
| **The oracle is not a lower bound** | At B=10, the oracle costs $7.66 per day more than SAA. Without this qualification, readers could mistake EVPI for a rigorous bound. |
| **The counterexample at B=25, where SAA costs $13.96 more than EV** | Grading rewards an honest discussion of which method performs better and why. Keep the counterexample and explain it. |
| **SAA as the non-class method** | The course requires a method not covered in class. SAA is the main way the project meets this criterion. The dual simplex vs. interior-point solver comparison is the second non-class comparison and should be retained. |
| **Figure numbering and placement**: Figures 1–3 in the main text and A1–A4 in the appendix | The main text contains the three figures that best support the argument, to keep it around six pages (appendix excluded). |
| **References** | All six references are real and their information was checked. Do not add unverified or unread citations. |

## 4. Task list (in order)

### Task 1: Create the Overleaf project and compile

- New Project → Upload Project → upload `overleaf_upload.zip`.
- Select **pdfLaTeX**. Confirm zero errors, 11 pages, and all seven figures displayed.

### Task 2: Ask for the group size and decide whether to shorten the main text

- The assignment recommends approximately 3–4 main-text pages for small groups (3–4 people) and 5–6 for large groups (5–6 people). Although the instructor said the content matters more than page count, the original main text is about 6.5 pages and may be long for a small group.
- For a small group, shorten to roughly five pages in this priority order:
  1. Reduce the map description in Section 5.5 to one sentence since the map is in the appendix.
  2. Reduce the last paragraph of Section 5.4 (beginning "Two subtler patterns") to two sentences while retaining the oracle qualification.
  3. Condense the five limitations in Section 6 into one paragraph, with roughly half a sentence for each.
  4. Reduce the second paragraph of Section 1, which repeats the abstract.
- **Preserve** the L/U definitions in Section 2, the newsvendor explanation, Table 1, and Section 5.3 on the penalty (the most original finding).

### Task 3: Edit the prose

- The instructor states that writing quality is graded and AI-generated text should be substantially revised. Aim for natural writing instead of ornate phrasing.
- Avoid em dashes (—) and words such as "delve, crucial, notably, leverage, robust, seamlessly, it is worth noting."
- Use short sentences, one idea per sentence, and active voice ("we").
- Begin each section with its conclusion.
- List the edited paragraphs for the owner to have Claude cross-check the numerical results.

### Task 4: Fill the three TODOs

1. **Group member names:** ask the project owner.
2. **Video link:** group members record a 5–10 minute video based on the report and upload it to Box or Google Drive. Place the link in the `Video:` line below the title. **The assignment requires the link at the very top of the PDF.** Keep its position.
3. **Code link:** ask the owner which method to use.
   - Public GitHub repository: include code, README, `results/`, and `figures/`. Exclude raw trip files in `raw/` (Bay Wheels licensing restrictions and large file size); explain how to download them in README.
   - Alternatively, state in Appendix E that "code is attached as a ZIP on Gradescope."

### Task 5: Pre-submission checklist

- [ ] Search for TODO throughout the report: zero remaining placeholders (the `\todo` macro definition may remain).
- [ ] The top of the first page has a clickable video link that works in an incognito window.
- [ ] All referenced tables and figures exist: Table 1, Figures 1–3, Figures A1–A4.
- [ ] Key figures agree between the main text and abstract: $620.50 / $247.40 / $217.08 / $87.47, VSS $30.32, EVPI $129.61, 12.3%, and 21 of 28 days.
- [ ] All numerical claims agree with the data table in Section 5.
- [ ] Download the PDF and give it to the owner for Gradescope submission.

## 5. Key numerical results for cross-checking (source: `results/`)

| Item | Value | Source |
| --- | --- | --- |
| Trips / date range / days | 1,755,512; 2026-08-31 to 11-30; 92 days | prep_data output |
| East Bay stations / average capacity | 166 / 20.5 docks | prep_data output |
| Test period | 2026-11-03 to 11-30, 28 days | RUN_LOG Task 2 |
| Average daily cost: no moves / EV / SAA / oracle | $620.50 / $247.40 / $217.08 / $87.47 | summary_base.csv |
| Bikes moved per night: EV / SAA | 52.5 / 47.4 | summary_base.csv |
| Lost pickups per day: EV / SAA | 23.6 / 16.3 (−31%) | summary_base.csv |
| VSS / EVPI | $30.32 / $129.61 per day | summary_base.csv |
| K sweep (SAA): K=1 / 5 / 20 / 40 | $296.59 / $223.05 / $217.08 / $215.81 | exp_K.csv |
| VSS vs. p_e = 2 / 4 / 8 / 16 | $1.04 / $30.32 / $146.20 / $358.83 | exp_penalty.csv |
| Crew shadow price, EV: B=10 → 40 | $4.08 → $1.59 per bike | exp_B.csv |
| Crew shadow price, SAA: B=10 → 40 | $2.72 → $0.45 per bike | exp_B.csv |
| LP size (East Bay, K=20) | 20,092 variables, 6,807 constraints, approximately 0.03 seconds | bench_solvers.csv |
| Solver timing: East Bay K=40 / largest SF case | 0.04 s vs. 0.85 s / 0.32 s vs. 2.16 s | bench_solvers.csv |

## 6. When to consult the project owner

- A proposed change to numbers, equations, conclusions, or material explicitly marked for preservation.
- New experimental results or figures are required (the owner coordinates with Codex).
- Compilation errors unrelated to the edits.
- Uncertainty about whether a technical statement is valid.

# CODEX_TASKS_2.md — Round 2: Additional Experiments and Three Figure Revisions

Read `AGENTS.md` first. The first-round results have been reviewed and are generally sound. This round makes the three changes below. Append the work to `results/RUN_LOG.md` as before.

## 1. Rescan the crew-capacity grid B (Figure 4)

In the first round, only 45–55 bikes were moved per night. The capacity constraint never bound for B ≥ 100, leaving just two points in the right panel. Concentrate the grid in the range where the constraint binds:

- `B` ∈ {10, 20, 30, 40, 50, 60, 75, 100}; policies none, ev, saa, oracle; other parameters at defaults.
- Replace `results/exp_B.csv`, preserving the previous file as `exp_B_round1.csv`.
- Add `binding_share` to `exp_B.csv`: the fraction of nights with moves ≥ B − 0.5.

Revise `fig4_crew_capacity.png`:

- Left: average daily total cost vs. B for all four policies, unchanged.
- Right: `crew_shadow_price_binding` vs. B for **EV and SAA**, shown as two lines. Label each point with its `binding_share` (e.g., "100%", "43%"). Omit points with zero binding share.

## 2. Compare EV and SAA in the penalty figure (Figure 5)

The first-round data are sufficient; only the figure needs updating. EV's moving volume barely responds to the penalty, whereas SAA adjusts, so VSS increases with the penalty.

Revise `fig5_penalty.png` into two panels:

- Left: average daily bikes moved vs. p_e, with separate lines for EV and SAA.
- Right: VSS (EV total cost − SAA total cost, $/day) vs. p_e, with bars labeled by value.

Label the x-axis "Lost-pickup penalty p_e ($/trip; p_f = p_e / 2)".

## 3. Add geographic context to the rebalancing map (Figure 7)

- Remove the large empty area on the right (`bbox_inches="tight"` and tighter axis limits based on station locations).
- Color stations according to the night's SAA plan: stations sending bikes (surplus), stations receiving bikes (deficit), and other stations (gray). Use `results/sample_night_moves_saa.csv`.
- Label three landmarks using stations whose names in `stations.csv` contain "Downtown Berkeley BART", "MacArthur BART", and "12th St" (downtown Oakland; use the first match if several exist). Skip unmatched landmarks and record them in RUN_LOG.
- Include a legend explaining that arrow width represents the number of bikes moved, with two or three reference widths.

## 4. Rebuild the Overleaf upload package

The draft is in `report/main.tex` (its `\graphicspath` checks `figures/` and then `../figures/`). After updating the three figures:

```bash
cd report && rm -rf figures && mkdir figures && cp ../figures/*.png figures/ \
  && rm -f overleaf_upload.zip && zip -r overleaf_upload.zip main.tex figures && rm -rf figures
```

Do not modify the contents of `main.tex`.

## Completion criteria

- [ ] `exp_B.csv` uses the new grid and includes `crew_shadow_price_binding` and `binding_share`.
- [ ] Figures 4, 5, and 7 have been updated; the other figures are unchanged.
- [ ] RUN_LOG records the new B-sweep summary and the three figure revisions.
- [ ] `report/overleaf_upload.zip` has been rebuilt with the new figures.

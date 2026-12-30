# Intent-Bounded Deep Sleep

A research prototype for one question: **can an AI planner cut radio-site energy without breaching accessibility, if every sleep decision has to pass a separate deterministic verifier first?**

This is a **simulation**. The network is synthetic, the energy and capacity figures are stated assumptions, and nothing here is measured from a live operator network. Read the numbers as modelled, not measured.

## What runs

`index.html` is a self-contained page. Open it in a browser; no build step, no server, no API keys, no paid compute. `sim.js` is the same simulation core for the command line:

```
node sim.js
```

## The loop

1. **Intent interpreter** turns the operator's written policy into machine-checkable constraints (retained-capacity floor, emergency reserve).
2. **Forecaster** predicts per-cell, per-carrier load with an interval rather than a point.
3. **Planner** proposes a sleep depth per carrier: none, light, deep, capacity-off.
4. **Verifier** is a separate deterministic checker with no model in it. It replays the proposed state against the constraints and the latest forecast interval. It can refuse, and every refusal carries a machine-readable reason. In the UI the refused row shows the exact cell, carrier and the numbers that failed.
5. **Executor** applies only verified plans. A refused plan falls back one depth, never upward.

The verifier is deliberately not the planner. It shares no model, no weights and no scoring function with the planner; it only evaluates constraints.

## What the simulation shows

Seven simulated days, 12 cells, 3 carriers, 15-minute steps (672 decisions):

| Configuration | Energy vs always-on | Accessibility breaches |
| --- | --- | --- |
| Always on | baseline | 0 |
| Fixed night schedule | -15.5% | 0 |
| Planner + verifier gate | -43.4% | 0 |

175 of 672 plans (26%) were refused by the verifier and downgraded. That refusal rate is the point of the design: it shows the gate doing work rather than rubber-stamping the planner.

These numbers come from a coarse model with hand-set energy weights. They are not a forecast of savings in a real network. The claim the entry makes to the T Challenge is the conservative one: 20-30% in low-demand hours, to be tested in a simulator with real parameters.

## Limits, stated plainly

- No real traffic traces, no vendor energy curves, no operator data.
- Cells are homogeneous in behaviour apart from a bias term.
- Emergency attaches are a rare random event, not a modelled call flow.
- The verifier's constraint set is a simplification of an operator's real policy.

## Status

Prototype, 31 December 2026. Built for the Deutsche Telekom / T-Mobile US T Challenge 2027 entry "Intent-Bounded Deep Sleep".

# Intent-Bounded Deep Sleep — links

| What | Link |
| --- | --- |
| Live demo (runs in the browser, no install) | https://nandakishorbollineni.github.io/intent-bounded-sleep/ |
| Code repository | https://github.com/NandakishorBollineni/intent-bounded-sleep |
| One-page PDF | https://nandakishorbollineni.github.io/intent-bounded-sleep/Intent-Bounded-Deep-Sleep-onepager.pdf |
| Pitch deck, 10 slides (PDF) | https://nandakishorbollineni.github.io/intent-bounded-sleep/Intent-Bounded-Deep-Sleep-deck.pdf |
| Architecture diagram (PNG) | https://nandakishorbollineni.github.io/intent-bounded-sleep/architecture.png |
| Architecture diagram (SVG, editable) | https://nandakishorbollineni.github.io/intent-bounded-sleep/architecture.svg |
| Simulation core (node) | https://github.com/NandakishorBollineni/intent-bounded-sleep/blob/main/sim.js |
| T Challenge 2027 entry (submitted 31 Dec 2026) | https://apply.t-challenge.com/my-applications/5423/edit (sign-in required) |

Everything above is free to view and free to run. The demo is a static page: no server, no API key, no compute cost.

## The one-paragraph version

An AI planner proposes how deeply each carrier in a mobile network may sleep. A separate deterministic verifier, sharing no model, no weights and no scoring function with the planner, replays every proposal against the operator's stated intent and can refuse it with a reason code. Only verified plans reach the network, and any guardrail breach inside the observation window undoes the change automatically. The prototype runs a 12-cell, 3-carrier, 7-day simulation and shows 43.4% less energy than always-on with zero accessibility breaches, with 26% of plans refused by the verifier. Those figures are modelled, not measured.

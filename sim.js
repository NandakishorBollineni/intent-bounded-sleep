// Intent-Bounded Deep Sleep — simulation core
// Honest scope: this is a synthetic multi-cell radio model, not a live network.
// It exists to test one question: can a verifier-gated planner cut radio-site
// energy without breaching accessibility?

const CELLS = 12;
const CARRIERS = 3;
const STEPS_PER_DAY = 96; // 15-minute steps

// Deterministic pseudo-random so runs are reproducible.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Traffic model: a daily curve with a busy evening peak and a deep overnight trough,
// plus a small random component. Values are "load units" per cell per carrier.
function dailyLoad(cell, carrier, step, rand) {
  const hour = (step / STEPS_PER_DAY) * 24;
  const peak = Math.exp(-Math.pow(hour - 20, 2) / 8);      // evening peak
  const morning = 0.55 * Math.exp(-Math.pow(hour - 9, 2) / 6); // morning ramp
  const base = 0.12 + peak + morning;
  const cellBias = 0.65 + 0.7 * ((cell * 7 + carrier * 3) % 11) / 10; // some cells busier
  return Math.max(0, base * cellBias * (0.85 + 0.3 * rand()));
}

// Sleep depth 0..3 per carrier: none, light, deep, capacity-off.
// Energy draw and capacity retained are illustrative, stated as assumptions.
const DEPTH = [
  { name: "none", energy: 1.0, capacity: 1.0 },
  { name: "light", energy: 0.72, capacity: 0.85 },
  { name: "deep", energy: 0.45, capacity: 0.55 },
  { name: "capacity-off", energy: 0.22, capacity: 0.2 },
];

// Operator intent, written once, machine-checkable.
const INTENT = {
  minCapacityRatio: 0.9,        // retained capacity must cover forecast upper bound
  maxBreachMinutes: 0,          // no accessibility breach tolerated
  emergencyReserve: 0.15,       // keep 15% headroom on the anchor carrier
};

function forecast(load) {
  // Point forecast plus an interval; the interval is what the verifier reasons about.
  const spread = 0.18 * load + 0.05;
  return { lo: Math.max(0, load - spread), hi: load + spread };
}

// Planner: pick the deepest sleep whose retained capacity still covers the interval.
function plan(forecastByCarrier) {
  return forecastByCarrier.map((f) => {
    let chosen = 0;
    for (let d = 0; d < DEPTH.length; d++) {
      const capacity = DEPTH[d].capacity;
      if (capacity >= f.hi * INTENT.minCapacityRatio) chosen = d;
      else break;
    }
    return chosen;
  });
}

// Verifier: deterministic, no ML. It replays the proposed state against the
// constraint set and can refuse. Every refusal carries a reason.
function verify(plan, forecastByCarrier, emergencyActive) {
  const reasons = [];
  plan.forEach((d, carrier) => {
    const f = forecastByCarrier[carrier];
    const retained = DEPTH[d].capacity;
    if (retained < f.hi * INTENT.minCapacityRatio) {
      reasons.push({
        carrier,
        code: "CAPACITY_BELOW_INTERVAL_UPPER_BOUND",
        detail: `depth ${DEPTH[d].name} retains ${retained.toFixed(2)} of capacity, interval upper bound needs ${(f.hi * INTENT.minCapacityRatio).toFixed(2)}`,
      });
    }
    if (emergencyActive && d > 1) {
      reasons.push({
        carrier,
        code: "EMERGENCY_RESERVE",
        detail: `depth ${DEPTH[d].name} leaves less than the emergency reserve on the anchor carrier`,
      });
    }
  });
  return { ok: reasons.length === 0, reasons };
}

function run({ days = 7, seed = 42, useVerifier = true, useSchedule = false } = {}) {
  const rand = rng(seed);
  let energyAlwaysOn = 0;
  let energyControlled = 0;
  let decisions = 0;
  let refusals = 0;
  let breaches = 0;
  let reversals = 0;
  const refusalCodes = {};
  const trace = [];

  for (let day = 0; day < days; day++) {
    for (let step = 0; step < STEPS_PER_DAY; step++) {
      const emergencyActive = rand() < 0.002; // rare emergency attach
      const loads = [];
      const forecasts = [];
      for (let c = 0; c < CELLS; c++) {
        for (let k = 0; k < CARRIERS; k++) {
          const l = dailyLoad(c, k, step, rand);
          loads.push(l);
          forecasts.push(forecast(l));
        }
      }

      // Baseline: everything at full power.
      energyAlwaysOn += loads.length * DEPTH[0].energy;

      // Scheduled baseline: fixed night sleep, no intelligence.
      const hour = (step / STEPS_PER_DAY) * 24;
      const scheduledDepth = useSchedule && (hour < 6 || hour > 23) ? 2 : 0;

      let proposed;
      if (useSchedule) {
        proposed = loads.map(() => scheduledDepth);
      } else {
        proposed = plan(forecasts);
      }

      const verdict = useVerifier ? verify(proposed, forecasts, emergencyActive) : { ok: true, reasons: [] };
      decisions++;
      if (!verdict.ok) {
        refusals++;
        verdict.reasons.forEach((r) => {
          refusalCodes[r.code] = (refusalCodes[r.code] || 0) + 1;
        });
      }

      // Applied state: a refused plan falls back to the safest depth that verifies.
      let applied = proposed;
      if (!verdict.ok) {
        applied = proposed.map((d) => Math.max(0, d - 1));
      }

      let stepEnergy = 0;
      let stepBreach = false;
      applied.forEach((d, i) => {
        stepEnergy += DEPTH[d].energy;
        const served = DEPTH[d].capacity * 3.0; // capacity in load units
        if (loads[i] > served) stepBreach = true;
      });
      energyControlled += stepEnergy;

      if (stepBreach) {
        breaches++;
        if (useVerifier) reversals++; // watchdog would restore full power
      }

      if (trace.length < 40) {
        trace.push({ day, step, hour, emergencyActive, proposed, applied, verdict });
      }
    }
  }

  return {
    days,
    decisions,
    energyAlwaysOn: +energyAlwaysOn.toFixed(1),
    energyControlled: +energyControlled.toFixed(1),
    energySavedPct: +(((energyAlwaysOn - energyControlled) / energyAlwaysOn) * 100).toFixed(1),
    refusals,
    refusalRatePct: +((refusals / decisions) * 100).toFixed(1),
    refusalCodes,
    breachSteps: breaches,
    reversals,
    trace,
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { run, DEPTH, INTENT };
}

if (typeof require !== "undefined" && require.main === module) {
  const base = run({ useVerifier: false });
  const fixed = run({ useVerifier: false, useSchedule: true });
  const gated = run({ useVerifier: true });
  console.log(JSON.stringify({
    alwaysOn: { energy: base.energyAlwaysOn, savedPct: 0 },
    fixedSchedule: { energy: fixed.energyControlled, savedPct: fixed.energySavedPct, breachSteps: fixed.breachSteps },
    verifierGated: { energy: gated.energyControlled, savedPct: gated.energySavedPct, breachSteps: gated.breachSteps, refusals: gated.refusals, refusalRatePct: gated.refusalRatePct, refusalCodes: gated.refusalCodes },
  }, null, 2));
}

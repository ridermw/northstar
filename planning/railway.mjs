// Northstar Christmas: level track, one locomotive reference point, no grade or load model.
// Route metres increase forward from the station. The viaduct is placed by its time cue.
const period = 360, length = 3000, arrival = 120, dwell = 40;
const departure = arrival + dwell, moving = period - dwell;
const launch = 60, brake = 40;
// Assumed scenic railway limits in m/s and m/s², independent of the schedule.
const limits = { speed: 12, traction: 0.3, braking: 0.5 };

// Cubic speed ramps average half cruise speed and peak in acceleration at midpoint.
const cruise = length / (moving - (launch + brake) / 2);
const traction = 1.5 * cruise / launch, braking = 1.5 * cruise / brake;
function ramp(seconds, duration, direction) {
  const u = seconds / duration;
  const distance = cruise * duration * u ** 3 * (1 - u / 2);
  return {
    routeM: direction > 0 ? distance : length - distance,
    mps: cruise * u ** 2 * (3 - 2 * u),
    mps2: direction * 6 * cruise * u * (1 - u) / duration,
  };
}

// Evaluate both ends of [0, 360] directly so the seam check can detect drift.
function train(t) {
  if (t >= arrival && t <= departure) return { routeM: 0, mps: 0, mps2: 0 };
  const elapsed = t - departure + (t < arrival ? period : 0);
  if (elapsed < launch) return ramp(elapsed, launch, 1);
  if (elapsed > moving - brake) return ramp(moving - elapsed, brake, -1);
  return { routeM: cruise * (elapsed - launch / 2), mps: cruise, mps2: 0 };
}

function check(ok, reason) {
  if (!ok) throw new Error(reason);
}
const start = train(0), end = train(period);
check(start.routeM === end.routeM && start.mps === end.mps && start.mps > 0, 'Loop seam');
check(launch + brake <= moving && cruise <= limits.speed &&
  traction <= limits.traction && braking <= limits.braking, 'Profile limits');

// Simpson integration is exact for each cubic speed segment, up to roundoff.
let forwardM = 0;
for (let t = 0; t <= period; t++) {
  const { routeM, mps, mps2 } = train(t);
  const stopped = t >= arrival && t <= departure;
  check(stopped ? routeM === 0 && mps === 0 && mps2 === 0 : mps > 0, `Dwell at ${t}s`);
  const unwrapped = routeM + (t >= arrival ? length : 0);
  check(Math.abs(unwrapped - start.routeM - forwardM) < 1e-8, `Distance at ${t}s`);
  if (t < period) forwardM += (mps + 4 * train(t + 0.5).mps + train(t + 1).mps) / 6;
}
check(Math.abs(forwardM - length) < 1e-8, 'Lap length');

const moments = [0, 30, 65, 80, 90, 100, 120, 160, 190, 220, 360];
console.log(JSON.stringify({
  ok: true, lapM: forwardM, dwellS: dwell, viaductM: train(65).routeM,
  cruiseMps: cruise, peakTractionMps2: traction, peakBrakingMps2: braking,
  samples: moments.map(t => ({ t, ...train(t) })),
}, (_, value) => typeof value === 'number' ? +value.toFixed(4) : value));

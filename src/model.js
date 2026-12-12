// A fictional semidiurnal harbour, in metres and local solar hours.
// These amplitudes and phase lags are illustrative, not station observations.
(() => {
  'use strict';

  const PERIOD = 29.53059; // Mean synodic month in solar days
  const TAU = Math.PI * 2;
  const S1 = TAU / 24;
  const S2 = 2 * S1;
  const M2 = S2 * (1 - 1 / PERIOD);
  const lag = 8.6; // Local semidiurnal phase lag, in solar hours
  const names = ['朔月', '娥眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'];

  function phaseName(phase) {
    return names[Math.round((phase - Math.floor(phase)) * 8) % 8];
  }

  function light(phase) {
    return Math.sin(Math.PI * (phase - Math.floor(phase))) ** 2;
  }

  // The phase argument is measured in turns at noon. Advancing it by
  // 1 / PERIOD while subtracting 24 h leaves this angle unchanged mod 2π.
  function moonAngle(hour, phase) {
    return M2 * (hour - 12) - S2 * lag - 2 * TAU * phase;
  }

  function height(hour, phase) {
    return 2 + 1.13 * Math.cos(moonAngle(hour, phase))
      + 0.53 * Math.cos(S2 * (hour - 12 - lag))
      + 0.12 * Math.cos(S1 * (hour - 21));
  }

  // Analytic derivative avoids a sample-rate dependence when scrubbing.
  function slope(hour, phase) {
    return -1.13 * M2 * Math.sin(moonAngle(hour, phase))
      - 0.53 * S2 * Math.sin(S2 * (hour - 12 - lag))
      - 0.12 * S1 * Math.sin(S1 * (hour - 21));
  }

  // Find all turning points in the closed interval, including across midnight.
  function extrema(startHour, endHour, phase) {
    const events = [];
    if (![startHour, endHour, phase].every(Number.isFinite) || startHour > endHour) {
      return events;
    }
    function record(hour, high) {
      events.push({ hour, height: height(hour, phase), high });
    }

    let a = startHour;
    let da = slope(a, phase);
    if (Math.abs(da) < 1e-12) {
      record(a, slope(a + 0.01, phase) < 0);
      da = 0;
    }
    // Half-hour brackets comfortably separate roots for these three terms.
    while (a < endHour) {
      const b = Math.min(a + 0.5, endHour);
      if (b === a) break;
      let db = slope(b, phase);
      if (Math.abs(db) < 1e-12) {
        if (da !== 0) record(b, da > 0);
        db = 0;
      } else if (da * db < 0) {
        let lo = a;
        let hi = b;
        for (let i = 0; i < 40; i++) {
          const mid = (lo + hi) / 2;
          if (slope(mid, phase) * da > 0) lo = mid;
          else hi = mid;
        }
        record((lo + hi) / 2, da > 0);
      }
      a = b;
      da = db;
    }
    return events;
  }

  const model = Object.freeze({ PERIOD, height, slope, extrema, phaseName, light });
  if (typeof window !== 'undefined') window.TideModel = model;
  if (typeof module !== 'undefined') module.exports = model;
})();

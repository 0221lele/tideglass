const test = require('node:test');
const assert = require('node:assert/strict');
const { height, slope, extrema, phaseName, light, PERIOD } = require('../src/model.js');

function near(actual, expected, epsilon = 1e-10) {
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} ≉ ${expected}`);
}

test('eight phase names, wraparound and illuminated fraction', () => {
  const names = ['朔月', '娥眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'];
  names.forEach((name, i) => {
    for (const offset of [-1, 0, 1]) {
      assert.equal(phaseName(offset + i / 8), name);
      near(light(offset + i / 8), light(1 - i / 8));
    }
  });
  [0, 0.5, 1, 0.5, 0].forEach((fraction, i) => near(light(i / 4), fraction));
});

test('the full-moon evening is rising toward the second high water', () => {
  assert.equal(height(18.7, 0.5).toFixed(2), '2.89');
  assert.ok(slope(18.7, 0.5) > 0);
  const events = extrema(0, 24, 0.5);
  assert.deepEqual(events.map(e => e.high), [false, true, false, true]);
  assert.equal(Math.round(events[3].hour * 60), 20 * 60 + 48);
  assert.ok(events[3].height > events[1].height);
});

test('spring tides have a greater range than neap tides', () => {
  function range(phase) {
    const levels = extrema(0, 24, phase).map(e => e.height);
    return Math.max(...levels) - Math.min(...levels);
  }
  near(range(0), range(0.5));
  near(range(0.25), range(0.75));
  assert.ok(range(0.5) > 2 * range(0.25));
});

test('bounds, analytic derivative and midnight continuity for a lunation', () => {
  const dt = 1e-4;
  for (let i = 0; i < 120; i++) {
    const p = i / 120;
    for (let hour = -12; hour <= 36; hour += 0.25) {
      const level = height(hour, p);
      assert.ok(level >= 0 && level <= 4);
      near(level, height(hour - 24, (p + 1 / PERIOD) % 1));
      near(slope(hour, p), slope(hour - 24, (p + 1 / PERIOD) % 1));
      const numerical = (height(hour + dt, p) - height(hour - dt, p)) / (2 * dt);
      near(slope(hour, p), numerical, 1e-8);
    }
  }
});

test('events are sorted, alternate and correspond to stationary points on the curve', () => {
  for (let p = 0; p < 1; p += 1 / 64) {
    const events = extrema(-12, 36, p);
    assert.ok(events.length >= 7 && events.length <= 8);
    events.forEach(({ hour, height: level, high }, i) => {
      assert.ok(hour >= -12 && hour <= 36);
      near(height(hour, p), level);
      near(slope(hour, p), 0);
      assert.equal(slope(hour - 0.01, p) > 0, high);
      assert.equal(slope(hour + 0.01, p) < 0, high);
      if (i > 0) {
        assert.ok(events[i - 1].hour < hour);
        assert.notEqual(events[i - 1].high, high);
      }
    });
  }
});

test('closed intervals retain turning points at either end exactly once', () => {
  const [a, b] = extrema(0, 24, 0);
  assert.deepEqual(extrema(a.hour, b.hour, 0), [a, b]);
  assert.deepEqual(extrema(a.hour, a.hour, 0), [a]);
  assert.deepEqual(extrema(a.hour + 0.01, b.hour - 0.01, 0), []);
  assert.deepEqual(extrema(b.hour, a.hour, 0), []);
});

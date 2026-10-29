/* npm test (node --test scripts/version.test.mjs) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { isValid, parse, format, compare, next, refuse, chromeVersion } from './lib/version.mjs';

test('the format is #.#.##', () => {
  for (const v of ['1.0.00', '1.0.01', '1.9.99', '2.0.00', '10.3.42', '0.1.00']) assert.ok(isValid(v), v);
  for (const v of ['1.0.1', '1.0.001', '1.10.00', '01.0.00', '1.0', '1.0.00.1', 'v1.0.00', ' 1.0.00', '1.a.00', '', null, 100])
    assert.ok(!isValid(v), String(v));
});

test('format writes two patch digits and refuses what does not fit', () => {
  assert.equal(format({ major: 1, update: 0, patch: 0 }), '1.0.00');
  assert.equal(format({ major: 1, update: 2, patch: 7 }), '1.2.07');
  assert.equal(format({ major: 3, update: 9, patch: 99 }), '3.9.99');
  assert.throws(() => format({ major: 1, update: 10, patch: 0 }));
  assert.throws(() => format({ major: 1, update: 0, patch: 100 }));
});

test('parse reads old shapes too, for comparing', () => {
  assert.deepEqual(parse('1.14.07'), { major: 1, update: 14, patch: 7 });
  assert.deepEqual(parse('1.2.2'), { major: 1, update: 2, patch: 2 });
  assert.equal(parse('1.0'), null);
  assert.equal(parse('x'), null);
});

test('the examples from the rules', () => {
  assert.equal(next('1.0.00', 'patch'), '1.0.01');
  assert.equal(next('1.0.09', 'patch'), '1.0.10');
  assert.equal(next('1.0.25', 'update'), '1.1.00');
  assert.equal(next('1.1.99', 'patch'), '1.2.00');
  assert.equal(next('1.9.99', 'patch'), '2.0.00');
  assert.equal(next('1.5.20', 'major'), '2.0.00');
});

test('incrementing', () => {
  assert.equal(next('1.0.00', 'update'), '1.1.00');
  assert.equal(next('1.8.40', 'update'), '1.9.00');
  assert.equal(next('1.9.40', 'update'), '2.0.00');
  assert.equal(next('2.3.04', 'major'), '3.0.00');
  assert.equal(next('9.9.99', 'patch'), '10.0.00');
  assert.throws(() => next('1.0.00', 'minor'));
  assert.throws(() => next('nope', 'patch'));
});

test('a release after a version from before the rule carries to the next valid one', () => {
  for (const kind of ['patch', 'update', 'major']) assert.equal(next('1.14.07', kind), '2.0.00');
  assert.equal(next('1.2.2', 'patch'), '1.2.03');
});

test('comparing is numeric, part by part', () => {
  assert.ok(compare('1.10.00', '1.9.99') > 0);
  assert.ok(compare('1.0.10', '1.0.09') > 0);
  assert.ok(compare('2.0.00', '1.14.07') > 0);
  assert.ok(compare('1.2.2', '1.2.02') === 0);
  assert.ok(compare('1.0.00', '1.0.01') < 0);
  assert.deepEqual(['1.10.00', '1.2.00', '1.9.99', '1.0.10', '1.0.09'].sort(compare), ['1.0.09', '1.0.10', '1.2.00', '1.9.99', '1.10.00']);
  assert.throws(() => compare('1.0', '1.0.00'));
});

test('refuse stops invalid numbers, duplicates and downgrades', () => {
  assert.equal(refuse('2.0.00', '1.14.07', ['1.14.07']), null);
  assert.match(refuse('1.15.00', '1.14.07'), /not #\.#\.##/);
  assert.match(refuse('1.0.00', '1.14.07'), /not above/);
  assert.match(refuse('1.14.07', '1.14.07'), /not #\.#\.##/);
  assert.match(refuse('1.3.00', '1.3.00', ['1.3.00']), /already been released/);
  assert.match(refuse('1.2.00', '1.3.00'), /not above/);
});

test('Chrome gets plain integers', () => {
  assert.equal(chromeVersion('2.0.00'), '2.0.0');
  assert.equal(chromeVersion('1.14.07'), '1.14.7');
  assert.equal(chromeVersion('1.3.10'), '1.3.10');
});

test('old numbers stand in the history only up to the last one before the rule', async () => {
  const { isReleased } = await import('./lib/version.mjs');
  for (const v of ['1.14.07', '1.10.00', '1.9.01', '1.2.2']) assert.ok(isReleased(v), v);
  for (const v of ['1.14.08', '1.15.00', '2.10.00', '1.0']) assert.ok(!isReleased(v), v);
  assert.ok(isReleased('2.0.00'));
});

test('the type recorded is what the step was', async () => {
  const { kindOf } = await import('./lib/version.mjs');
  assert.equal(kindOf('1.0.00', '1.0.01'), 'patch');
  assert.equal(kindOf('1.1.99', next('1.1.99', 'patch')), 'update');
  assert.equal(kindOf('1.9.99', next('1.9.99', 'patch')), 'major');
  assert.equal(kindOf('1.14.07', next('1.14.07', 'patch')), 'major');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const tools = createRequire(import.meta.url)('../src/assets/tools.js');
const near = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

test('compound: single deposit matches A = P(1 + r/n)^(nt) for every frequency', () => {
  for (const n of [1, 4, 12, 365]) {
    const r = tools.compound({ principal: 10000, monthly: 0, rate: 6, years: 10, frequency: n });
    near(r.balance, 10000 * Math.pow(1 + 0.06 / n, n * 10));
  }
});

test('compound: monthly contributions match the annuity formula', () => {
  const i = 0.07 / 12;
  const N = 240;
  const expected = 10000 * Math.pow(1 + i, N) + (200 * (Math.pow(1 + i, N) - 1)) / i;
  const r = tools.compound({ principal: 10000, monthly: 200, rate: 7, years: 20, frequency: 12 });
  near(r.balance, expected);
  near(r.contributions, 58000);
  near(r.interest, expected - 58000);
  assert.equal(r.rows.length, 20);
  near(r.rows.at(-1).balance, r.balance);
});

test('compound: zero rate just adds up contributions', () => {
  const r = tools.compound({ principal: 1000, monthly: 100, rate: 0, years: 2, frequency: 12 });
  near(r.balance, 3400);
  near(r.interest, 0);
});

test('loan: payment matches the amortization formula and the balance reaches zero', () => {
  const r = tools.loan({ amount: 25000, rate: 6.5, years: 5, extra: 0 });
  const i = 0.065 / 12;
  near(r.payment, (25000 * i) / (1 - Math.pow(1 + i, -60)));
  near(r.payment, 489.15, 0.01);
  near(r.interest, 4349.22, 0.01);
  assert.equal(r.months, 60);
  near(r.rows.at(-1).balance, 0);
  near(r.rows.reduce((s, row) => s + row.principal, 0), 25000);
});

test('loan: extra payments shorten the loan and save interest', () => {
  const r = tools.loan({ amount: 25000, rate: 6.5, years: 5, extra: 100 });
  assert.equal(r.months, 49);
  near(r.interestSaved, 865.44, 0.01);
  near(r.rows.reduce((s, row) => s + row.principal, 0), 25000);
});

test('loan: zero interest divides evenly', () => {
  const r = tools.loan({ amount: 12000, rate: 0, years: 1, extra: 0 });
  near(r.payment, 1000);
  near(r.interest, 0);
});

test('present: rejects invalid input with a readable message', () => {
  const fmt = tools.makeFmt('en-US', 'USD');
  const ok = { principal: 1000, monthly: 0, rate: 5, years: 10, frequency: 12 };
  assert.ok(tools.present('compound-interest', ok, fmt).out);
  assert.match(tools.present('compound-interest', { ...ok, years: 0 }, fmt).error, /whole number of years/);
  assert.match(tools.present('compound-interest', { ...ok, years: 2.5 }, fmt).error, /whole number of years/);
  assert.match(tools.present('compound-interest', { ...ok, rate: NaN }, fmt).error, /Enter a number/);
  assert.match(tools.present('loan-payment', { amount: 0, rate: 5, years: 5, extra: 0 }, fmt).error, /greater than zero/);
});

/*
 * Interactive calculators.
 *
 * One file serves two purposes:
 *  - in Node (the build), it is required as CommonJS to server-render each tool
 *    with its default values, so the numbers are in the HTML (fast, crawlable, no layout shift);
 *  - in the browser, it wires the same tools up so results update as the visitor types.
 *
 * To add a tool: add an entry to TOOLS with `fields`, `outputs`, optional `table`,
 * and a `present(values, fmt)` that returns { error } or { out: { key: text } }.
 * Then set `tool: <name>` in an article's front matter.
 */
(function () {
  'use strict';

  function compound(v) {
    var n = v.frequency;
    var r = v.rate / 100;
    var months = v.years * 12;
    // Equivalent monthly rate for interest compounded n times a year.
    var im = Math.pow(1 + r / n, n / 12) - 1;
    var balance = v.principal;
    var contributions = v.principal;
    var rows = [];
    for (var m = 1; m <= months; m++) {
      balance = balance * (1 + im) + v.monthly;
      contributions += v.monthly;
      if (m % 12 === 0) {
        rows.push({ year: m / 12, contributions: contributions, interest: balance - contributions, balance: balance });
      }
    }
    return { balance: balance, contributions: contributions, interest: balance - contributions, rows: rows };
  }

  function loanPayment(amount, rate, months) {
    var i = rate / 100 / 12;
    return i === 0 ? amount / months : (amount * i) / (1 - Math.pow(1 + i, -months));
  }

  function amortize(amount, rate, months, payment, extra) {
    var i = rate / 100 / 12;
    var balance = amount;
    var m = 0;
    var totalInterest = 0;
    var yearPrincipal = 0;
    var yearInterest = 0;
    var rows = [];
    while (balance > 1e-6 && m < months) {
      m++;
      var interest = balance * i;
      var principal = Math.min(payment + extra - interest, balance);
      balance -= principal;
      totalInterest += interest;
      yearPrincipal += principal;
      yearInterest += interest;
      if (m % 12 === 0 || balance <= 1e-6 || m === months) {
        rows.push({ year: Math.ceil(m / 12), principal: yearPrincipal, interest: yearInterest, balance: Math.max(balance, 0) });
        yearPrincipal = 0;
        yearInterest = 0;
      }
    }
    return { months: m, interest: totalInterest, rows: rows };
  }

  function loan(v) {
    var months = v.years * 12;
    var payment = loanPayment(v.amount, v.rate, months);
    var base = amortize(v.amount, v.rate, months, payment, 0);
    var withExtra = v.extra > 0 ? amortize(v.amount, v.rate, months, payment, v.extra) : base;
    return {
      payment: payment,
      months: withExtra.months,
      interest: withExtra.interest,
      totalPaid: v.amount + withExtra.interest,
      interestSaved: base.interest - withExtra.interest,
      rows: withExtra.rows,
    };
  }

  function duration(months) {
    var y = Math.floor(months / 12);
    var m = months % 12;
    var parts = [];
    if (y) parts.push(y + (y === 1 ? ' yr' : ' yrs'));
    if (m || !y) parts.push(m + (m === 1 ? ' mo' : ' mos'));
    return parts.join(' ');
  }

  function check(cond, message) {
    if (!cond) throw new Error(message);
  }

  var TOOLS = {
    'compound-interest': {
      fields: [
        { name: 'principal', label: 'Initial deposit', kind: 'money', value: 10000, min: 0 },
        { name: 'monthly', label: 'Monthly contribution', kind: 'money', value: 200, min: 0 },
        { name: 'rate', label: 'Annual interest rate', kind: 'percent', value: 7, min: 0, max: 100, step: 0.01 },
        { name: 'years', label: 'Years to grow', kind: 'number', value: 20, min: 1, max: 100, step: 1 },
        {
          name: 'frequency', label: 'Compounding', kind: 'select', value: 12,
          options: [[1, 'Annually'], [4, 'Quarterly'], [12, 'Monthly'], [365, 'Daily']],
        },
      ],
      outputs: [
        { key: 'balance', label: 'Future balance', main: true },
        { key: 'contributions', label: 'Total contributions' },
        { key: 'interest', label: 'Total interest earned' },
      ],
      table: { summary: 'Year-by-year breakdown', head: ['Year', 'Contributions', 'Interest', 'Balance'] },
      present: function (v, fmt) {
        check(v.principal >= 0 && v.monthly >= 0, 'Amounts can’t be negative.');
        check(v.rate >= 0 && v.rate <= 100, 'Enter an interest rate between 0% and 100%.');
        check(Number.isInteger(v.years) && v.years >= 1 && v.years <= 100, 'Enter a whole number of years from 1 to 100.');
        check([1, 4, 12, 365].indexOf(v.frequency) !== -1, 'Choose a compounding frequency.');
        var r = compound(v);
        return {
          balance: fmt.money(r.balance),
          contributions: fmt.money(r.contributions),
          interest: fmt.money(r.interest),
          rows: r.rows.map(function (row) {
            return '<tr><td>' + row.year + '</td><td>' + fmt.money(row.contributions) + '</td><td>' +
              fmt.money(row.interest) + '</td><td>' + fmt.money(row.balance) + '</td></tr>';
          }).join(''),
        };
      },
    },

    'loan-payment': {
      fields: [
        { name: 'amount', label: 'Loan amount', kind: 'money', value: 25000, min: 1 },
        { name: 'rate', label: 'Annual interest rate', kind: 'percent', value: 6.5, min: 0, max: 100, step: 0.01 },
        { name: 'years', label: 'Loan term (years)', kind: 'number', value: 5, min: 1, max: 50, step: 1 },
        { name: 'extra', label: 'Extra monthly payment', kind: 'money', value: 0, min: 0 },
      ],
      outputs: [
        { key: 'payment', label: 'Monthly payment', main: true },
        { key: 'interest', label: 'Total interest' },
        { key: 'totalPaid', label: 'Total paid' },
        { key: 'payoff', label: 'Time to pay off' },
        { key: 'saved', label: 'Interest saved by extra payments' },
      ],
      table: { summary: 'Amortization by year', head: ['Year', 'Principal paid', 'Interest paid', 'Balance left'] },
      present: function (v, fmt) {
        check(v.amount > 0, 'Enter a loan amount greater than zero.');
        check(v.rate >= 0 && v.rate <= 100, 'Enter an interest rate between 0% and 100%.');
        check(Number.isInteger(v.years) && v.years >= 1 && v.years <= 50, 'Enter a whole number of years from 1 to 50.');
        check(v.extra >= 0, 'The extra payment can’t be negative.');
        var r = loan(v);
        return {
          payment: fmt.money2(r.payment),
          interest: fmt.money(r.interest),
          totalPaid: fmt.money(r.totalPaid),
          payoff: duration(r.months),
          saved: fmt.money(r.interestSaved),
          rows: r.rows.map(function (row) {
            return '<tr><td>' + row.year + '</td><td>' + fmt.money(row.principal) + '</td><td>' +
              fmt.money(row.interest) + '</td><td>' + fmt.money(row.balance) + '</td></tr>';
          }).join(''),
        };
      },
    },
  };

  function makeFmt(locale, currency) {
    var whole = new Intl.NumberFormat(locale, { style: 'currency', currency: currency, maximumFractionDigits: 0 });
    var cents = new Intl.NumberFormat(locale, { style: 'currency', currency: currency });
    return { money: whole.format, money2: cents.format };
  }

  /** Validate and compute a tool. Returns { error } or { out }. */
  function present(name, values, fmt) {
    try {
      var fields = TOOLS[name].fields;
      for (var k = 0; k < fields.length; k++) {
        if (typeof values[fields[k].name] !== 'number' || !isFinite(values[fields[k].name])) {
          return { error: 'Enter a number for “' + fields[k].label + '”.' };
        }
      }
      return { out: TOOLS[name].present(values, fmt) };
    } catch (e) {
      return { error: e.message };
    }
  }

  var api = { TOOLS: TOOLS, compound: compound, loan: loan, makeFmt: makeFmt, present: present };
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    return;
  }

  function wire(section) {
    var name = section.getAttribute('data-tool');
    var def = TOOLS[name];
    var form = section.querySelector('form');
    if (!def || !form) return;
    var fmt = makeFmt(section.getAttribute('data-locale'), section.getAttribute('data-currency'));
    var error = section.querySelector('[data-out="error"]');

    function update() {
      var values = {};
      def.fields.forEach(function (f) {
        var raw = form.elements[f.name].value;
        values[f.name] = raw === '' ? NaN : Number(raw);
      });
      var res = present(name, values, fmt);
      section.classList.toggle('tool--stale', Boolean(res.error));
      if (res.error) {
        error.textContent = res.error;
        error.hidden = false;
        return;
      }
      error.hidden = true;
      Object.keys(res.out).forEach(function (key) {
        var el = section.querySelector('[data-out="' + key + '"]');
        if (!el) return;
        if (key === 'rows') el.innerHTML = res.out[key];
        else el.textContent = res.out[key];
      });
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      update();
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-tool]'), wire);
})();

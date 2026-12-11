---
title: Compound Interest Calculator
seoTitle: "Compound Interest Calculator (with Monthly Contributions)"
description: Free compound interest calculator with monthly contributions. See how much your savings or investments could grow, with a year-by-year breakdown.
date: 2026-12-11
category: Calculators
tags: [investing, savings]
tool: compound-interest
featured: true
faq:
  - q: What interest rate should I use?
    a: For a savings account or CD, use the rate the bank quotes. For investments, there is no guaranteed rate. Returns vary from year to year, so try a few conservative rates to see a range of outcomes instead of relying on one number.
  - q: What's the difference between APR and APY?
    a: APR is the simple yearly rate. APY includes the effect of compounding, so it's higher whenever interest compounds more than once a year. For example, 6% compounded monthly is an APY of about 6.17%. If your bank quotes an APY, enter it here with **Annually** compounding.
  - q: Are contributions added at the start or end of each month?
    a: This calculator adds each monthly contribution at the end of the month, the most common convention. Contributions made at the start of each month would earn slightly more.
  - q: Does the calculator include taxes, fees or inflation?
    a: No. To approximate fees, subtract them from the rate (a 7% return with 0.5% in fees becomes 6.5%). To see your result in today's money, subtract the expected inflation rate from the rate as well.
---

Use this compound interest calculator to see how money grows when you leave it invested and keep adding to it. Enter a starting amount, a monthly contribution, an interest rate and a number of years. The results update as you type, and the year-by-year breakdown shows exactly how much of your balance came from your own deposits and how much came from interest.

Compound interest means you earn interest on your interest. In the first years the effect is small, but because each year's growth is added to the balance, the curve gets steeper over time. That's why the biggest lever you control is usually time, not the rate.

## How to use the calculator

- **Initial deposit:** the amount you're starting with today. Enter 0 if you're starting from scratch.
- **Monthly contribution:** how much you'll add each month. It's added at the end of every month.
- **Annual interest rate:** the yearly rate or expected return before fees, as a percentage.
- **Years to grow:** how long the money stays invested.
- **Compounding:** how often interest is added to the balance. Savings accounts often compound daily or monthly; for investments, monthly is a reasonable approximation.

## The compound interest formula

For a single deposit, the classic formula is:

`A = P × (1 + r/n)^(n × t)`

where **P** is the starting amount, **r** the annual rate as a decimal, **n** the number of times interest compounds per year and **t** the number of years.

Regular contributions add a second part, the future value of a series of payments:

`FV = PMT × ((1 + i)^N − 1) / i`

where **PMT** is the monthly contribution, **i** the monthly rate and **N** the number of months.

Because contributions here are monthly but compounding can be annual, quarterly, monthly or daily, the calculator first converts your rate into the equivalent monthly rate, `(1 + r/n)^(n/12) − 1`, then adds interest and your contribution month by month. With monthly compounding this gives exactly the same answer as the formulas above.

## Worked example

Say you invest **$10,000** today, add **$200 a month**, and earn **7% a year** compounded monthly for **20 years**:

| | Amount |
|---|---|
| Your deposits ($10,000 + $200 × 240 months) | $58,000.00 |
| Interest earned | $86,572.72 |
| **Final balance** | **$144,572.72** |

Interest ends up contributing more than you put in yourself. Without the monthly contributions, the same $10,000 would grow to $40,387.39, so the habit of adding $200 a month is responsible for more than $100,000 of the final balance.

## Does compounding frequency matter?

Less than most people think. Here is **$10,000 at 6% for 10 years** with no extra contributions:

| Compounding | Balance after 10 years |
|---|---|
| Annually | $17,908.48 |
| Quarterly | $18,140.18 |
| Monthly | $18,193.97 |
| Daily | $18,220.29 |

Moving from annual to daily compounding adds about $312 over ten years. A slightly higher rate, lower fees or a few more years invested will usually matter far more than the compounding schedule.

## Time beats almost everything

Compare $200 a month at 7% compounded monthly over different periods:

| Years invested | You deposit | Final balance |
|---|---|---|
| 10 | $24,000 | $34,616.96 |
| 20 | $48,000 | $104,185.33 |
| 30 | $72,000 | $243,994.20 |

Doubling the contribution to $400 a month for 20 years gives $208,370.66, which is still less than $200 a month for 30 years. Starting ten years earlier is worth more than doubling what you put in. If you want a quick mental shortcut for how fast money doubles, read our guide to [the Rule of 72](/rule-of-72/).

## What this calculator doesn't include

The results assume a steady rate every year. Real investments go up and down, so treat the output as an estimate of a long-run average, not a promise. The calculator also leaves out:

- **Fees.** An investment fee of 1% a year turns a 7% return into roughly 6%, which over decades costs a large share of the final balance. Subtract fees from the rate to model them.
- **Taxes.** Interest and gains may be taxed each year unless the money is in a tax-advantaged account.
- **Inflation.** $144,572 in 20 years won't buy what it buys today. To see a result in today's money, subtract expected inflation from the rate.

Borrowing works the same way in reverse: compound interest is what makes debt expensive. To see what a loan really costs, try our [loan payment calculator](/loan-payment-calculator/).

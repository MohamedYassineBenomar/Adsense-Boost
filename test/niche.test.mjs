import test from 'node:test';
import assert from 'node:assert/strict';
import { registrationDate, readHomePage, summarize } from '../src/niche-check.mjs';

test('registrationDate reads the registration event from a registry response', () => {
  const body = JSON.stringify({
    ldhName: 'EXAMPLE.COM',
    events: [
      { eventAction: 'expiration', eventDate: '2027-04-29T16:06:56Z' },
      { eventAction: 'registration', eventDate: '2026-04-29T16:06:56Z' },
    ],
  });
  assert.equal(registrationDate(body), '2026-04-29');
  assert.equal(registrationDate('{"events":[]}'), null);
  assert.equal(registrationDate('not json'), null);
});

test('readHomePage finds the title, AdSense code and parked pages', () => {
  const live = readHomePage('<html><head><title>\n Paint  Calculator </title><script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456"></script></head></html>');
  assert.deepEqual(live, { title: 'Paint Calculator', adsense: true, parked: false });
  const parked = readHomePage('<html><head><title>Coming Soon</title></head><body>This domain is for sale</body></html>');
  assert.equal(parked.adsense, false);
  assert.equal(parked.parked, true);
});

test('summarize counts recent registrations and live sites', () => {
  const rows = [
    { name: 'a', status: 'registered', registered: '2026-09-20', live: true, adsense: true },
    { name: 'b', status: 'registered', registered: '2026-01-05', live: true, adsense: false },
    { name: 'c', status: 'registered', registered: '2012-03-01', live: false },
    { name: 'd', status: 'registered', registered: '2025-12-10', live: false },
    { name: 'e', status: 'free' },
    { name: 'f', status: 'unknown' },
  ];
  assert.deepEqual(summarize(rows, new Date('2026-12-11T00:00:00Z')), {
    names: 6,
    registered: 4,
    free: 1,
    registeredLast12Months: 2,
    liveSites: 2,
    withAdSenseCode: 1,
  });
});

# Create your AdSense account correctly

Do the sign-up yourself, in your own browser: the account is tied to your identity, your bank details and a legal agreement you accept. It takes about 15 minutes. Screens and menu names change from time to time, so if a label differs slightly, look for the closest match.

## Before you start

- [ ] **You are 18 or older.**
- [ ] **You don't already have an AdSense account.** One account per person is the rule. A second application gets rejected as a duplicate, and that includes accounts created through **YouTube** or an old blog. Check by signing in at adsense.google.com with every Google account you've used, and in YouTube Studio → Earn. If you find one, sign in to it and add your new site under **Sites** instead of signing up again.
- [ ] **A Google account you'll keep for life**, with 2-Step Verification turned on. AdSense is tied to the Google account you sign up with, and all payment and policy emails go there. Read it regularly.
- [ ] **Your own domain** (e.g. `yourdomain.com`). AdSense asks for it and only approves domains you own; free subdomains such as `*.pages.dev` or `*.github.io` don't qualify.
- [ ] **Your details are ready:**
  - your legal name, exactly as on your bank account and ID;
  - a full postal address where you reliably receive letters;
  - a phone number.

## Settings you can't change later

| Setting | What to choose | Why it matters |
|---|---|---|
| **Country / territory** | Where you live and hold your bank account | It can't be changed. Moving country means closing the account and opening a new one. |
| **Account type** | **Individual**, unless you have a registered business with its own bank account | It can't be changed after you create the account. |
| **Payee name** | Your legal name, exactly as on your bank account and ID | Identity checks and bank payments fail if it doesn't match, and an individual's payee name is very hard to change. |
| **Address** | Complete and accurate | Google mails a PIN letter to this address. Without it you can't be paid. |

## Step 1: Sign up

1. Go to **adsense.google.com** → **Get started**.
2. Sign in with the Google account you chose.
3. **Your site:** enter just the domain, e.g. `yourdomain.com`, with no `https://`, no `www` and no path.
4. Choose whether to get AdSense tips by email (useful; you can turn it off later).
5. Select your **country/territory**, read the AdSense Terms and Conditions, accept them, then click **Start using AdSense**.

## Step 2: Fill in your payment profile

On the AdSense **Home** page, open the task to enter your payment information (also under **Payments → Payments info**):

- **Account type:** Individual
- **Name and address:** your legal name and full postal address
- **Primary contact:** your name, email and phone number

Then **verify your phone number** with the code Google sends.

**Identity verification:** since June 2026, Google may ask you to verify your identity before your account can show ads or be paid. Watch the bell icon and your email. You have 45 days from the day Google first asks; after that, activation of the account is paused. You need a current government-issued photo ID, and the name must match your payee name.

**Deadline:** Google gives you 6 months to complete account setup (your payment information and connecting a site, Steps 3–5). After that the account is deactivated.

## Step 3: Put your publisher ID into the site

1. In AdSense, open **Account → Settings → Account information** and copy your **Publisher ID** (`pub-` followed by 16 digits). The ID isn't secret: it appears in the source of every page that shows your ads.
2. In `site.config.json`:
   - set `"adsense": { "client": "pub-…" }` (pasting `pub-…` or `ca-pub-…` both work);
   - set `"site": { "url": "https://www.yourdomain.com" }`, written exactly the way your live site's address looks (with or without `www`).
3. Commit and push; Cloudflare Pages redeploys automatically.
4. Check the live site:
   - `https://yourdomain.com/ads.txt` shows `google.com, pub-…, DIRECT, f08c47fec0942fa0`;
   - "View page source" on any page shows `<meta name="google-adsense-account" content="ca-pub-…">` and the `adsbygoogle.js` script.

## Step 4: Connect your site

In AdSense → **Sites** (or the **Home** task), select your site and choose a verification method. This site already includes all three, so pick any:

- **AdSense code snippet:** the `adsbygoogle.js` script is in every page's `<head>`.
- **Ads.txt snippet:** generated at `/ads.txt`.
- **Meta tag:** `google-adsense-account` is in every page's `<head>`.

Tick that you've placed the code, then click **Verify**.

## Step 5: Request review only when the site is ready

The review judges the site as it is at that moment, so don't rush it. Before you click **Request review**, check that:

- [ ] `npm run audit` says **READY TO APPLY**
- [ ] 20–30 substantial, original pages are live, and Search Console shows some of them indexed
- [ ] the About page is real and the contact email works

Google says the review "usually takes a few days, but in some cases it can take 2-4 weeks". No ads show until the site is approved. While it runs:

- keep the site online and the domain unchanged;
- keep publishing;
- don't touch the ad code.

The status shows under **Sites**. If the review comes back as **Needs attention**, read the reason, fix it (see the rejection table in `PLAYBOOK.md`), and request review again.

## Step 6: After approval

- [ ] **Ads → Auto ads:** turn on Auto ads for your site, including the anchor and vignette formats.
- [ ] **Privacy & messaging:** create and publish a **European regulations** consent message. Google requires a certified consent message for visitors from the EEA, UK and Switzerland, and this one is free. If you get US visitors, look at the **US state regulations** message too.
- [ ] **Payments → Payments info → Settings → Tax info:** submit your US tax information. Google asks every publisher for it. Most individuals outside the US use form **W-8BEN**. Answer its questions carefully, and if you're unsure about your situation, ask a local tax adviser.
- [ ] **Identity verification:** if AdSense has asked and you haven't done it yet, do it now (see Step 2). Google doesn't mail your PIN until it's done.
- [ ] **Address PIN:** once your earnings reach $10, Google mails a PIN letter to your payments address. It usually takes 3 weeks; after that you can request a replacement. Enter it under **Payments → Verifications**. Google sends no payment until you do. Ads stop if the address isn't verified within 4 months, or after 3 wrong entries.
- [ ] **Payment method:** once your earnings reach $10, AdSense lets you add one. Add a bank account **in your payee name**. The available methods depend on your country.
- [ ] **Getting paid:** the payment threshold is US$100 (or the local equivalent). Each month's earnings are finalized on the 3rd of the next month. If your balance has reached the threshold and nothing is on hold by the 20th, payment is issued between the 21st and the 26th. A bank transfer then takes up to 7 business days and a wire transfer up to 15.

## Mistakes that get accounts rejected or closed

- Opening a **second account**, or giving a false name or address.
- **Clicking your own ads**, even "to test", or asking anyone else to click them. To check layouts, use `npm run dev`, which shows placeholder boxes instead of real ads. On your live site, browse normally and never click an ad.
- Buying traffic, or sharing links in "click for click" groups.
- Applying with a domain you don't own, or with copied or thin content.

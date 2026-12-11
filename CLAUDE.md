# CLAUDE.md

**Read `PROJECT-GUIDE.md` first.** It explains the whole project: what LawnWindow is, how it was built, the accounts and tools, how the repo is organized, the current status and next steps.

## Must-follow rules

- **Public repository: no personal data.** Never write the owner's real name, email, address, country, phone or payment details in any file, commit or outside request. The site's author is the pen name **Lawn Farmer**.
- **Production branch is `ccr-0d7aaa7e-vtavy3`.** Every push deploys live through Cloudflare Pages. `git fetch` first: a daily bot commits there at 10:23 UTC. No force-push, no rebase of pushed history, no pull requests unless asked.
- **Before every push:** `npm test` passes and `npm run audit` says READY TO APPLY with 0 errors and 0 warnings. After the push, check the Cloudflare Pages check-run and the live URLs.
- **AdSense safety:** no clicks on own ads, no bought traffic, bots, traffic exchanges or paid links. Don't change ad code while the review is pending.
- **Sources:** every date rule cites a university extension source and is checked against that state's calendar. Never cite a page that could not be read. Photos only public domain or Creative Commons, credited.
- **Secrets:** never ask for passwords, keys, deploy hooks or card details in chat.
- **Images:** the Cloudflare build has no browser. Run `npm run art` locally and commit `public/`.

## Talking with the owner

- Short, clear, organized answers in tables and bullets. No long text.
- Act instead of asking where possible; the owner does purchases and dashboard steps, from a phone, with screenshots. Give tap-by-tap steps.

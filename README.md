# Next.js starter for brutus022 Terminal

This is a minimal **Next.js 14 + Tailwind** project with the Terminal-site component included.

## Quick start
```bash
npm i
npm run dev
```
Then open http://localhost:3000

## Where things are
- `app/page.tsx` renders the terminal.
- `components/TerminalSite.tsx` is the component (client component).
- Tailwind is preconfigured (see `tailwind.config.js`, `app/globals.css`).

## Notes
- External APIs used: `api.ipify.org` (public IP) and `ipapi.co` (IP-geo). You can swap/disable them if needed.
- Hash pseudo-pages: `#/about`, `#/projects`, `#/skills`, `#/contact`, `#/faq`.
- Command `reboot` shows the boot screen again.

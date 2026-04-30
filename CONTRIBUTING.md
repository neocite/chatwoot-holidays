# Contributing to chatwoot-holidays

Thanks for your interest in contributing! This is a small project with a focused scope, so contributions of any size are welcome.

## Ways to contribute

- **Report bugs** — [Open an issue](../../issues/new) with reproduction steps
- **Suggest features** — Check the [roadmap in README](./README.md#roadmap) first
- **Add holiday providers** — Easy first contribution (see below)
- **Improve docs** — Translation, clarification, examples
- **Fix bugs** — PRs welcome

## Development setup

```bash
git clone https://github.com/REPLACE_WITH_YOUR_USER/chatwoot-holidays.git
cd chatwoot-holidays
npm install
cp .env.example .env
# Fill .env with your dev Chatwoot credentials
npm run dev          # run with tsx (no build step)
npm run doctor       # validate connectivity
```

For testing, **always use a dev/staging Chatwoot instance**, not production.

## Adding a holiday provider

Want support for a new country-specific API or a global one we missed?

1. Create `src/providers/yourprovider.ts`
2. Implement the `HolidayProvider` interface (see `src/providers/types.ts`)
3. Register it in `src/providers/index.ts`
4. Add docs to README

Example skeleton:

```typescript
// src/providers/yourprovider.ts
import type { HolidayProvider, ProviderHoliday } from './types';

export const yourProvider: HolidayProvider = {
  id: 'yourprovider',
  async fetchYear(year, countryCode) {
    const res = await fetch(`https://api.example.com/${year}/${countryCode}`);
    if (!res.ok) throw new Error(`API returned ${res.status}`);
    const data = await res.json();
    return data.map(item => ({ date: item.date, name: item.name }));
  },
};
```

## Code style

- TypeScript strict mode (no `any`)
- Prefer pure functions and small modules
- Comments only when behavior is non-obvious
- 2-space indent, single quotes, semicolons

Run `npm run lint` before committing — it's just `tsc --noEmit`.

## Commit messages

Conventional commits preferred:

- `feat: add Calendarific provider`
- `fix: correct day_of_week calculation in DST transition`
- `docs: clarify timezone caveat`
- `refactor: extract snapshot logic to its own module`

## PRs

- Keep PRs focused on one thing
- Update README/docs if behavior changes
- Mention in CHANGELOG.md under "Unreleased"
- Be patient — this is maintained on weekends 🙂

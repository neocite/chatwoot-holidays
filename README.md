# chatwoot-holidays

> Automatically close [Chatwoot](https://www.chatwoot.com) inboxes on public holidays with a custom out-of-office message. Self-hosted, lightweight, multi-country.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](https://nodejs.org/)

---

## What it does

Chatwoot has working hours, but no built-in support for **holiday calendars**. So every Christmas, Easter, Independence Day, agents either:

1. Forget to disable the inbox → users get no response and feel ignored
2. Manually flip working hours in the morning → which they also forget on the way back

This tool runs daily at 00:05 and:

- ✅ Detects today's public holidays automatically (100+ countries via [Nager.Date](https://date.nager.at) or [BrasilAPI](https://brasilapi.com.br) for Brazil)
- ✅ Marks the day as `closed_all_day` in Chatwoot
- ✅ Updates the out-of-office message to mention the holiday by name
- ✅ Restores everything to normal on the next business day
- ✅ Supports custom holidays (company recess, regional dates)

Zero dependencies on the Chatwoot codebase. Uses only the public REST API.

---

## Quick install

```bash
curl -fsSL https://raw.githubusercontent.com/neocite/chatwoot-holidays/main/install.sh -o install.sh
chmod +x install.sh
sudo ./install.sh
```

The installer will:

1. Check prerequisites (Node 20+, systemd, git) — installing what's missing
2. Clone the repo to `/opt/chatwoot-holidays`
3. Ask interactively for your Chatwoot URL, API token, account ID, inboxes, country, timezone, and message templates
4. Validate the connection by fetching your real inboxes
5. Build, run a smoke test (`doctor`), install a systemd timer, and trigger the first run

The whole thing takes about 2 minutes.

---

## Manual install

If you prefer to inspect / customize before installing:

```bash
git clone https://github.com/neocite/chatwoot-holidays.git
cd chatwoot-holidays
cp .env.example .env
nano .env                  # fill in your values
npm install
npm run build
npm run doctor             # validate config and connectivity
node dist/index.js         # one-time test run
```

Then install the systemd units:

```bash
sudo cp systemd/chatwoot-holidays.service /etc/systemd/system/
sudo cp systemd/chatwoot-holidays.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now chatwoot-holidays.timer
```

---

## How it works

### State machine

The script runs daily and follows a simple algorithm per inbox:

```
On first run:
  → Capture a snapshot of the inbox's original config (working_hours, OOO message)
  → Save it to data/inbox-snapshots.json

Every day:
  → Fetch today's holidays
  → IF today is a holiday:
      Mark today's day_of_week as closed_all_day=true
      Set OOO message to template with {name} replaced
  → ELSE:
      Restore everything from the snapshot
```

This means **the day after a holiday, the inbox automatically returns to normal**. No manual intervention needed.

### Where the data lives

- `.env` — connection settings, message templates
- `holidays-custom.json` — your company-specific dates (recess, regional holidays)
- `data/inbox-snapshots.json` — original inbox state (auto-captured, gitignored)

### Provider abstraction

Two built-in providers:

- **`nager`** (default) — [Nager.Date](https://date.nager.at), 100+ countries, no auth, no rate limits
- **`brasilapi`** — [BrasilAPI](https://brasilapi.com.br), Brazil only, official Portuguese names

Adding a new provider is straightforward — implement `HolidayProvider` in `src/providers/` and register it in `src/providers/index.ts`. PRs welcome.

---

## Custom holidays

The public APIs cover **national** holidays. For regional holidays (US state, Brazilian municipality) or **company-specific recess** (Christmas Eve, year-end shutdown), edit `holidays-custom.json`:

```json
{
  "holidays": {
    "2026-12-24": "Christmas Eve",
    "2026-12-31": "New Year's Eve",
    "2027-01-25": "São Paulo City Anniversary"
  }
}
```

Custom holidays **take precedence** over national. So if you want to override the name (e.g., translate Nager's English `"New Year's Day"` to Portuguese), just add it to the custom file.

---

## Configuration reference

All settings live in `.env`. See [`.env.example`](./.env.example) for the full list:

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CHATWOOT_URL` | yes | — | Base URL (no trailing slash) |
| `CHATWOOT_API_TOKEN` | yes | — | Admin user token |
| `CHATWOOT_ACCOUNT_ID` | yes | — | Usually `1` for self-hosted |
| `CHATWOOT_INBOX_IDS` | yes | — | Comma-separated, e.g. `1,2,3` |
| `COUNTRY_CODE` | no | `BR` | ISO 3166-1 alpha-2 |
| `HOLIDAY_PROVIDER` | no | `nager` | `nager` or `brasilapi` |
| `TIMEZONE` | no | `America/Sao_Paulo` | IANA timezone |
| `DEFAULT_OOO_MESSAGE` | yes | — | Restored on regular days |
| `HOLIDAY_OOO_TEMPLATE` | yes | — | Use `{name}` placeholder |
| `DRY_RUN` | no | `false` | Set to `true` to simulate |

---

## Operations

### Live logs

```bash
sudo journalctl -u chatwoot-holidays.service -f
```

### Force a run now (without waiting for 00:05)

```bash
sudo systemctl start chatwoot-holidays.service
```

### Diagnose configuration issues

```bash
cd /opt/chatwoot-holidays
npm run doctor
```

Output validates: env vars, Chatwoot connectivity, inbox existence, holiday provider reachability, and shows the next holiday on the calendar.

### Add or remove inboxes

Edit `/opt/chatwoot-holidays/.env`, change `CHATWOOT_INBOX_IDS`, and (optionally) delete `data/inbox-snapshots.json` to force re-capture for the new inboxes:

```bash
sudo nano /opt/chatwoot-holidays/.env
sudo rm /opt/chatwoot-holidays/data/inbox-snapshots.json
```

### Uninstall

```bash
sudo /opt/chatwoot-holidays/scripts/uninstall.sh
```

The uninstaller restores inboxes to their original state, removes the systemd units, and optionally deletes the install directory.

---

## Caveats

**Timezone matters.** The script reads dates in `TIMEZONE` (env var), and the systemd timer runs at the **system's** local time. Recommendation: set both to the same value.

```bash
sudo timedatectl set-timezone America/Sao_Paulo
```

**Working hours must be enabled in Chatwoot.** The script forces `working_hours_enabled=true` only on holidays. If your inbox normally has it disabled, you'll see the holiday close, but normal days won't show an OOO message — that's how Chatwoot works, not a bug.

**Snapshot is captured on first run.** If your `working_hours` config in Chatwoot is wrong on the first run, the snapshot will be wrong too. Run `doctor` first, fix config in Chatwoot UI, *then* trigger the first run.

**Custom holidays use date strings literally.** No Easter calculation, no nth-Monday-of-November. If you need that, use a public holiday API or PR a smarter custom matcher.

---

## Roadmap

- [ ] Notifications (Slack / Discord / Telegram) when a holiday is applied
- [ ] Web UI to manage custom holidays
- [ ] Multi-country support per inbox (e.g. one inbox for BR, another for US)
- [ ] Pre-holiday reminder messages ("we'll be closed tomorrow")
- [ ] Docker distribution

Have an idea? [Open an issue](https://github.com/REPLACE_WITH_YOUR_USER/chatwoot-holidays/issues/new).

---

## Contributing

Contributions welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md).

The codebase is small (~600 LOC of TypeScript) and intentionally simple. Good first issues are labeled in the issue tracker.

---

## License

MIT — see [LICENSE](./LICENSE).

This project is **not affiliated with or endorsed by Chatwoot Inc.** It's a community tool that uses Chatwoot's public API.

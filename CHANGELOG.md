# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-04-30

### Added

- Initial release
- National holiday detection via Nager.Date (100+ countries) and BrasilAPI (Brazil)
- Custom holidays support via `holidays-custom.json`
- Automatic restoration of inbox config the day after a holiday
- Snapshot-based config preservation (no destructive overwrites)
- Interactive `install.sh` with prerequisite checks, connection validation, and systemd setup
- `doctor` CLI command for diagnostics
- `uninstall.sh` that restores inboxes before removing
- systemd service + timer (daily run at 00:05)
- Provider abstraction for adding new holiday APIs

#!/usr/bin/env bash
#
# chatwoot-holidays installer
# https://github.com/REPLACE_WITH_YOUR_USER/chatwoot-holidays
#
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/USER/chatwoot-holidays/main/install.sh | sudo bash
#   OR
#   sudo ./install.sh
#

set -euo pipefail

# -----------------------------------------------------------------------------
# Constants
# -----------------------------------------------------------------------------
REPO_URL="${REPO_URL:-https://github.com/REPLACE_WITH_YOUR_USER/chatwoot-holidays.git}"
REPO_BRANCH="${REPO_BRANCH:-main}"
INSTALL_DIR="${INSTALL_DIR:-/opt/chatwoot-holidays}"
INSTALL_USER="${INSTALL_USER:-$(logname 2>/dev/null || echo "${SUDO_USER:-ubuntu}")}"
NODE_MIN_MAJOR=20

# Colors
RED=$'\033[0;31m'
GREEN=$'\033[0;32m'
YELLOW=$'\033[1;33m'
BLUE=$'\033[0;34m'
CYAN=$'\033[0;36m'
BOLD=$'\033[1m'
NC=$'\033[0m'

# -----------------------------------------------------------------------------
# Helpers
# -----------------------------------------------------------------------------
banner() {
  cat <<EOF

${CYAN}${BOLD}╔════════════════════════════════════════════════════════════╗
║          chatwoot-holidays installer  v1.0.0              ║
║   Automated holiday closures for Chatwoot inboxes         ║
╚════════════════════════════════════════════════════════════╝${NC}

EOF
}

step()    { echo -e "\n${BLUE}${BOLD}▸ $*${NC}"; }
ok()      { echo -e "  ${GREEN}✓${NC} $*"; }
warn()    { echo -e "  ${YELLOW}⚠${NC} $*"; }
fail()    { echo -e "  ${RED}✗${NC} $*" >&2; }
die()     { fail "$*"; exit 1; }

ask() {
  local prompt="$1" default="${2:-}" answer
  if [[ -n "$default" ]]; then
    read -r -p "  $prompt [$default]: " answer </dev/tty
    echo "${answer:-$default}"
  else
    while true; do
      read -r -p "  $prompt: " answer </dev/tty
      if [[ -n "$answer" ]]; then echo "$answer"; return; fi
      fail "This field is required."
    done
  fi
}

ask_secret() {
  local prompt="$1" answer
  while true; do
    read -r -s -p "  $prompt: " answer </dev/tty
    echo
    if [[ -n "$answer" ]]; then echo "$answer"; return; fi
    fail "This field is required."
  done
}

confirm() {
  local prompt="$1" default="${2:-Y}" answer
  read -r -p "  $prompt [Y/n]: " answer </dev/tty
  answer="${answer:-$default}"
  [[ "${answer^^}" == "Y" ]]
}

# -----------------------------------------------------------------------------
# 1. Pre-flight checks
# -----------------------------------------------------------------------------
preflight() {
  step "Pre-flight checks"

  if [[ $EUID -ne 0 ]]; then
    die "This installer must run as root. Try: sudo $0"
  fi
  ok "Running as root"

  if ! command -v systemctl >/dev/null 2>&1; then
    die "systemd is required but not found on this system"
  fi
  ok "systemd available"

  if ! command -v git >/dev/null 2>&1; then
    warn "git not found — installing..."
    apt-get update -qq && apt-get install -y -qq git
  fi
  ok "git available"

  if ! command -v node >/dev/null 2>&1; then
    warn "Node.js not found — installing Node.js ${NODE_MIN_MAJOR}.x via NodeSource..."
    curl -fsSL "https://deb.nodesource.com/setup_${NODE_MIN_MAJOR}.x" | bash -
    apt-get install -y -qq nodejs
  fi

  local node_major
  node_major=$(node -v | sed 's/^v\([0-9]*\).*/\1/')
  if (( node_major < NODE_MIN_MAJOR )); then
    die "Node.js ${NODE_MIN_MAJOR}+ required (found $(node -v)). Please upgrade and re-run."
  fi
  ok "Node.js $(node -v)"

  if ! id "$INSTALL_USER" >/dev/null 2>&1; then
    die "User '$INSTALL_USER' does not exist. Set INSTALL_USER=<existing user> and re-run."
  fi
  ok "Install user: $INSTALL_USER"

  if ! curl -fsS -o /dev/null --max-time 5 https://date.nager.at/api/v3/AvailableCountries; then
    warn "Could not reach Nager.Date (will still install — you can use BrasilAPI or fix network later)"
  else
    ok "Nager.Date reachable"
  fi
}

# -----------------------------------------------------------------------------
# 2. Get / update source
# -----------------------------------------------------------------------------
get_source() {
  step "Fetching source code"

  if [[ -d "$INSTALL_DIR/.git" ]]; then
    ok "Existing install found at $INSTALL_DIR — pulling latest"
    git -C "$INSTALL_DIR" fetch --quiet origin "$REPO_BRANCH"
    git -C "$INSTALL_DIR" reset --quiet --hard "origin/$REPO_BRANCH"
  elif [[ -d "$INSTALL_DIR" ]]; then
    die "$INSTALL_DIR exists but is not a git repository. Remove it manually and re-run."
  else
    git clone --quiet --depth 1 -b "$REPO_BRANCH" "$REPO_URL" "$INSTALL_DIR"
    ok "Cloned $REPO_URL → $INSTALL_DIR"
  fi

  chown -R "$INSTALL_USER:$INSTALL_USER" "$INSTALL_DIR"
}

# -----------------------------------------------------------------------------
# 3. Interactive .env
# -----------------------------------------------------------------------------
configure_env() {
  step "Configuration"

  local env_file="$INSTALL_DIR/.env"
  if [[ -f "$env_file" ]]; then
    if ! confirm "An .env already exists. Overwrite?" "N"; then
      ok "Keeping existing .env"
      return
    fi
  fi

  echo
  echo "  ${BOLD}Chatwoot connection${NC}"
  local cw_url cw_token cw_account
  cw_url=$(ask "Chatwoot URL (e.g. https://chat.example.com)")
  cw_url="${cw_url%/}"
  cw_token=$(ask_secret "API access token (Profile → Access Token)")
  cw_account=$(ask "Account ID" "1")

  # Validate connection by listing inboxes
  echo
  step "Validating connection"
  local inbox_response
  if ! inbox_response=$(curl -fsS -H "api_access_token: $cw_token" "$cw_url/api/v1/accounts/$cw_account/inboxes"); then
    die "Could not connect to Chatwoot API. Check the URL, token, and account ID."
  fi
  ok "Connected to Chatwoot successfully"

  # Show available inboxes
  echo
  echo "  ${BOLD}Available inboxes:${NC}"
  echo "$inbox_response" | node -e '
    const d = JSON.parse(require("fs").readFileSync(0, "utf8"));
    if (!d.payload || d.payload.length === 0) {
      console.log("  (none — create an inbox in Chatwoot first)");
      process.exit(0);
    }
    d.payload.forEach(i => {
      const wh = i.working_hours_enabled ? "WH on" : "WH off";
      console.log(`    [${i.id}] ${i.name} (${i.channel_type}) — ${wh}`);
    });
  '

  echo
  local inbox_ids
  inbox_ids=$(ask "Inbox IDs to manage (comma-separated)")

  echo
  echo "  ${BOLD}Holiday source${NC}"
  local country provider tz
  country=$(ask "Country (2-letter ISO code, e.g. BR, US, DE)" "BR")
  country="${country^^}"

  if [[ "$country" == "BR" ]]; then
    provider=$(ask "Provider (nager / brasilapi)" "brasilapi")
  else
    provider="nager"
    ok "Using provider: nager (only option for non-BR)"
  fi

  tz=$(ask "Timezone (IANA, e.g. America/Sao_Paulo, Europe/Berlin)" "America/Sao_Paulo")

  echo
  echo "  ${BOLD}Messages${NC} (press Enter for defaults — you can edit later in $env_file)"
  local default_msg holiday_msg
  default_msg=$(ask "Default OOO message" "Hello! We are currently outside business hours. We'll get back to you as soon as possible.")
  holiday_msg=$(ask "Holiday message (use {name})" "Hello! Today is {name} and we are not available. We'll be back on the next business day.")

  cat > "$env_file" <<ENV
# Generated by install.sh on $(date -Iseconds)
CHATWOOT_URL=$cw_url
CHATWOOT_API_TOKEN=$cw_token
CHATWOOT_ACCOUNT_ID=$cw_account
CHATWOOT_INBOX_IDS=$inbox_ids
COUNTRY_CODE=$country
HOLIDAY_PROVIDER=$provider
TIMEZONE=$tz
DEFAULT_OOO_MESSAGE=$default_msg
HOLIDAY_OOO_TEMPLATE=$holiday_msg
DRY_RUN=false
ENV

  chown "$INSTALL_USER:$INSTALL_USER" "$env_file"
  chmod 600 "$env_file"
  ok ".env written to $env_file (mode 600)"
}

# -----------------------------------------------------------------------------
# 4. Build
# -----------------------------------------------------------------------------
build_project() {
  step "Building project"
  cd "$INSTALL_DIR"
  sudo -u "$INSTALL_USER" npm install --silent --no-audit --no-fund
  sudo -u "$INSTALL_USER" npm run build --silent
  ok "Build complete"
}

# -----------------------------------------------------------------------------
# 5. Doctor (smoke test)
# -----------------------------------------------------------------------------
run_doctor() {
  step "Running diagnostics"
  cd "$INSTALL_DIR"
  if sudo -u "$INSTALL_USER" -E npx --yes tsx src/cli/doctor.ts; then
    ok "Doctor checks passed"
  else
    warn "Doctor found issues — review above. Continuing anyway."
    if ! confirm "Continue with installation?" "Y"; then
      die "Installation aborted."
    fi
  fi
}

# -----------------------------------------------------------------------------
# 6. systemd
# -----------------------------------------------------------------------------
install_systemd() {
  step "Installing systemd units"

  # Pre-create data/ directory so systemd's ReadWritePaths doesn't fail on first run
  mkdir -p "$INSTALL_DIR/data"
  chown "$INSTALL_USER:$INSTALL_USER" "$INSTALL_DIR/data"

  local svc_src="$INSTALL_DIR/systemd/chatwoot-holidays.service"
  local timer_src="$INSTALL_DIR/systemd/chatwoot-holidays.timer"
  local svc_dst="/etc/systemd/system/chatwoot-holidays.service"
  local timer_dst="/etc/systemd/system/chatwoot-holidays.timer"

  sed -e "s|__USER__|$INSTALL_USER|g" \
      -e "s|__INSTALL_DIR__|$INSTALL_DIR|g" \
      "$svc_src" > "$svc_dst"

  cp "$timer_src" "$timer_dst"

  systemctl daemon-reload
  systemctl enable --now chatwoot-holidays.timer
  ok "Timer enabled and started"

  echo
  systemctl list-timers chatwoot-holidays.timer --no-pager | head -3 || true
}

# -----------------------------------------------------------------------------
# 7. First run
# -----------------------------------------------------------------------------
first_run() {
  step "Capturing initial inbox snapshot"
  if systemctl start chatwoot-holidays.service; then
    ok "First run completed"
  else
    warn "First run failed. Check: journalctl -u chatwoot-holidays.service -n 30"
  fi
}

# -----------------------------------------------------------------------------
# 8. Done
# -----------------------------------------------------------------------------
done_message() {
  cat <<EOF

${GREEN}${BOLD}🎉 Installation complete!${NC}

${BOLD}Useful commands:${NC}
  Status:        sudo systemctl status chatwoot-holidays.timer
  Live logs:     sudo journalctl -u chatwoot-holidays.service -f
  Run now:       sudo systemctl start chatwoot-holidays.service
  Re-diagnose:   cd $INSTALL_DIR && npm run doctor
  Edit config:   sudo nano $INSTALL_DIR/.env  (then: sudo systemctl daemon-reload)

${BOLD}Custom holidays (company recess, etc.):${NC}
  Edit:          sudo nano $INSTALL_DIR/holidays-custom.json
  Format:        { "holidays": { "2026-12-24": "Christmas Eve" } }

${BOLD}Documentation:${NC}
  $REPO_URL

${YELLOW}Note:${NC} The first daily run is scheduled for 00:05 (system timezone).
To change, edit /etc/systemd/system/chatwoot-holidays.timer

EOF
}

# -----------------------------------------------------------------------------
# Main
# -----------------------------------------------------------------------------
main() {
  banner
  preflight
  get_source
  configure_env
  build_project
  run_doctor
  install_systemd
  first_run
  done_message
}

main "$@"

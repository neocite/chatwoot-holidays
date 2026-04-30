#!/usr/bin/env bash
#
# chatwoot-holidays uninstaller
# Removes systemd units and (optionally) the install directory.
# Restores original Chatwoot inbox configuration before exit.
#

set -euo pipefail

INSTALL_DIR="${INSTALL_DIR:-/opt/chatwoot-holidays}"

RED=$'\033[0;31m'
GREEN=$'\033[0;32m'
YELLOW=$'\033[1;33m'
NC=$'\033[0m'

if [[ $EUID -ne 0 ]]; then
  echo "${RED}Must run as root.${NC}" >&2
  exit 1
fi

echo "chatwoot-holidays uninstaller"
echo

# 1. Restore inboxes to their original state before removing
if [[ -f "$INSTALL_DIR/.env" && -f "$INSTALL_DIR/dist/index.js" ]]; then
  echo "Restoring inboxes to their original state (one final non-holiday run)..."
  if sudo -u "$(stat -c '%U' "$INSTALL_DIR")" /usr/bin/node "$INSTALL_DIR/dist/index.js"; then
    echo "${GREEN}✓ Inboxes restored${NC}"
  else
    echo "${YELLOW}⚠ Could not restore. You may need to manually fix your inbox config in Chatwoot.${NC}"
  fi
fi

# 2. Stop & disable systemd
if systemctl is-enabled --quiet chatwoot-holidays.timer 2>/dev/null; then
  systemctl disable --now chatwoot-holidays.timer
  echo "${GREEN}✓ Timer stopped and disabled${NC}"
fi

rm -f /etc/systemd/system/chatwoot-holidays.service
rm -f /etc/systemd/system/chatwoot-holidays.timer
systemctl daemon-reload
echo "${GREEN}✓ systemd units removed${NC}"

# 3. Remove install dir
read -r -p "Remove $INSTALL_DIR including .env and snapshots? [y/N]: " answer
if [[ "${answer,,}" == "y" ]]; then
  rm -rf "$INSTALL_DIR"
  echo "${GREEN}✓ $INSTALL_DIR removed${NC}"
else
  echo "Kept $INSTALL_DIR. Remove manually with: sudo rm -rf $INSTALL_DIR"
fi

echo
echo "${GREEN}Uninstall complete.${NC}"

#!/bin/bash
# Puts the photo check on the Ghee server, next to Ghee. Can be run again after a change.
# It reads the OpenRouter key from ~/ghee.env on the server and never shows it. To take everything away again: install.sh remove
set -euo pipefail
cd "$(dirname "$0")"; C=/etc/caddy/Caddyfile; OLD=/etc/caddy/Caddyfile.before-label-check

reload() { sudo caddy validate --adapter caddyfile --config $C >/dev/null 2>&1 && sudo systemctl reload caddy; }

if [ "${1:-}" = remove ]; then
  sudo sed -i '/^\t# label check: start$/,/^\t# label check: end$/d' $C; reload
  sudo systemctl disable --now label-check; sudo rm -rf /etc/systemd/system/label-check.service /opt/label-check /etc/label-check; sudo systemctl daemon-reload
  echo "The photo check is off the server. Ghee was not touched."; exit
fi

sudo install -d -m 755 /opt/label-check; sudo install -m 644 label-check.py /opt/label-check/label-check.py
sudo install -d -m 700 /etc/label-check; sudo touch /etc/label-check/settings
sed -n 's/^OPENAI_API_KEY=//p' ~/ghee.env | head -n 1 | tr -d '\r\n"' | sudo sh -c 'umask 077; cat > /etc/label-check/key'
echo "key length: $(sudo cat /etc/label-check/key | wc -c)"

sudo tee /etc/systemd/system/label-check.service >/dev/null <<'U'
[Unit]
Description=Photo check of foodcompliance.github.io
Wants=network-online.target
After=network-online.target

[Service]
ExecStart=/usr/bin/python3 -I /opt/label-check/label-check.py
EnvironmentFile=-/etc/label-check/settings
LoadCredential=key:/etc/label-check/key
StateDirectory=label-check
DynamicUser=yes
Restart=always
RestartSec=3
MemoryMax=350M
TasksMax=40
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
RestrictNamespaces=yes
LockPersonality=yes
CapabilityBoundingSet=
SystemCallFilter=@system-service
IPAddressDeny=169.254.169.254

[Install]
WantedBy=multi-user.target
U
sudo systemctl daemon-reload; sudo systemctl enable label-check >/dev/null 2>&1; sudo systemctl restart label-check

# one more path in the web gateway. The file as it was is kept, and put back when the new one is not valid
if ! grep -q 'label check: start' $C; then
  sudo cp -p $C $OLD
  sudo sed -i '1a\	# label check: start\n\thandle /label-check/* {\n\t\treverse_proxy 127.0.0.1:8790\n\t}\n\t# label check: end' $C
  reload || { sudo cp -p $OLD $C; echo "The web gateway did not take the new path, so its old settings are back."; exit 1; }
fi
sleep 2; systemctl is-active label-check caddy; curl -s -m 5 http://127.0.0.1:8790/label-check/left; echo

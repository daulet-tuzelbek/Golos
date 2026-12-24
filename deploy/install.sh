#!/usr/bin/env bash
# Установка или обновление голосовалки на Ubuntu/Debian рядом с другими сайтами nginx.
# curl -fsSL https://raw.githubusercontent.com/daulet-tuzelbek/golos/main/deploy/install.sh | sudo bash
# Свой домен: ... | sudo DOMAIN=vote.example.com bash
set -euo pipefail
{ # весь скрипт читается целиком до запуска
[ "$(id -u)" = 0 ] || { echo "Запустите через sudo"; exit 1; }
REPO=${REPO:-https://github.com/daulet-tuzelbek/golos.git}
APP=/srv/golos; DATA=/var/lib/golos; PORT=3010
mkdir -p /srv
IP=$(curl -fsS -m 3 -H 'Metadata-Flavor: Google' http://metadata.google.internal/computeMetadata/v1/instance/network-interfaces/0/access-configs/0/external-ip 2>/dev/null || curl -fsS https://api.ipify.org)
DOMAIN=${DOMAIN:-golos.$(echo "$IP" | tr . -).sslip.io}
export DEBIAN_FRONTEND=noninteractive
if command -v ss >/dev/null && ss -ltnp | grep -E ':(80|443) ' | grep -qv nginx; then echo "Порт 80 или 443 занят не nginx. Ничего не меняю."; exit 1; fi
FREE=$(df -Pm /srv | awk 'NR==2{print $4}')
if [ "$FREE" -lt 100 ]; then echo "На диске свободно только $FREE МБ, нужно хотя бы 100. Освободите место и запустите снова. Ничего не меняю."; exit 1; fi
MISS=""; for c in nginx certbot git curl openssl; do command -v $c >/dev/null || MISS="$MISS $c"; done
APT="apt-get -o DPkg::Lock::Timeout=300"
if [ -n "$MISS" ]; then echo "Доустанавливаю:$MISS"; $APT update -q; $APT install -yq $MISS ca-certificates; fi
if ! node -v 2>/dev/null | grep -qE '^v(1[89]|[2-9][0-9])'; then curl -fsSL https://deb.nodesource.com/setup_22.x | bash -; $APT install -yq nodejs; fi
id golos >/dev/null 2>&1 || useradd -r -s /usr/sbin/nologin golos
install -d -o golos -m 700 "$DATA"
if [ -d "$APP/.git" ]; then git -C "$APP" pull -q --ff-only; else git clone -q "$REPO" "$APP"; fi
[ -f /etc/golos.env ] || (umask 077; echo "ADMIN_KEY=$(openssl rand -hex 8)" > /etc/golos.env)
cat > /etc/systemd/system/golos.service <<EOF
[Unit]
Description=Golos voting
After=network.target
[Service]
User=golos
Environment=PORT=$PORT HOST=127.0.0.1 DATA_DIR=$DATA
EnvironmentFile=/etc/golos.env
ExecStart=$(command -v node) $APP/server.js
StandardOutput=null
Restart=always
RestartSec=2
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$DATA
PrivateTmp=true
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload; systemctl enable -q golos; systemctl restart golos
SITE=/etc/nginx/sites-available/golos; CERT=/etc/letsencrypt/live/$DOMAIN
proxy() { echo "  access_log off; client_max_body_size 3m;
  location /.well-known/acme-challenge/ { root /var/www/html; }
  location / { proxy_pass http://127.0.0.1:$PORT; proxy_set_header Host \$host; proxy_set_header X-Forwarded-Proto \$scheme; }"; }
if [ ! -f "$CERT/fullchain.pem" ]; then
  echo "server { listen 80; server_name $DOMAIN;
$(proxy)
}" > "$SITE"
  ln -sf "$SITE" /etc/nginx/sites-enabled/golos; nginx -t; systemctl reload nginx; sleep 2; mkdir -p /var/www/html
  certbot certonly --webroot -w /var/www/html -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --deploy-hook 'systemctl reload nginx'
fi
echo "server { listen 80; server_name $DOMAIN; access_log off;
  location /.well-known/acme-challenge/ { root /var/www/html; }
  location / { return 301 https://$DOMAIN\$request_uri; }
}
server { listen 443 ssl; server_name $DOMAIN;
  ssl_certificate $CERT/fullchain.pem; ssl_certificate_key $CERT/privkey.pem;
$(proxy)
}" > "$SITE"
ln -sf "$SITE" /etc/nginx/sites-enabled/golos; nginx -t; systemctl reload nginx
sleep 2; curl -fsS "https://$DOMAIN/api/state" >/dev/null
. /etc/golos.env
echo; echo "Готово!"; echo "Обе ссылки с ключом, никому не показывайте."; echo "Главный экран (компьютер):  https://$DOMAIN/#$ADMIN_KEY"; echo "Счёт для админа (телефон):  https://$DOMAIN/admin#$ADMIN_KEY"
exit 0; }

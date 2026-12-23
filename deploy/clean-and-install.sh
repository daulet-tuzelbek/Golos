#!/usr/bin/env bash
# Освобождает место (только системные журналы и кэши), затем ставит голосовалку.
# Не трогает: /srv, /var/lib/speakline, /var/backups, /home, журналы nginx.
{
[ "$(id -u)" = 0 ] || { echo "Запустите через sudo"; exit 1; }
free_mb() { df -Pm / | awk 'NR==2{print $4}'; }
B=$(free_mb); echo "Свободно сейчас: $B МБ"
for i in $(seq 24); do pgrep -x 'apt|apt-get|unattended-upgr|dpkg' >/dev/null || break; [ "$i" = 1 ] && echo "Жду, пока закончится системное обновление (до 2 минут)…"; sleep 5; done
if command -v journalctl >/dev/null; then journalctl --vacuum-size=50M >/dev/null 2>&1; fi
find /var/log -xdev -path /var/log/nginx -prune -o -type f \( -name '*.gz' -o -name '*.[0-9]' -o -name '*.old' \) -print0 2>/dev/null | xargs -0r rm -f
if ! pgrep -x 'apt|apt-get|unattended-upgr|dpkg' >/dev/null; then
  rm -f /var/cache/apt/archives/*.deb /var/cache/apt/archives/partial/* /var/cache/apt/*.bin
  find /var/lib/apt/lists -mindepth 1 -type f ! -name lock -delete 2>/dev/null
else echo "Системное обновление ещё идёт, его кэш не трогаю."; fi
rm -rf /root/.npm/_cacache
if command -v snap >/dev/null; then LANG=C snap list --all 2>/dev/null | awk '$NF ~ /disabled/{print $1, $3}' | while read -r n r; do snap remove "$n" --revision="$r" </dev/null >/dev/null 2>&1; done; fi
A=$(free_mb); echo "Свободно после очистки: $A МБ"
if [ "$A" -lt 100 ]; then
  echo; echo "Места всё ещё мало. Сделайте скриншот этого списка:"
  df -h /; df -i / | tail -1; echo "Папки:"; du -xh / --max-depth=3 2>/dev/null | sort -rh | head -18
  echo "Большие файлы:"; find / -xdev -type f -size +100M -printf '%s %p\n' 2>/dev/null | sort -rn | head -10 | awk '{printf "%d МБ  %s\n", $1/1048576, $2}'
  exit 1
fi
curl -fsSL https://raw.githubusercontent.com/daulet-tuzelbek/golos/main/deploy/install.sh | bash
exit
}

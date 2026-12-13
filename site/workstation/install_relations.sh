#!/bin/bash
# Installs the competitors-and-industry-relations release on the research workstation (/opt/gaapminder).
# Run through SSM Run Command as root. Aborts without changing anything if any replaced file differs from the
# version this release was built against (another session may have changed it), or if the bundle is altered.
set -euo pipefail
umask 027
cd /opt/gaapminder
s=$(mktemp -d); trap 'rm -rf "$s"' EXIT
aws s3 cp s3://gaapminder-academic-859609798136-us-east-1/app/relations-sims.tgz "$s/bundle" --only-show-errors
echo "db0924e5fdbe650fd657ea148bb7bde80cc13b742ba7bfe157e26148dba3a908  $s/bundle" | sha256sum -c -
cat > "$s/base.sha256" <<'HASHES'
d6ac21f323fa9852dcf943c72e7089919ccd7ab7b7e69a9b9c4b93e4c69cf0cd  country_lab/forecast.py
dc82d2bc21199b0f3afb21d1df53f51bbdca25c0bafae203b535c9a3f16db94e  country_lab/equity_tools.py
ce83b05fe2e771de3f586b53bdbb78f78672134ee84008a9a3b4577656642f5b  country_lab/investments.py
ba9dfb21cc1283507c694b729bd25161e1ac74cf79060f79071aa1ee745ef7e6  static/equities/forecast.js
55076c4771876cd495f5c5bfce64abb887aaed711e41bd471448d160f30e239d  static/equities/workspace.js
2fe7ad3298bfe2cfab3f6dd17a8262e8144c09f9e1ee80a924d1f2d1151f2be8  static/equities/investment_charts.js
4be3a2f2fd934b0b1bde1f2733f46ea009d0197421eb32cff82500638cf877a3  static/equities/techan-theme.css
45245236bd2393f2bb756c73a41bb3c7f3b85092cc30794e59335264900db2df  templates/investments.html
ccdf044c3582be4636994ca38f7b4c3dda87b4269f160538d44765a97d023c8b  templates/equities.html
8147cf234d1f5fea35c10aada01ab4ef99198eafef1507ae6ae4503e7c323aac  templates/forecast.html
9ee611963b8f18ccd2671502981ff5fbd3d90f5cc8628369086ad632d6f3c584  static/equities/equilibrium-atlas.html
HASHES
sha256sum -c "$s/base.sha256"
for f in country_lab/industry_relations.py country_lab/simulation_relations.py static/equities/investment_relations.js static/equities/atlas-relations.js; do
  if [ -e "$f" ]; then echo "refusing: $f already exists"; exit 1; fi
done
mkdir -p backup-pre-relations
while read -r _ f; do install -D -m 0640 -g gaaplab "$f" "backup-pre-relations/$f"; done < "$s/base.sha256"
mkdir "$s/files" && tar --no-same-owner -xzf "$s/bundle" -C "$s/files"
chgrp -R gaaplab "$s/files" && chmod -R g+rX,o-rwx "$s/files"
cp -a "$s/files/." /opt/gaapminder/
venv/bin/python - <<'PY'
from pathlib import Path
p = Path('/opt/gaapminder/static/equities/equilibrium-atlas.html'); s = p.read_text(encoding='utf-8')
tag = '<script src="/static/equities/atlas-relations.js?v=rel1"></script>'
if tag not in s:
    i = s.rfind('</body>'); p.write_text(s[:i] + tag + s[i:], encoding='utf-8')
print('atlas companion linked')
PY
runuser -u gaaplab -- env DJANGO_SETTINGS_MODULE=cloud_settings GAAP_INVESTMENT_DATA=/opt/gaapminder/investment-data venv/bin/python -m django check
systemctl restart gaapminder-research gaapminder-web
curl --retry 15 --retry-all-errors --retry-delay 2 -fsS http://127.0.0.1:8771/investments/ -o /dev/null
for p in '/api/invest/query?view=competitors&gvkey=012141' '/api/forecast/run?level=firm&year=2025&country=USA&currency=USD&key=012141&horizon=3&shock=0&rival_shock=0&expense=0' '/static/equities/atlas-relations.js' '/static/equities/investment_relations.js'; do
  printf '%s ' "$p"; curl -s -o /dev/null -w '%{http_code} %{size_download}\n' "http://127.0.0.1:8771$p"
done
systemctl is-active gaapminder-research gaapminder-web

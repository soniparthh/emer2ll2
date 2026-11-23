#!/usr/bin/env bash
# LegalLens quick bring-up for a fresh pod / new environment id.
# Run:  bash /app/scripts/dev_setup.sh
set -e

echo "[1/6] Backend deps (node_modules is gitignored, missing after a fresh pull)..."
cd /app/backend && yarn install --silent

echo "[2/6] Frontend deps..."
cd /app/frontend && yarn install --silent

echo "[3/6] Ensuring /app/backend/.env exists (gitignored -> never in a pull)..."
if [ ! -f /app/backend/.env ]; then
  printf 'PORT=8001\nSUPABASE_URL=\nSUPABASE_ANON_KEY=\nSUPABASE_SERVICE_ROLE_KEY=\nGEMINI_API_KEY=\n' > /app/backend/.env
  echo "    -> Created template .env. FILL IN Supabase creds before Supabase features work."
fi

echo "[4/6] Installing Node backend supervisor program (default one runs Python uvicorn - wrong for Node)..."
cat > /etc/supervisor/conf.d/legallens_backend.conf <<'CONF'
[program:legallens_backend]
command=node server.js
directory=/app/backend
autostart=true
autorestart=true
startretries=3
stderr_logfile=/var/log/supervisor/legallens_backend.err.log
stdout_logfile=/var/log/supervisor/legallens_backend.out.log
stopasgroup=true
killasgroup=true
CONF

echo "[5/6] Reloading supervisor..."
sudo supervisorctl stop backend 2>/dev/null || true
sudo supervisorctl reread
sudo supervisorctl update
sudo supervisorctl restart legallens_backend frontend

echo "[6/6] Health check..."
sleep 2
curl -s localhost:8001/api/v1/health && echo
echo "Done. Frontend :3000  |  Backend :8001 (/api/v1)"

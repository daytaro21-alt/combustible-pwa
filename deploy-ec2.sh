#!/usr/bin/env bash
set -euo pipefail

echo "=================================================================="
echo " Costa Transport E.I.R.L. — Despliegue Todo-en-Uno en AWS EC2"
echo "=================================================================="

# 1. Instalar Docker y Docker Compose plugin si no están presentes (Ubuntu 22.04/24.04)
if ! command -v docker >/dev/null 2>&1; then
  echo "[1/4] Instalando Docker Engine y Docker Compose..."
  sudo apt-get update -y
  sudo apt-get install -y ca-certificates curl gnupg
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER" || true
else
  echo "[1/4] Docker ya instalado."
fi

# 2. Crear swap de 2 GB si la instancia es t3.micro / t2.micro (1 GB RAM) para compilar Vite sin quedarse sin memoria
if [ ! -f /swapfile ] && [ "$(free -m | awk '/Mem:/ {print $2}')" -lt 1800 ]; then
  echo "[2/4] Detectada instancia con <2GB RAM: creando swap de 2GB para compilación segura..."
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
else
  echo "[2/4] Memoria RAM / Swap verificada."
fi

# 3. Crear archivo .env para Docker Compose con secretos seguros aleatorios si aún no existe
if [ ! -f .env ]; then
  echo "[3/4] Generando .env con secretos seguros y usuarios iniciales..."
  PG_PASS=$(openssl rand -hex 16)
  JWT_KEY=$(openssl rand -hex 32)
  cat > .env <<EOF
APP_PORT=80
POSTGRES_PASSWORD=${PG_PASS}
JWT_SECRET=${JWT_KEY}
ADMIN_EMAIL=daytaro21@hotmail.com
ADMIN_INITIAL_PASSWORD=CostaAdmin2026!
FIELD_EMAIL=daytaro21@gmail.com
FIELD_INITIAL_PASSWORD=CostaCampo2026!
EOF
  chmod 600 .env
  echo "  -> Secretos generados en .env (puedes cambiar las contraseñas editando .env)."
else
  echo "[3/4] Usando .env existente."
fi

# 4. Construir y levantar PostgreSQL 16 + API Node.js + Frontend Nginx
echo "[4/4] Compilando e iniciando contenedores (db, api, web)..."
sudo docker compose up -d --build

echo ""
echo "=================================================================="
echo " ¡DESPLIEGUE COMPLETADO EN ESTA INSTANCIA AWS EC2!"
echo "=================================================================="
PUBLIC_IP=$(curl -s http://checkip.amazonaws.com || echo "TU-IP-PUBLICA-EC2")
echo " URL del sistema: http://${PUBLIC_IP}"
echo ""
echo " Credenciales iniciales configuradas:"
echo "   Admin (Oficina + Combustible + Almacén):"
echo "     Correo:     daytaro21@hotmail.com"
echo "     Contraseña: CostaAdmin2026!  (cámbiala desde Catálogos -> Usuarios)"
echo ""
echo "   Usuario de Campo (Solo Despacho Combustible):"
echo "     Correo:     daytaro21@gmail.com"
echo "     Contraseña: CostaCampo2026!"
echo "=================================================================="

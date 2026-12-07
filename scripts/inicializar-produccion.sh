#!/usr/bin/env bash
# ============================================================
# Inicialización de producción · MediTec-ITS
#
# Deja el sistema completamente limpio: solo los roles base, los
# tipos de paciente y el primer administrador. Todo lo demás se
# captura después por la interfaz.
#
# Uso:
#   ./scripts/inicializar-produccion.sh
#
# ATENCIÓN: borra TODOS los datos de la base de datos. Es para
# un arranque en limpio (primera instalación o entrega).
# ============================================================

set -euo pipefail

cd "$(dirname "$0")/.."

echo "=============================================="
echo " Inicialización de producción · MediTec-ITS"
echo "=============================================="
echo ""
echo "Este proceso elimina todos los datos actuales de la"
echo "base de datos (usuarios, pacientes, citas, inventario,"
echo "horarios y catálogos) y deja solo los datos iniciales."
echo ""
# Con --confirmar se salta la pregunta (útil para automatizar)
if [ "${1:-}" = "--confirmar" ]; then
  confirmacion="si"
else
  read -r -p "¿Continuar? Escribe 'si' para confirmar: " confirmacion
fi

if [ "$confirmacion" != "si" ]; then
  echo "Proceso cancelado. No se modificó nada."
  exit 0
fi

echo ""
echo "1/4 · Deteniendo servicios y eliminando la base de datos…"
docker compose down -v

echo ""
echo "2/4 · Levantando MySQL con el esquema nuevo…"
docker compose up -d db
echo "      Esperando a que MySQL esté listo…"
for intento in $(seq 1 30); do
  if docker compose exec -T db mysqladmin ping -uroot -p"${CONTRASENA_BD:-rootpassword}" --silent > /dev/null 2>&1; then
    break
  fi
  sleep 2
done

echo ""
echo "3/4 · Levantando el backend y el frontend…"
docker compose up -d --build

echo ""
echo "4/4 · Creando los datos iniciales…"
# Se espera a que MySQL acepte consultas reales antes de inicializar:
# el contenedor puede estar "arriba" pero aún terminando de arrancar
for intento in $(seq 1 30); do
  if docker compose exec -T db mysql -uroot -p"${CONTRASENA_BD:-rootpassword}" -N -e "SELECT 1" > /dev/null 2>&1; then
    break
  fi
  echo "      Esperando a que MySQL esté listo… ($intento/30)"
  sleep 2
done
docker compose exec -T backend npm run crear:admin

echo ""
echo "=============================================="
echo " Sistema inicializado"
echo "=============================================="
echo ""
echo "Quedan creados:"
echo "  · Los 5 roles base del sistema"
echo "  · Los tipos de paciente (Alumno y Docente)"
echo "  · El primer administrador (arriba se muestra su contraseña)"
echo ""
echo "Guárdala ahora: no se volverá a mostrar."
echo ""
echo "Accede en: http://localhost:8080"

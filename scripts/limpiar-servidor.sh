#!/usr/bin/env bash
# ============================================================
# Limpieza del servidor · MediTec-ITS
#
# Elimina por completo la versión anterior del sistema para poder
# desplegar desde cero: detiene los contenedores, borra los
# volúmenes (base de datos incluida) y las imágenes del proyecto,
# y deja la carpeta de producción limpia.
#
# Uso (en el servidor):
#   ./scripts/limpiar-servidor.sh
#
# ATENCIÓN: borra TODOS los datos del sistema en el servidor.
# Es para un arranque en limpio (primera instalación o entrega).
# ============================================================

set -euo pipefail

RUTA_PRODUCCION="${RUTA_PRODUCCION:-/home/carloslnx/meditec-prod}"

echo "=============================================="
echo " Limpieza del servidor · MediTec-ITS"
echo "=============================================="
echo ""
echo "Se eliminará:"
echo "  · Los contenedores del sistema"
echo "  · Los volúmenes (base de datos incluida)"
echo "  · Las imágenes Docker del proyecto"
echo "  · La carpeta de producción: $RUTA_PRODUCCION"
echo ""
read -r -p "¿Continuar? Escribe 'si' para confirmar: " confirmacion

if [ "$confirmacion" != "si" ]; then
  echo "Proceso cancelado. No se modificó nada."
  exit 0
fi

echo ""
echo "1/4 · Deteniendo contenedores y eliminando volúmenes…"
if [ -d "$RUTA_PRODUCCION" ]; then
  cd "$RUTA_PRODUCCION"
  # --rmi local elimina las imágenes que creó este proyecto (no las de otros)
  docker compose down -v --rmi local || true
else
  echo "      (la carpeta no existe, se continúa)"
fi

echo ""
echo "2/4 · Deteniendo contenedores huérfanos del proyecto…"
# Si el compose ya no existe pero quedaron contenedores con el prefijo
# del proyecto, se detienen y eliminan por su nombre.
for contenedor in meditec_mysql meditec_api meditec_web; do
  if docker ps -a --format '{{.Names}}' | grep -qx "$contenedor"; then
    docker rm -f "$contenedor" > /dev/null 2>&1 || true
    echo "      eliminado: $contenedor"
  fi
done

echo ""
echo "3/4 · Eliminando la carpeta de producción…"
rm -rf "$RUTA_PRODUCCION"
echo "      eliminada: $RUTA_PRODUCCION"

echo ""
echo "4/4 · Limpiando imágenes y caché huérfanas…"
# Solo lo que no usa ningún contenedor; no se tocan las imágenes
# de otros proyectos del servidor
docker image prune -f > /dev/null 2>&1 || true
docker builder prune -f > /dev/null 2>&1 || true

echo ""
echo "=============================================="
echo " Servidor limpio"
echo "=============================================="
echo ""
echo "Ahora haz push de la rama main desde tu equipo:"
echo "  git push origin main"
echo ""
echo "El workflow de GitHub Actions:"
echo "  1. Recreará la carpeta $RUTA_PRODUCCION"
echo "  2. Construirá las imágenes desde cero"
echo "  3. Creará la base de datos con su esquema"
echo "  4. Generará los datos iniciales (roles y administrador)"
echo "  5. Verificará que el sistema responde"
echo ""

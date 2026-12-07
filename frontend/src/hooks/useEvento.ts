import { useEffect } from 'react';
import { suscribir, type TipoEvento } from '../services/eventos.service';

/* ============================================================
   useEvento · actualización en tiempo real

   Cuando ocurre un cambio en el servidor (alta, edición o baja de
   usuarios, citas, medicamentos, catálogos, planes u horarios), se
   ejecuta la función que se pase. La pantalla vuelve a pedir sus
   datos y se actualiza sola, sin recargar.

   Uso:
     useEvento(['usuario:creado', 'usuario:eliminado'], cargar);
   ============================================================ */

/**
 * Ejecuta `alCambiar` cada vez que el servidor avisa de un cambio
 * de los tipos indicados. Se puede pasar un tipo o varios.
 */
export function useEvento(
  tipo: TipoEvento | TipoEvento[],
  alCambiar: () => void,
): void {
  useEffect(() => {
    const tipos = Array.isArray(tipo) ? tipo : [tipo];
    const cancelaciones = tipos.map((tipoEvento) => suscribir(tipoEvento, alCambiar));
    return () => cancelaciones.forEach((cancelar) => cancelar());
  }, [tipo, alCambiar]);
}

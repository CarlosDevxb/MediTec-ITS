import { Router } from 'express';
import { verificarToken } from '../middleware/verificarToken';
import { escucharEventos } from '../utils/eventos';

/**
 * Eventos en tiempo real (Server-Sent Events).
 *
 *   GET /api/eventos  → mantiene una conexión abierta por la que se avisan
 *                       los cambios de los módulos de administración
 *                       (usuarios, citas, medicamentos, catálogos, planes y
 *                       horarios), para que los paneles abiertos se
 *                       actualicen sin recargar.
 *
 * Solo usuarios autenticados: los eventos son señales sin datos personales.
 */
const rutas = Router();

rutas.get('/', verificarToken, (req, res) => {
  escucharEventos(res);
});

export default rutas;

import rateLimit from 'express-rate-limit';
import type { Request } from 'express';

/**
 * Límite de peticiones a la API.
 *
 * Tres reglas distintas según lo que se haga:
 *   · `limitadorAuth`     — intentos de inicio de sesión (fuerza bruta)
 *   · `limitadorLectura`  — consultas: listados, filtros, disponibilidad
 *   · `limitadorEscritura`— altas, ediciones y borrados
 *
 * La cuota es **por persona** (IP real del cliente, que Express toma del
 * proxy gracias a `trust proxy`), no por todo el equipo detrás del mismo
 * servidor. En desarrollo se puede desactivar con `RATE_LIMIT_DESHABILITADO=true`.
 */

/** Desactiva los límites (útil al hacer pruebas manuales intensivas) */
const desactivado = process.env.RATE_LIMIT_DESHABILITADO === 'true';

/** Minutos que faltan para que se restablezca la cuota */
function minutosRestantes(req: Request): number {
  const restante = (req as { rateLimit?: { resetTime?: Date } }).rateLimit?.resetTime;
  if (!restante) return 0;
  const segundos = Math.max(0, Math.round((restante.getTime() - Date.now()) / 1000));
  return Math.max(1, Math.ceil(segundos / 60));
}

/** Mensaje con el tiempo de espera, para que la interfaz pueda avisar bien */
function mensajeDeLimite(req: Request, texto: string): { error: string } {
  const minutos = minutosRestantes(req);
  return {
    error:
      minutos > 0
        ? `${texto} Intenta de nuevo en ${minutos} minuto${minutos === 1 ? '' : 's'}.`
        : `${texto} Intenta de nuevo en unos momentos.`,
  };
}

/** Opciones comunes: cuota por IP real y mensaje con el tiempo de espera */
const base = {
  standardHeaders: true as const,
  legacyHeaders: false as const,
  // La cuota es por IP real del cliente: Express la toma de la cabecera que
  // envía nginx gracias a `trust proxy`
  skip: (req: Request) =>
    // La conexión de eventos en tiempo real se mantiene abierta y no debe
    // consumir cuota de peticiones
    desactivado || req.path.startsWith('/eventos'),
};

/**
 * Intentos de inicio de sesión (10 / 15 min por IP).
 * Protege contra fuerza bruta sobre las credenciales.
 */
export const limitadorAuth = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    error: 'Demasiados intentos de inicio de sesión. Intenta de nuevo en 15 minutos.',
  },
});

/**
 * Consultas (1200 / 15 min por IP).
 * Los listados, filtros y la disponibilidad se consultan mucho al usar la
 * aplicación; el tope es alto a propósito para no estorbar el trabajo normal.
 */
export const limitadorLectura = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 1200,
  message: (req: Request) =>
    mensajeDeLimite(req, 'Demasiadas consultas seguidas.'),
});

/**
 * Altas, ediciones y borrados (300 / 15 min por IP).
 * Cambian datos, así que su límite es más ajustado que el de las consultas.
 */
export const limitadorEscritura = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: (req: Request) =>
    mensajeDeLimite(req, 'Demasiados cambios seguidos.'),
});

/** Mensaje de límite para el servidor (sin acceso a la petición) */
export const mensajeLimiteServidor = {
  error: 'Demasiadas peticiones. Intenta más tarde.',
};

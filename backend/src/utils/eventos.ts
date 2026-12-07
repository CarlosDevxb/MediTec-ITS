import type { Response } from 'express';

/**
 * Eventos en tiempo real (SSE).
 *
 * Cuando cambia un dato de los módulos de administración (usuarios, citas,
 * medicamentos, catálogos, planes u horarios) se avisa por este canal a los
 * paneles que están abiertos, para que se actualicen sin recargar.
 *
 * Los eventos son **señales**, no datos: solo dicen qué cambió y cuándo, sin
 * incluir información personal ni clínica. Quien recibe el aviso vuelve a
 * pedir la información que le interesa por los canales normales, que ya
 * aplican sus permisos.
 */

/** Tipos de evento que se emiten en la aplicación */
export type TipoEvento =
  | 'usuario:creado'
  | 'usuario:actualizado'
  | 'usuario:eliminado'
  | 'usuario:estatus'
  | 'rol:creado'
  | 'rol:actualizado'
  | 'rol:eliminado'
  | 'paciente:creado'
  | 'paciente:actualizado'
  | 'cita:creada'
  | 'cita:actualizada'
  | 'cita:cancelada'
  | 'consulta:creada'
  | 'medicamento:creado'
  | 'medicamento:actualizado'
  | 'medicamento:importado'
  | 'catalogo:creado'
  | 'catalogo:actualizado'
  | 'catalogo:eliminado'
  | 'catalogo:consolidado'
  | 'plan:creado'
  | 'plan:actualizado'
  | 'horario:creado'
  | 'horario:actualizado'
  | 'horario:eliminado';

export interface Evento {
  tipo: TipoEvento;
  /** Momento del cambio (ISO) */
  cuando: string;
}

/** Conexiones abiertas de los clientes que están escuchando */
const clientes = new Set<Response>();

/** Intervalo para mantener viva la conexión (los proxies cortan la inactividad) */
const LATIDO_MS = 25_000;

/**
 * Empieza a enviar eventos a un cliente.
 * Se llama desde `GET /api/eventos`, que mantiene la conexión abierta.
 */
export function escucharEventos(res: Response): void {
  // Cabeceras de Server-Sent Events
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    // Evita que nginx o el navegador buffericen la respuesta
    'X-Accel-Buffering': 'no',
  });

  // Confirmación de la conexión, para que el cliente sepa que está activa
  res.write('event: conectado\ndata: {}\n\n');
  clientes.add(res);

  // Un aviso periódico impide que el proxy cierre la conexión por inactividad
  const latido = setInterval(() => {
    res.write(': latido\n\n');
  }, LATIDO_MS);

  res.on('close', () => {
    clearInterval(latido);
    clientes.delete(res);
  });
}

/**
 * Avisa a todos los paneles abiertos de que algo cambió.
 * No se envían datos: cada panel vuelve a consultar lo que le interesa.
 */
export function emitirEvento(tipo: TipoEvento): void {
  if (clientes.size === 0) return;

  const evento: Evento = { tipo, cuando: new Date().toISOString() };
  const mensaje = `event: ${tipo}\ndata: ${JSON.stringify(evento)}\n\n`;

  for (const cliente of clientes) {
    try {
      cliente.write(mensaje);
    } catch {
      // Una conexión caída se retira en su evento 'close'
      clientes.delete(cliente);
    }
  }
}

/** Cuántos paneles están escuchando (para diagnóstico) */
export function clientesConectados(): number {
  return clientes.size;
}

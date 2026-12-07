/* ============================================================
   EVENTOS EN TIEMPO REAL · cliente SSE

   Cuando cambia un dato de los módulos de administración (usuarios,
   citas, medicamentos, catálogos, planes u horarios), el servidor
   avisa por aquí y los paneles abiertos se actualizan sin recargar.

   Los eventos son señales: solo dicen qué cambió, nunca datos
   personales ni clínicos. Cada pantalla vuelve a pedir lo que le
   interesa por los canales normales, con sus permisos.

   Se usa `fetch` con stream en lugar de `EventSource` porque este
   último no permite enviar la cabecera de autorización.
   ============================================================ */

const API_URL = (import.meta.env.PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const BASE_API = `${API_URL}/api`;

/** Tipos de evento que emite el servidor */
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

type Manejador = () => void;

/** Suscriptores por tipo de evento */
const suscriptores = new Map<TipoEvento, Set<Manejador>>();
/** Llamadas que se hacen ante cualquier evento */
const generales = new Set<Manejador>();

let conectando = false;
let detenido = false;

/**
 * Se suscribe a un tipo de evento. Devuelve la función para cancelar.
 */
export function suscribir(tipo: TipoEvento, manejador: Manejador): () => void {
  if (!suscriptores.has(tipo)) suscriptores.set(tipo, new Set());
  suscriptores.get(tipo)?.add(manejador);
  return () => suscriptores.get(tipo)?.delete(manejador);
}

/** Se suscribe a todos los eventos (para indicadores o contadores) */
export function suscribirATodos(manejador: Manejador): () => void {
  generales.add(manejador);
  return () => generales.delete(manejador);
}

function avisar(tipo: string) {
  for (const manejador of suscriptores.get(tipo as TipoEvento) ?? []) {
    try {
      manejador();
    } catch {
      // Un manejador con error no debe cortar el resto de avisos
    }
  }
  for (const manejador of generales) {
    try {
      manejador();
    } catch {
      // ídem
    }
  }
}

/**
 * Abre la conexión de eventos. Solo se conecta una vez; si se cae,
 * reintenta al cabo de unos segundos.
 */
export function conectarEventos(token: string): void {
  if (conectando || detenido || typeof window === 'undefined') return;
  if (!token) return;

  conectando = true;

  void (async () => {
    try {
      const respuesta = await fetch(`${BASE_API}/eventos`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!respuesta.ok || !respuesta.body) throw new Error('Sin conexión de eventos.');

      const lector = respuesta.body.getReader();
      const decodificador = new TextDecoder();
      let pendiente = '';

      for (;;) {
        const { done, value } = await lector.read();
        if (done) break;

        pendiente += decodificador.decode(value, { stream: true });
        const bloques = pendiente.split('\n\n');
        pendiente = bloques.pop() ?? '';

        for (const bloque of bloques) {
          const linea = bloque.split('\n').find((l) => l.startsWith('event: '));
          if (linea) avisar(linea.slice(7).trim());
        }
      }
    } catch {
      // Si se corta (red, reinicio del servidor) se reintenta en unos segundos
    } finally {
      conectando = false;
      if (!detenido) setTimeout(() => conectarEventos(), 5000);
    }
  })();
}

/** Cierra la conexión (al cerrar sesión) */
export function desconectarEventos(): void {
  detenido = true;
  suscriptores.clear();
  generales.clear();
}

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Clock,
  MousePointerClick,
  Stethoscope,
  HeartPulse,
  Syringe,
  CalendarRange,
  CalendarClock,
  Loader2,
  Save,
  List,
  Users,
  Pencil,
  Trash2,
  CircleAlert,
  type LucideIcon,
} from 'lucide-react';
import PageHeader from '../ui/PageHeader';
import Button from '../ui/Button';
import Aviso from '../ui/Aviso';
import { useAviso } from '../ui/useAviso';
import EmptyState from '../ui/EmptyState';
import EstadoVista from '../ui/EstadoVista';
import DataTable from '../ui/DataTable';
import Modal from '../ui/Modal';
import ModalResultado from '../ui/ModalResultado';
import StatCard from '../ui/StatCard';
import IconButton from '../ui/IconButton';
import type { Column } from '../ui/DataTable';
import { mensajeDeError } from '../../services/api';
import {
  DIAS_SEMANA,
  nombreDeDia,
  diasEnTexto,
  listarHorarios,
  crearHorarios,
  actualizarTurno,
  eliminarTurno,
  agruparHorariosEnTurnos,
  listarPersonalMedico,
  planReagendamiento,
  type Horario,
  type PersonalMedico,
  type TurnoHorario,
  type DatosHorarios,
  type DatosActualizarTurno,
  type OperacionHorario,
  type PlanReagendamiento,
} from '../../services/operacion.service';
import PlanReagendamientoVista from './PlanReagendamientoVista';
import HorarioForm from './HorarioForm';
import { useEvento } from '../../hooks/useEvento';

/* ============================================================
   VISTA: HORARIOS · Calendario semanal (lunes a viernes)
   Conectada a /api/horarios (tabla `horarios`)

   Un turno es un bloque: una persona, un rango de horas y los días
   en los que aplica. Debajo hay una fila por día, pero aquí se
   agrupan para no mostrar "4 turnos" cuando es uno solo. En el
   calendario, las personas que comparten tramo se apilan en un
   bloque y los tramos que se solapan se abren en columnas.
   ============================================================ */

type Subvista = { modo: 'lista' } | { modo: 'alta' } | { modo: 'editar'; turno: TurnoHorario };

/** Altura en px de cada hora del calendario */
const ALTO_HORA = 72;

/** Icono y colores por especialidad (tonos suaves); gris para las demás */
const ESPECIALIDAD: Record<string, { icono: LucideIcon; chip: string; acento: string }> = {
  Odontología: { icono: Stethoscope, chip: 'bg-brand-50 text-brand-700', acento: 'border-l-brand-600' },
  'Medicina general': { icono: HeartPulse, chip: 'bg-blue-50 text-blue-600', acento: 'border-l-blue-500' },
  Enfermería: { icono: Syringe, chip: 'bg-emerald-50 text-emerald-600', acento: 'border-l-emerald-500' },
};

const especialidadDe = (especialidad: string) =>
  ESPECIALIDAD[especialidad] ?? {
    icono: Stethoscope,
    chip: 'bg-gray-50 text-gray-600',
    acento: 'border-l-gray-400',
  };

/** Rejilla de fondo: una línea por hora */
const ESTILO_REJILLA: React.CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(to bottom, #f1f5f9 0, #f1f5f9 1px, transparent 1px, transparent 72px)',
};

/** "08:30" → 510 */
const aMinutos = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

const hhmm = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;

/** Límites de hora dentro de un tramo (ej. 08:00–14:00 → 9,10,11,12,13) */
const marcasDeHora = (inicio: number, fin: number): number[] => {
  const marcas: number[] = [];
  let cursor = Math.ceil((inicio + 1) / 60) * 60;
  while (cursor < fin) {
    marcas.push(cursor);
    cursor += 60;
  }
  return marcas;
};

interface PersonaBloque {
  id: number;
  nombre: string;
  especialidad: string;
  horario: Horario;
}

interface Bloque {
  inicio: number;
  fin: number;
  /** Personas del tramo (1 = turno individual) */
  personas: PersonaBloque[];
  top: number;
  alto: number;
  lane: number;
  lanes: number;
}

export default function Horarios() {
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [personal, setPersonal] = useState<PersonalMedico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const [subvista, setSubvista] = useState<Subvista>({ modo: 'lista' });
  /** Turno pendiente de borrado (espera confirmación en el modal) */
  const [pendiente, setPendiente] = useState<TurnoHorario | null>(null);
  /** Efecto del cambio sobre las citas (la API lo calcula simulándolo) */
  const [plan, setPlan] = useState<PlanReagendamiento | null>(null);
  const [cargandoPlan, setCargandoPlan] = useState(false);
  /** Edición con citas que se moverían: se confirma antes de aplicarla */
  const [edicionPendiente, setEdicionPendiente] = useState<DatosActualizarTurno | null>(null);

  /* Previsión del efecto sobre las citas, para mostrarla antes de confirmar */
  const preverEfecto = useCallback(async (operacion: OperacionHorario) => {
    setCargandoPlan(true);
    setPlan(null);
    try {
      setPlan(await planReagendamiento(operacion));
    } catch {
      // Sin previsión no se bloquea la acción: el servidor revalida al aplicar
      setPlan(null);
    } finally {
      setCargandoPlan(false);
    }
  }, []);

  // Al abrir la confirmación de borrado se calcula qué pasaría con las citas
  useEffect(() => {
    if (!pendiente) return;
    void preverEfecto({
      operacion: 'eliminarTurno',
      personalMedicoId: pendiente.personalMedicoId,
      horaInicio: pendiente.horaInicio,
      horaFin: pendiente.horaFin,
    });
  }, [pendiente, preverEfecto]);
  /** Resultado visible de la última acción (modal de confirmación) */
  const [resultado, setResultado] = useState<{
    titulo: string;
    mensaje: string;
    tipo: 'exito' | 'error';
  } | null>(null);
  const [modoVista, setModoVista] = useState<'calendario' | 'lista'>('calendario');

  // En pantallas angostas la lista se lee mejor que la semana completa
  useEffect(() => {
    const consulta = window.matchMedia('(max-width: 767px)');
    if (consulta.matches) setModoVista('lista');
  }, []);
  const { aviso, tipo, mostrar, cerrar } = useAviso();

  /* ---------- Carga desde la API ---------- */
  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      // Turnos y personal juntos: el calendario y los formularios necesitan
      // ambos, y así la vista se muestra completa de una sola vez
      const [lista, listaPersonal] = await Promise.all([
        listarHorarios(),
        listarPersonalMedico(),
      ]);
      setHorarios(lista);
      setPersonal(listaPersonal);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Cambios de horarios desde otra vista: el calendario se actualiza solo
  useEvento(
    ['horario:creado', 'horario:actualizado', 'horario:eliminado'],
    cargar,
  );

  /* ---------- Guardado (alta y edición del turno completo) ---------- */
  const guardarHorario = async (datos: DatosHorarios | DatosActualizarTurno) => {
    setGuardando(true);
    try {
      if (subvista.modo === 'editar') {
        const datosTurno = datos as DatosActualizarTurno;
        // Si el cambio movería citas, se muestra el plan y se confirma antes
        const previsto = await planReagendamiento({ operacion: 'actualizarTurno', ...datosTurno });
        if (previsto.movimientos.length > 0) {
          setPlan(previsto);
          setEdicionPendiente(datosTurno);
          return;
        }
        await aplicarEdicion(datosTurno);
      } else {
        const creados = await crearHorarios(datos as DatosHorarios);
        setHorarios((prev) =>
          [...prev, ...creados].sort(
            (a, b) => a.diaSemana - b.diaSemana || aMinutos(a.horaInicio) - aMinutos(b.horaInicio),
          ),
        );
        mostrar(
          `Turno de ${creados[0].personal} creado (${creados[0].horaInicio}–${creados[0].horaFin} · ${diasEnTexto(
            creados.map((h) => h.diaSemana),
          )}).`,
        );
        setSubvista({ modo: 'lista' });
      }
    } catch (error) {
      // El formulario pinta el error en su campo o como resumen
      throw error;
    } finally {
      setGuardando(false);
    }
  };

  /** Aplica la edición del turno (tras confirmar el plan, si lo hubo) */
  const aplicarEdicion = async (datosTurno: DatosActualizarTurno) => {
    const { horarios: diasNuevos, plan: resultado } = await actualizarTurno(datosTurno);
    const idsAnteriores = new Set(subvista.modo === 'editar' ? subvista.turno.horarios.map((h) => h.id) : []);
    setHorarios((prev) =>
      [...prev.filter((h) => !idsAnteriores.has(h.id)), ...diasNuevos].sort(
        (a, b) => a.diaSemana - b.diaSemana || aMinutos(a.horaInicio) - aMinutos(b.horaInicio),
      ),
    );
    setResultado({
      titulo: 'Turno actualizado',
      mensaje:
        `El turno de ${subvista.modo === 'editar' ? subvista.turno.personal : 'personal'} ` +
        `(${datosTurno.nuevaHoraInicio}–${datosTurno.nuevaHoraFin} · ${diasEnTexto(datosTurno.dias)}) quedó guardado.` +
        (resultado.movimientos.length > 0
          ? ` ${resultado.movimientos.length} cita(s) pasaron a estar pendientes de confirmación.`
          : ' Ninguna cita se movió.'),
      tipo: 'exito',
    });
    setEdicionPendiente(null);
    setPlan(null);
    setSubvista({ modo: 'lista' });
  };

  /* ---------- Borrado del turno completo (tras confirmar en el modal) ---------- */
  const ejecutarPendiente = async () => {
    if (!pendiente) return;
    setGuardando(true);
    try {
      const { plan: resultado } = await eliminarTurno({
        personalMedicoId: pendiente.personalMedicoId,
        horaInicio: pendiente.horaInicio,
        horaFin: pendiente.horaFin,
      });
      const ids = new Set(pendiente.horarios.map((h) => h.id));
      setHorarios((prev) => prev.filter((h) => !ids.has(h.id)));
      setResultado({
        titulo: 'Turno eliminado',
        mensaje:
          `El turno de ${pendiente.personal} (${pendiente.horaInicio} a ${pendiente.horaFin} · ${diasEnTexto(pendiente.dias)}) ya no aparece en el calendario.` +
          (resultado.movimientos.length > 0
            ? ` ${resultado.movimientos.length} cita(s) se reubicaron en el primer hueco libre y quedaron pendientes de confirmación.`
            : ' Ninguna cita se movió.'),
        tipo: 'exito',
      });
      setPendiente(null);
      setPlan(null);
      setSubvista({ modo: 'lista' });
    } catch (e) {
      mostrar(mensajeDeError(e), 'error');
      setPendiente(null);
      setPlan(null);
    } finally {
      setGuardando(false);
    }
  };

  /* ---------- Indicadores y orden (hooks siempre antes de los return tempranos) ---------- */
  const horasSemanales = useMemo(
    () =>
      horarios.reduce((total, h) => total + (aMinutos(h.horaFin) - aMinutos(h.horaInicio)) / 60, 0),
    [horarios],
  );
  const personalConHorario = useMemo(
    () => new Set(horarios.map((h) => h.personalMedicoId)).size,
    [horarios],
  );
  const especialidades = useMemo(
    () =>
      Array.from(new Set(horarios.map((h) => h.especialidad))).sort((a, b) =>
        a.localeCompare(b, 'es'),
      ),
    [horarios],
  );
  /** Turnos agrupados: una persona + un rango de horas con todos sus días */
  const turnos = useMemo(() => agruparHorariosEnTurnos(horarios), [horarios]);
  const turnosOrdenados = useMemo(
    () =>
      [...turnos].sort(
        (a, b) =>
          aMinutos(a.horaInicio) - aMinutos(b.horaInicio) ||
          a.personal.localeCompare(b.personal, 'es'),
      ),
    [turnos],
  );

  /* ---------- Subpáginas (alta / edición) ---------- */
  /** Confirmación de borrado: se muestra también sobre el formulario de edición */
  const modalBorrado = pendiente ? (
    <Modal
      titulo={`¿Eliminar el turno de ${pendiente.personal}?`}
      descripcion={`El turno de ${pendiente.horaInicio} a ${pendiente.horaFin} (${diasEnTexto(
        pendiente.dias,
      )}) dejará de aparecer en el calendario: se quitan todos sus días de una sola vez.`}
      icono={CircleAlert}
      onCerrar={() => {
        setPendiente(null);
        setPlan(null);
      }}
      acciones={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              setPendiente(null);
              setPlan(null);
            }}
            disabled={guardando}
          >
            Cancelar
          </Button>
          <Button
            variant="danger"
            icon={Trash2}
            loading={guardando}
            disabled={guardando || cargandoPlan || (plan?.sinHueco.length ?? 0) > 0}
            onClick={() => void ejecutarPendiente()}
          >
            Eliminar turno
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Qué pasará con las citas agendadas */}
        {cargandoPlan ? (
          <p className="flex items-center gap-2 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-600" role="status">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            Revisando las citas agendadas de este turno…
          </p>
        ) : (
          plan && <PlanReagendamientoVista plan={plan} modo="previo" />
        )}

        <p className="rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-600">
          Si solo cambiaron las horas o los días, edita el turno en lugar de eliminarlo.
        </p>
      </div>
    </Modal>
  ) : null;

  /** Confirmación de la edición cuando el cambio movería citas */
  const modalEdicion = edicionPendiente ? (
    <Modal
      titulo="El cambio moverá citas agendadas"
      descripcion="Este turno tiene citas que quedarían fuera del nuevo horario. Revisa dónde se reubicarían antes de aplicar."
      icono={CalendarClock}
      onCerrar={() => {
        setEdicionPendiente(null);
        setPlan(null);
      }}
      acciones={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              setEdicionPendiente(null);
              setPlan(null);
            }}
            disabled={guardando}
          >
            Volver a editar
          </Button>
          <Button
            icon={Save}
            loading={guardando}
            disabled={guardando || (plan?.sinHueco.length ?? 0) > 0}
            onClick={() => {
              setGuardando(true);
              void aplicarEdicion(edicionPendiente).finally(() => setGuardando(false));
            }}
          >
            Aplicar y mover citas
          </Button>
        </>
      }
    >
      {plan && <PlanReagendamientoVista plan={plan} modo="previo" />}
    </Modal>
  ) : null;

  /** Confirmación visible de la última acción (se muestra en ambas vistas) */
  const modalResultado = resultado ? (
    <ModalResultado
      titulo={resultado.titulo}
      mensaje={resultado.mensaje}
      tipo={resultado.tipo}
      onCerrar={() => setResultado(null)}
    />
  ) : null;

  if (subvista.modo !== 'lista') {
    return (
      <>
        <HorarioForm
          modo={subvista.modo}
          turno={subvista.modo === 'editar' ? subvista.turno : undefined}
          personal={personal}
          horarios={horarios}
          guardando={guardando}
          onCancelar={() => setSubvista({ modo: 'lista' })}
          onGuardar={guardarHorario}
          onEliminar={
            subvista.modo === 'editar'
              ? () => setPendiente(subvista.turno)
              : undefined
          }
        />
        {modalBorrado}
        {modalEdicion}
        {modalResultado}
      </>
    );
  }

  /* ---------- Semana actual (lunes a viernes) ---------- */
  const hoy = new Date();
  const indiceHoy = (hoy.getDay() + 6) % 7; // 0 = Lunes
  const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - indiceHoy);
  const fechasSemana = DIAS_SEMANA.map((_, i) => {
    const fecha = new Date(lunes);
    fecha.setDate(lunes.getDate() + i);
    return fecha;
  });

  /* ---------- Rango del calendario (según los turnos) ---------- */
  const minutosInicio = horarios.length
    ? Math.min(...horarios.map((h) => aMinutos(h.horaInicio)))
    : 8 * 60;
  const minutosFin = horarios.length
    ? Math.max(...horarios.map((h) => aMinutos(h.horaFin)))
    : 18 * 60;
  const horaInicio = Math.floor(minutosInicio / 60);
  const horaFin = Math.ceil(minutosFin / 60);
  const filas = Math.max(1, horaFin - horaInicio);
  const altoTotal = filas * ALTO_HORA;

  const ahoraMinutos = hoy.getHours() * 60 + hoy.getMinutes();
  const verAhora = ahoraMinutos >= horaInicio * 60 && ahoraMinutos <= horaFin * 60;

  /**
   * Bloques de un día: un bloque por turno. Las personas con el mismo
   * tramo exacto (turnos simultáneos) comparten bloque apiladas y los
   * tramos que se solapan se reparten en columnas.
   */
  const bloquesDelDia = (diaSemana: number): Bloque[] => {
    const delDia = horarios
      .filter((h) => h.diaSemana === diaSemana)
      .sort((a, b) => aMinutos(a.horaInicio) - aMinutos(b.horaInicio));

    // 1) Agrupar por tramo exacto: aquí van juntos los turnos simultáneos
    const grupos = new Map<string, { inicio: number; fin: number; personas: PersonaBloque[] }>();
    delDia.forEach((horario) => {
      const inicio = aMinutos(horario.horaInicio);
      const fin = aMinutos(horario.horaFin);
      const clave = `${inicio}-${fin}`;
      const grupo = grupos.get(clave);
      const persona: PersonaBloque = {
        id: horario.id,
        nombre: horario.personal,
        especialidad: horario.especialidad,
        horario,
      };
      if (grupo) grupo.personas.push(persona);
      else grupos.set(clave, { inicio, fin, personas: [persona] });
    });

    // 2) Columnas solo si aún quedan solapes entre tramos distintos
    const lista = Array.from(grupos.values()).sort((a, b) => a.inicio - b.inicio);
    const finPorLane: number[] = [];

    const bloques = lista.map((grupo) => {
      let lane = finPorLane.findIndex((f) => f <= grupo.inicio);
      if (lane === -1) {
        finPorLane.push(grupo.fin);
        lane = finPorLane.length - 1;
      } else {
        finPorLane[lane] = grupo.fin;
      }

      return {
        inicio: grupo.inicio,
        fin: grupo.fin,
        personas: grupo.personas,
        top: ((grupo.inicio - horaInicio * 60) / 60) * ALTO_HORA,
        alto: Math.max(34, ((grupo.fin - grupo.inicio) / 60) * ALTO_HORA - 6),
        lane,
        lanes: 1,
      };
    });

    return bloques.map((b) => ({ ...b, lanes: Math.max(1, finPorLane.length) }));
  };

  /* ---------- Vista de lista (un renglón por turno, con todos sus días) ---------- */
  const columnas: Column<TurnoHorario>[] = [
    {
      key: 'personal',
      header: 'Personal',
      render: (turno) => (
        <div>
          <p className="font-semibold text-gray-900">{turno.personal}</p>
          <p className="text-sm text-gray-500">{turno.especialidad}</p>
        </div>
      ),
    },
    {
      key: 'horario',
      header: 'Horario',
      className: 'w-44 tabular-nums',
      render: (turno) => `${turno.horaInicio} – ${turno.horaFin}`,
    },
    {
      key: 'dias',
      header: 'Días',
      render: (turno) => (
        <div className="flex flex-wrap gap-1">
          {turno.dias.map((dia) => (
            <span
              key={dia}
              className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-800"
            >
              {nombreDeDia(dia)}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'duracion',
      header: 'Duración',
      align: 'right',
      className: 'w-32 tabular-nums',
      render: (turno) =>
        `${((aMinutos(turno.horaFin) - aMinutos(turno.horaInicio)) / 60).toFixed(1)} h / día`,
    },
    {
      key: 'acciones',
      header: 'Acciones',
      align: 'right',
      className: 'w-32',
      render: (turno) => (
        <div className="flex items-center justify-end gap-1">
          <IconButton
            icon={Pencil}
            label={`Editar turno de ${turno.personal} (${turno.horaInicio}–${turno.horaFin})`}
            onClick={() => setSubvista({ modo: 'editar', turno })}
          />
          <IconButton
            icon={Trash2}
            label={`Eliminar turno de ${turno.personal} (${turno.horaInicio}–${turno.horaFin})`}
            tone="danger"
            onClick={() => setPendiente(turno)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="entrada p-4 sm:p-6 lg:p-10 xl:p-12 max-w-7xl mx-auto font-sans">
      <PageHeader
        title="Horarios"
        subtitle="Disponibilidad semanal del personal médico · lunes a viernes"
        meta={
          <Button icon={Plus} onClick={() => setSubvista({ modo: 'alta' })}>
            Nuevo horario
          </Button>
        }
      />

      {aviso && <Aviso mensaje={aviso} tipo={tipo} onCerrar={cerrar} />}

      <EstadoVista cargando={cargando} error={error} onReintentar={() => void cargar()}>
        {horarios.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200">
            <EmptyState
              icon={Clock}
              title="Sin turnos registrados"
              description="Crea el primer turno del personal para verlo en el calendario semanal."
              action={
                <Button icon={Plus} onClick={() => setSubvista({ modo: 'alta' })}>
                  Nuevo horario
                </Button>
              }
            />
          </div>
        ) : (
          <>
            {/* Indicadores de la semana */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <StatCard
                icon={Clock}
                label="Turnos programados"
                value={turnos.length}
                detail={`${horarios.length} días de atención`}
              />
              <StatCard
                icon={Users}
                label="Personal con horario"
                value={personalConHorario}
                detail={
                  personalConHorario === 1
                    ? '1 persona con turnos asignados'
                    : `${personalConHorario} personas con turnos asignados`
                }
              />
              <StatCard
                icon={CalendarRange}
                label="Horas a la semana"
                value={horasSemanales % 1 === 0 ? horasSemanales : horasSemanales.toFixed(1)}
                detail="suma de todos los turnos"
              />
            </div>

            {/* Conmutador de vista: calendario o lista */}
            <div
              className="inline-flex rounded-full border border-gray-200 bg-white p-1 mb-6"
              role="group"
              aria-label="Vista de los horarios"
            >
              <button
                type="button"
                onClick={() => setModoVista('calendario')}
                aria-pressed={modoVista === 'calendario'}
                className={[
                  'inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                  modoVista === 'calendario'
                    ? 'bg-brand-800 text-white'
                    : 'text-gray-600 hover:bg-brand-50',
                ].join(' ')}
              >
                <CalendarRange size={16} aria-hidden="true" />
                Calendario
              </button>
              <button
                type="button"
                onClick={() => setModoVista('lista')}
                aria-pressed={modoVista === 'lista'}
                className={[
                  'inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                  modoVista === 'lista'
                    ? 'bg-brand-800 text-white'
                    : 'text-gray-600 hover:bg-brand-50',
                ].join(' ')}
              >
                <List size={16} aria-hidden="true" />
                Lista
              </button>
            </div>

            {modoVista === 'lista' ? (
              <>
                <DataTable
                  columns={columnas}
                  rows={turnosOrdenados}
                  rowKey={(turno) => turno.clave}
                  emptyMessage="No hay turnos registrados."
                />
                <p className="text-sm text-gray-500 mt-4 px-1">
                  {turnosOrdenados.length} turnos esta semana ({horarios.length} días de
                  atención)
                </p>
              </>
            ) : (
              /* ============ CALENDARIO SEMANAL (L-V) ============ */
              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                {/* Encabezado + leyenda */}
                <div className="px-7 py-5 border-b border-gray-200 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-semibold tracking-tight text-gray-900">
                      Calendario semanal
                    </h3>
                    <p className="text-sm text-gray-500 mt-1 tabular-nums">
                      {turnos.length} turnos · de {hhmm(horaInicio * 60)} a {hhmm(horaFin * 60)} ·{' '}
                      {fechasSemana[0].getDate()}–{fechasSemana[4].getDate()} de{' '}
                      {fechasSemana[4].toLocaleDateString('es-MX', { month: 'long' })}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {especialidades.map((especialidad) => {
                      const { icono: Icono, chip } = especialidadDe(especialidad);
                      return (
                        <span
                          key={especialidad}
                          className="inline-flex items-center gap-2 text-sm text-gray-600 bg-white border border-gray-200 rounded-full pl-1.5 pr-3 py-1"
                        >
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center ${chip}`}
                          >
                            <Icono size={14} />
                          </span>
                          {especialidad}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Rejilla (scroll horizontal en pantallas angostas) */}
                <p className="md:hidden px-6 pt-4 text-xs text-gray-400">
                  Desliza el calendario para ver toda la semana →
                </p>
                <div className="overflow-x-auto">
                  <div className="min-w-[880px] px-6 pt-5 pb-6">
                    {/* Nombres de los días */}
                    <div className="flex pl-20 pb-3">
                      {DIAS_SEMANA.map((dia, i) => {
                        const esHoy = i === indiceHoy;
                        return (
                          <div key={dia} className="flex-1 flex justify-center">
                            <span
                              className={[
                                'inline-flex flex-col items-center px-5 py-1.5 rounded-full',
                                esHoy ? 'bg-brand-800 text-white' : 'text-gray-600',
                              ].join(' ')}
                            >
                              <span className="text-xs font-semibold">{dia}</span>
                              <span
                                className={`text-[11px] tabular-nums ${
                                  esHoy ? 'text-white/80' : 'text-gray-400'
                                }`}
                              >
                                {esHoy ? 'hoy · ' : ''}
                                {fechasSemana[i].getDate()}
                              </span>
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Horas × Días */}
                    <div className="flex border-t border-gray-200" style={{ height: altoTotal + 4 }}>
                      {/* Columna de horas */}
                      <div className="w-20 shrink-0 relative">
                        {Array.from({ length: filas }).map((_, i) => (
                          <span
                            key={i}
                            className="absolute right-4 text-[11px] text-gray-400 tabular-nums"
                            style={{ top: i * ALTO_HORA + 6 }}
                          >
                            {hhmm((horaInicio + i) * 60)}
                          </span>
                        ))}
                      </div>

                      {/* Columnas de días */}
                      <div className="flex-1 grid grid-cols-5">
                        {DIAS_SEMANA.map((dia, iDia) => {
                          const esHoy = iDia === indiceHoy;
                          const bloques = bloquesDelDia(iDia + 1);

                          return (
                            <div
                              key={dia}
                              className={[
                                'relative border-r border-gray-100 last:border-r-0',
                                esHoy ? 'bg-brand-50/60' : '',
                              ].join(' ')}
                              style={{ height: altoTotal, ...ESTILO_REJILLA }}
                            >
                              {/* Bloques de turno */}
                              {bloques.map((bloque) => (
                                <div
                                  key={`${bloque.inicio}-${bloque.lane}`}
                                  className={[
                                    'absolute rounded-lg border border-gray-200 bg-white overflow-hidden transition-shadow',
                                    'hover:shadow-md hover:border-brand-300',
                                    bloque.personas.length === 1
                                      ? especialidadDe(bloque.personas[0].especialidad).acento
                                      : 'border-l-gray-400',
                                    'border-l-4',
                                  ].join(' ')}
                                  style={{
                                    top: bloque.top + 3,
                                    height: bloque.alto,
                                    left: `calc(${(bloque.lane / bloque.lanes) * 100}% + 3px)`,
                                    width: `calc(${100 / bloque.lanes}% - 6px)`,
                                  }}
                                >
                                  <div className="relative h-full">
                                    {/* Marcas de hora al interior */}
                                    {marcasDeHora(bloque.inicio, bloque.fin).map((minuto) => (
                                      <span
                                        key={minuto}
                                        className="absolute left-0 right-0 flex items-center gap-1 pl-1.5 pr-2"
                                        style={{ top: ((minuto - bloque.inicio) / 60) * ALTO_HORA }}
                                        aria-hidden="true"
                                      >
                                        <span className="text-[10px] text-gray-300 tabular-nums">
                                          {hhmm(minuto)}
                                        </span>
                                        <span className="flex-1 border-t border-dashed border-gray-100" />
                                      </span>
                                    ))}

                                    {/* Personas del turno */}
                                    <div className="relative flex flex-col">
                                      {bloque.personas.map((persona, i) => {
                                        const { icono: Icono, chip } = especialidadDe(
                                          persona.especialidad,
                                        );
                                        return (
                                          <button
                                            key={persona.id}
                                            type="button"
                                            onClick={() => {
                                              // El bloque se edita completo (todos sus días)
                                              const turno = turnos.find((t) =>
                                                t.horarios.some((h) => h.id === persona.horario.id),
                                              );
                                              if (turno) setSubvista({ modo: 'editar', turno });
                                            }}
                                            title={`${persona.nombre} · ${persona.especialidad} · ${hhmm(
                                              bloque.inicio,
                                            )}–${hhmm(bloque.fin)} · clic para editar el turno`}
                                            aria-label={`Editar el turno de ${persona.nombre} de ${hhmm(
                                              bloque.inicio,
                                            )} a ${hhmm(bloque.fin)} (todos sus días)`}
                                            className={[
                                              'flex items-center gap-2 px-2 py-1.5 min-w-0 text-left',
                                              'hover:bg-brand-50/60 transition-colors',
                                              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-inset',
                                              i > 0 ? 'border-t border-gray-100' : '',
                                            ].join(' ')}
                                          >
                                            <span
                                              className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${chip}`}
                                            >
                                              <Icono size={14} />
                                            </span>
                                            <span className="min-w-0">
                                              <span className="block text-xs font-semibold text-gray-900 truncate leading-tight">
                                                {persona.nombre}
                                              </span>
                                              {bloque.alto >= 60 && (
                                                <span className="block text-[11px] text-gray-400 tabular-nums truncate leading-tight">
                                                  {hhmm(bloque.inicio)}–{hhmm(bloque.fin)}
                                                </span>
                                              )}
                                            </span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>
                              ))}

                              {/* Línea de "ahora" (solo el día de hoy) */}
                              {esHoy && verAhora && (
                                <span
                                  className="absolute left-0 right-0 flex items-center z-10"
                                  style={{
                                    top: ((ahoraMinutos - horaInicio * 60) / 60) * ALTO_HORA,
                                  }}
                                  aria-hidden="true"
                                >
                                  <span className="w-2 h-2 rounded-full bg-red-500 -ml-1" />
                                  <span className="flex-1 h-0.5 bg-red-500/70" />
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pie del calendario */}
                <div className="px-7 py-4 border-t border-gray-200 bg-gray-50/60 flex items-center gap-2 text-sm text-gray-500">
                  <MousePointerClick size={16} className="text-gray-400" />
                  Cada turno es un bloque continuo · los turnos simultáneos se apilan · clic en una
                  persona para editar su turno.
                </div>
              </div>
            )}
          </>
        )}
      </EstadoVista>

      {/* Confirmación de borrado del turno */}
      {modalBorrado}

      {/* Confirmación de la edición cuando el cambio movería citas */}
      {modalEdicion}

      {/* Confirmación visible de la última acción */}
      {modalResultado}
    </div>
  );
}

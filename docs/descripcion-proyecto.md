# Información del proyecto · MediTec-ITS

---

## 1. Nombre del proyecto

**MediTec-ITS** — Sistema de gestión clínica y de enfermería.

> El nombre combina *MediTec* (medicina y tecnología) con *ITS* (por la institución
> educativa a la que pertenece la clínica). Es también el nombre del software tal
> como aparece en la interfaz y en los documentos que genera.

---

## 2. Descripción de la empresa

**Cuchipu Cloud** es la empresa desarrolladora del sistema. Se identifica como
proveedor de soluciones tecnológicas y es la responsable del diseño, el
desarrollo y el mantenimiento de MediTec-ITS; su logotipo aparece en el pie de
todo documento generado por la aplicación, junto con el del propio software.

> **Pendiente de completar** con los datos institucionales de la empresa:
> razón social, giro o actividad económica, domicilio, misión y visión, y años
> de experiencia. En el repositorio solo consta su nombre comercial y su marca.

---

## 3. Descripción del proyecto

MediTec-ITS es un **sistema web de gestión clínica y de enfermería** que
digitaliza la operación de una clínica institucional, atendida por la unidad de
enfermería de una institución educativa. Su alcance abarca el expediente clínico,
la agenda de citas, la atención médica y de enfermería, la nutrición, la
odontología, el inventario de medicamentos y la generación de reportes.

**Alcance funcional**, organizado por perfil de usuario:

| Panel | Dirigido a | Contenido |
|---|---|---|
| **Administración** | Administrador | Roles y permisos, usuarios, catálogos, horarios del personal, inventario de medicamentos y reportes |
| **Clínica** | Personal médico | Atención de consultas, historial, expedientes de pacientes y configuración |
| **Enfermería** | Enfermería | Agenda de citas, alta de pacientes, intervenciones de enfermería y expedientes |
| **Nutrición** | Nutrióloga | Agenda de sesiones, planes alimenticios, seguimiento de peso y talla |
| **Odontología** | Odontología | Agenda, atención bucal e historial de consultas |
| **Portal del paciente** | Paciente | Sus citas, su expediente, su plan alimenticio, su cuestionario de salud y sus datos |

**Tecnologías:**

| Capa | Tecnologías |
|---|---|
| Frontend | Astro, React, TypeScript, Tailwind CSS, jsPDF |
| Backend | Node/Bun, Express, mysql2 (SQL nativo, sin ORM), Zod, JWT |
| Base de datos | MySQL 8.0 |
| Infraestructura | Docker, nginx |
| Calidad | TypeScript estricto, design system propio, accesibilidad (ARIA) |

El sistema se caracteriza por una **experiencia de usuario consistente**: los
cuatro paneles comparten un design system común, de modo que una mejora visual o
de accesibilidad se refleja en todo el sistema. La base de datos está
**normalizada** y el backend expone una API REST con respuestas en español.

---

## 4. Principal problemática

La clínica institucional opera con **procesos manuales y dispersos**:

- **Expedientes en papel**, con la información clínica repartida en formatos
  físicos que se pierden, se deterioran y son lentos de consultar.
- **Agenda de citas manual**, con horarios del personal registrados en listas y
  una coordinación difícil entre las áreas de odontología, nutrición y
  enfermería, lo que provoca empalmes y espacios perdidos.
- **Sin alertas de seguridad clínica**: las alergias y los padecimientos
  crónicos de un paciente no se muestran de forma destacada al momento de
  atenderlo.
- **Inventario de medicamentos sin control**, con existencias que se llevan en
  registros sueltos y sin avisos de faltantes.
- **Falta de indicadores**: sin información consolidada sobre la actividad de la
  clínica, no hay base para tomar decisiones.
- **Acceso sin distinción de perfiles**: el personal comparte la misma
  información sin un control de acceso por rol.

El resultado es una operación lenta, propensa a errores, con riesgo de pérdida
de información sensible y con poca participación del paciente en su propia
atención.

---

## 5. Objetivos

### 5.1 Objetivo general

Desarrollar un sistema de gestión clínica y de enfermería que digitalice y
optimice la operación de la clínica institucional, integrando expedientes
clínicos, agenda de citas, atención médica y de enfermería, inventario y
reportes, con control de acceso por roles y una experiencia de usuario
consistente.

### 5.2 Objetivos específicos

1. **Centralizar el expediente clínico digital** único por paciente, con
   antecedentes, cuestionario de salud, alertas clínicas e historial de consultas
   disponible para todas las áreas.
2. **Automatizar la agenda de citas** con disponibilidad real por especialista,
   reglas de espaciado entre consultas y reagendamiento automático cuando cambia
   un horario.
3. **Gestionar los horarios del personal** por turnos, con validación de
   solapes y coordinación entre las áreas de atención.
4. **Controlar el inventario de medicamentos** con categorías, existencias,
   descuento automático al dispensar y alertas de stock bajo.
5. **Implementar alertas de seguridad clínica** que muestren las alergias y
   enfermedades crónicas del paciente en el momento de la atención.
6. **Asegurar el acceso por roles** con cinco perfiles (Administrador, Personal
   médico, Enfermería, Recepción y Paciente), permisos explícitos y protección
   de los datos sensibles.
7. **Generar reportes e indicadores** de la actividad de la clínica, exportables
   en PDF, para la toma de decisiones.
8. **Incorporar al paciente** mediante un portal donde consulte sus citas, su
   expediente y su plan alimenticio, y gestione su cuestionario de salud.
9. **Garantizar la calidad del software** con validación de entradas, pruebas de
   caja negra, accesibilidad y documentación técnica continua.

---

## 6. Metodología utilizada

El proyecto se desarrolló con un **enfoque ágil e incremental**, avanzando por
módulos funcionales y entregando versiones utilizables en cada iteración.

**Proceso de desarrollo:**

- **Desarrollo iterativo e incremental.** El sistema se construyó por módulos
  (autenticación, administración, agenda, inventario, consultas, portales),
  cada uno entregado en funcionamiento y sobre el que se apoyó el siguiente.
- **Control de versiones con Git y GitHub.** Cada cambio entra por una rama
  temática y un *pull request* revisado antes de integrarse en la rama principal;
  los títulos y commits se llevan en español.
- **Arquitectura en capas.** El backend separa rutas, controladores y servicios
  (con SQL nativo), de modo que cada cambio se localiza en una sola capa.
- **Documentación continua.** Se mantiene documentación técnica del proyecto
  (decisiones, arquitectura, reglas de negocio) y especificaciones de interfaz
  que definen el estándar de la experiencia de usuario.

**Calidad y verificación:**

- **Pruebas de caja negra** sobre la aplicación en marcha, con casos de prueba
  documentados (datos ingresados, resultado esperado y resultado obtenido) y
  registro de los errores encontrados con su reproducción e impacto.
- **Validación en dos niveles**: reglas de formato en cliente para una respuesta
  inmediata y validación en servidor con Zod, que es la autoridad real.
- **Verificación por iteración**: *typecheck* y compilación en cada cambio, más
  pruebas funcionales contra la base de datos real antes de integrar.

**Estándares de interfaz:**

- **Design system propio** compartido por todos los paneles, con componentes
  accesibles (foco visible, estados con texto además de color, ARIA).
- **Toda acción confirma su resultado** (avisos y modales de confirmación) y
  **ninguna vista aparece de golpe**, con animaciones respetando
  `prefers-reduced-motion`.

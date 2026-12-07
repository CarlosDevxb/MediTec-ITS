import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { ENV } from './config/env';
import rutas from './routes';
import { limitadorLectura, limitadorEscritura } from './middleware/limitadorAuth';
import { manejarErrores, noEncontrado } from './middleware/manejarErrores';

const app = express();

// Detrás de un proxy inverso (nginx / servidor externo) esto permite
// que el rate limiting identifique la IP real del cliente
app.set('trust proxy', 1);

/* ================= SEGURIDAD ================= */
// Cabeceras HTTP seguras (X-Frame, HSTS, XSS, etc.)
app.use(helmet());

// CORS restringido a los orígenes configurados (nunca comodín)
app.use(cors({ origin: ENV.corsOrigen, credentials: true }));

// Cuerpo JSON con límite de tamaño (evita payloads abusivos)
app.use(express.json({ limit: '1mb' }));

// Límite de peticiones por IP, distinto según lo que se haga: las consultas
// tienen un tope holgado (se usan mucho al navegar) y los cambios uno más
// ajustado, porque alteran datos
app.use('/api', (req, res, next) => {
  const esLectura = req.method === 'GET' || req.method === 'HEAD';
  return (esLectura ? limitadorLectura : limitadorEscritura)(req, res, next);
});

/* ================= RUTAS ================= */
app.use('/api', rutas);

/* ================= MANEJO DE ERRORES ================= */
app.use(noEncontrado);
app.use(manejarErrores);

app.listen(ENV.puerto, () => {
  console.log(`MediTec-ITS API escuchando en http://localhost:${ENV.puerto}`);
});

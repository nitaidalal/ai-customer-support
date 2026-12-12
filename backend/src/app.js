import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.config.js';
import router from './routes/index.js';
import { errorHandler, notFound } from './middlewares/error.middleware.js';

const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN }));

// Log only the path, method, status, and timing; omit query strings and bodies.
morgan.token('path', (req) => req.path);
app.use(morgan(':method :path :status :response-time ms'));

app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb', parameterLimit: 100 }));

app.use('/api/v1', router);
app.use(notFound);
app.use(errorHandler);

export default app;

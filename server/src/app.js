import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import env from './config/env.js';
import { isDBConnected } from './config/db.js';
import routes from './routes/index.js';
import notFoundMiddleware from './middlewares/notFound.middleware.js';
import errorMiddleware from './middlewares/error.middleware.js';

const app = express();

// Core middlewares
app.use(helmet());
app.use(cors({ origin: env.corsOrigin }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'development' ? 'dev' : 'combined'));
}

// Root status endpoint
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Kade Potha API is running',
    dbConnected: isDBConnected(),
  });
});

// API routes
app.use('/api/v1', routes);

// Error handling
app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;

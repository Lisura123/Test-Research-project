import dotenv from 'dotenv';
import express, { Express } from 'express';
import flRouter from './api/flRoutes';
import { checkInfluxConnection } from './database/connection';

dotenv.config();

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

export const app: Express = express();

app.use(express.json());
app.use('/api/fl', flRouter);

export async function initializeBackend(): Promise<string> {
  const message = `[Member 3 Backend] Server initialized in ${NODE_ENV} mode listening on port ${PORT}`;
  console.log(message);

  const dbHealth = await checkInfluxConnection();
  if (dbHealth.healthy) {
    console.log('[Member 3 Backend] InfluxDB connection status: HEALTHY');
  } else {
    console.warn(`[Member 3 Backend] InfluxDB connection status: UNHEALTHY (${dbHealth.details})`);
  }

  return message;
}

if (require.main === module) {
  initializeBackend().then(() => {
    app.listen(PORT, () => {
      console.log(`[Member 3 Backend] Express HTTP Server running on port ${PORT}`);
    });
  });
}

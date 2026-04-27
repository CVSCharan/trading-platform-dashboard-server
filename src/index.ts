import { app } from './app';
import { env } from './config';
import { logger } from './utils/logger';

app.listen(env.PORT, () => {
  logger.info(`🚀 Server (Prod/Hot) is running at http://${app.server?.hostname}:${app.server?.port}`);
});

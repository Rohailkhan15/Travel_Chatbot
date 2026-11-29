// @ts-check
import { loadEnv, EnvValidationError } from './config/env.js';
import { createLogger } from './utils/logger.js';
import { createApp } from './app.js';

/** How long to wait for in-flight requests before forcing exit. */
const SHUTDOWN_GRACE_MS = 10_000;

function main() {
  let env;
  try {
    env = loadEnv();
  } catch (err) {
    if (err instanceof EnvValidationError) {
      console.error(err.message); // names only, never values
      process.exit(1);
    }
    throw err;
  }

  const logger = createLogger({ level: env.LOG_LEVEL });
  const app = createApp({ logger });

  const server = app.listen(env.PORT, () => {
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : env.PORT;
    logger.info({ port, env: env.NODE_ENV, agency: env.AGENCY_NAME }, 'server listening');
  });

  let shuttingDown = false;
  /** @param {string} reason @param {number} code */
  const shutdown = (reason, code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ reason }, 'shutting down');
    // Later phases also stop the scheduler here.
    server.close(() => process.exit(code));
    setTimeout(() => process.exit(code), SHUTDOWN_GRACE_MS).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // A truly unexpected error leaves the process in an unknown state: log it and
  // exit so the process manager restarts a clean process. Per-message errors
  // are caught much earlier and never reach here.
  process.on('unhandledRejection', (err) => {
    logger.fatal({ err }, 'unhandled promise rejection');
    shutdown('unhandledRejection', 1);
  });
  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'uncaught exception');
    shutdown('uncaughtException', 1);
  });
}

main();

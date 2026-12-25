import { inferenceKey, isInferenceProviderConfigured } from './config/inferenceProviders.js';
// DevTrack HTTP server
import { shutdownTelemetry } from './instrumentation.js';
import { aiCredentialAction } from './config/aiCredentials.js';
import { createRequire } from 'node:module';
import express from 'express';
import compression from 'compression';
import cors from 'cors';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { env, API_BASE_PATH } from './config/index.js';
import { checkClerkKeyConfiguration } from './config/env.js';
import { configureTrustProxy } from './config/trustProxy.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { requestContextMiddleware } from './middleware/requestContext.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { originValidation, originMatches } from './middleware/originValidation.js';
import { tracingMiddleware } from './shared/tracing/tracing.js';
import { authMiddleware, adminMiddleware, type AuthenticatedRequest } from './middleware/auth.js';
import { requestMetricsMiddleware, getMetricsSnapshot, getEndpointLatencies } from './shared/requestMetrics.js';
import { sanitizeRequest } from './middleware/validation.js';
import { logger } from './shared/logger.js';
import { eventBus } from './shared/sse/index.js';
import { syncState } from './shared/syncState.js';
import { metricsMiddleware, metricsRegistry, renderMetrics, hasValidMetricsToken, type MetricsSources } from './shared/observability/metrics.js';
import { livenessHandler, readinessHandler } from './shared/runtime/healthProbes.js';
import { validateStartup } from './shared/startup-validation.js';
import { getOrCreateQueue, QueueNames } from './shared/jobs/index.js';
import { getWorkerStatus, getXpWorkerStatus } from './shared/jobs/index.js';
import { getAllQueueJobCounts, pingBackgroundJobsCollection } from './shared/mongo/jobQueue.js';
import { orchestrator, registerShutdownSignals } from './shared/runtime/index.js';
import { getInfrastructureState, setApiStatus, type InfrastructureState } from './shared/runtime/infrastructureRegistry.js';
import { getRegisteredWorkerStatuses } from './shared/jobs/workers.js';
import { sanitizeMongoError } from './db/connection.js';
import { discoverMigrations } from './db/migrations/discover.js';
import { createMigrationRunner } from './db/migrations/runner.js';

const require = createRequire(import.meta.url);
const { version: APP_VERSION } = require('../package.json') as { version: string };

function createBaseApp(): { app: express.Express; mountAllRoutes: () => Promise<void> } {
  const app = express();
  let mountedRouter: express.Router | null = null;

  // Must run before any middleware that reads req.ip (rate limiters, request context).
  configureTrustProxy(app, env.TRUST_PROXY);

  app.use(requestContextMiddleware);
  app.use(tracingMiddleware);

  // Root info endpoint
  app.get('/', (_req, res) => {
    res.json({
      message: 'DevTrack API Server is running',
      version: APP_VERSION,
      health: '/health',
      timestamp: new Date().toISOString()
    });
  });

  // Phase 1: Core middleware (before any async work)
  app.use(requestMetricsMiddleware);
  app.use(metricsMiddleware);

  app.use(securityHeaders({ isProd: env.IS_PROD }));

  app.use(compression({
    threshold: 1024,
    filter: (req, res) => {
      if (req.headers['x-no-compression']) return false;
      if (req.path.endsWith('/events') || res.getHeader('Content-Type') === 'text/event-stream') {
        return false;
      }
      return compression.filter(req, res);
    },
  }));

  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || originMatches(origin, env.ALLOWED_ORIGINS)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'traceparent', 'Idempotency-Key'],
    exposedHeaders: ['Content-Length', 'X-Request-ID', 'X-Trace-ID', 'X-Span-ID', 'Retry-After', 'Idempotent-Replayed'],
  }));

  app.use(originValidation({
    allowedOrigins: env.ALLOWED_ORIGINS,
  }));

  app.use(morgan(':method :status :response-time ms'));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(sanitizeRequest);

  // Phase 2: Health & observability endpoints (before routes)
  const disabledRedisHealth = () => ({ status: 'disconnected', host: 'disabled', port: 0, lastError: null, reconnectAttempts: 0 });
  setupHealthEndpoints(app, disabledRedisHealth, getWorkerStatus, getXpWorkerStatus, getOrCreateQueue, QueueNames, eventBus, syncState, getInfrastructureState);

  // Phase 3: Deferred route dispatcher so HTTP port binds before heavy route/module imports
  app.use((req, res, next) => {
    if (mountedRouter) {
      return mountedRouter(req, res, next);
    }
    if (req.path === '/api' || req.path.startsWith('/api/') || req.path.startsWith('/u/')) {
      res.setHeader('Retry-After', '2');
      return res.status(503).json({
        success: false,
        error: 'Server is warming up, please retry shortly',
      });
    }
    return next();
  });

  // Phase 4: Error handlers
  app.use(notFoundHandler);
  app.use(errorHandler);

  const mountAllRoutes = async () => {
    const [
      { default: routes },
      { dlqRoutes },
      { registerPublicProfileShell },
      { mountApiRoutes },
      { setJobTargetPort },
      { mongoJobTargetPort },
    ] = await Promise.all([
      import('./routes/index.js'),
      import('./routes/dlq.routes.js'),
      import('./modules/profile/ogShell.routes.js'),
      import('./routes/mount.js'),
      import('./modules/job-targets/jobTarget.port.js'),
      import('./modules/job-targets/jobTarget.adapter.js'),
    ]);

    setJobTargetPort(mongoJobTargetPort);

    const router = express.Router();
    registerPublicProfileShell(router, env.CORS_ORIGIN, env.PUBLIC_API_URL || undefined);
    router.use('/api/system/dlq', dlqRoutes);
    mountApiRoutes(router, routes);
    mountedRouter = router;
  };

  return { app, mountAllRoutes };
}

export async function createApp(): Promise<express.Express> {
  const { app, mountAllRoutes } = createBaseApp();
  await mountAllRoutes();
  return app;
}

async function bootstrap() {
  // Phase 0: Validate critical dependencies and services
  // TEMPORARY: Skip validation to get server running without Redis
  // await validateStartup();

  const aiAction = aiCredentialAction({
    isProd: env.IS_PROD,
    corsOrigin: env.CORS_ORIGIN,
    hasNvidia: Boolean(inferenceKey('nvidia')),
    hasGroq: Boolean(inferenceKey('groq')),
    hasOllama: isInferenceProviderConfigured('ollama'),
    requireAi: process.env.REQUIRE_AI_KEYS === 'true',
  });
  if (aiAction === 'exit') {
    logger.error('CRITICAL: Set NVIDIA_API_KEY, GROQ_API_KEY, or enable local Ollama when REQUIRE_AI_KEYS is enabled');
    process.exit(1);
  } else if (aiAction === 'warn') {
    logger.warn('WARNING: No AI API keys set. Intelligence features will operate in degraded mode (deterministic fallbacks).');
    logger.warn('Set NVIDIA_API_KEY, GROQ_API_KEY, or enable local Ollama for model inference.');
  }

  const clerkConfig = checkClerkKeyConfiguration();
  for (const warning of clerkConfig.warnings) {
    logger.warn(`[startup] ${warning}`, {
      event: 'clerk_config_warning',
      secretKeyMode: clerkConfig.secretKeyMode,
      publishableKeyMode: clerkConfig.publishableKeyMode,
    });
  }

  const { app, mountAllRoutes } = createBaseApp();

  // Phase 6: HTTP server start (bind immediately to 0.0.0.0 and PORT so cloud port scanners like Render succeed instantly)
  const host = (env.IS_PROD || process.env.RENDER === 'true') ? '0.0.0.0' : (process.env.HOST || '0.0.0.0');
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : env.PORT;
  const server = app.listen(port, host);

  server.on('error', (err: unknown) => {
    logger.error(`CRITICAL: HTTP server failed on ${host}:${port}`, err);
    process.exit(1);
  });

  server.once('listening', () => {
    logger.info(`DevTrack backend listening on ${host}:${port}`);
    logger.info(`Environment: ${env.NODE_ENV}`);
    logger.info(`API base path: ${API_BASE_PATH}`);
    logger.info(`AI Provider: ${isInferenceProviderConfigured('ollama') ? 'Ollama configured' : inferenceKey('nvidia') ? 'NVIDIA configured' : inferenceKey('groq') ? 'Groq configured' : 'None (degraded mode)'}`);
  });

  registerShutdownSignals(server, shutdownTelemetry);

  // Yield the event loop until the HTTP server is listening and able to answer
  // cloud port-scanner/liveness probes before importing heavy route modules.
  await new Promise<void>((resolve) => {
    if (server.listening) {
      setTimeout(resolve, 25);
    } else {
      server.once('listening', () => setTimeout(resolve, 25));
    }
  });

  await mountAllRoutes();
  logger.info('API routes mounted');

  if (env.IS_PROD) {
    try {
      const migrations = await discoverMigrations();
      const connection = mongoose.createConnection(env.MONGODB_URI, {
        autoCreate: false,
        autoIndex: false,
        serverSelectionTimeoutMS: 10000,
      });
      try {
        await connection.asPromise();
        const runner = createMigrationRunner(connection, migrations);
        if (process.env.AUTO_MIGRATE !== 'false') {
          logger.info('Running pending database migrations...');
          await runner.up();
        }
        await runner.check();
      } finally {
        await connection.close();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error('CRITICAL: Database migration check failed (server continuing in degraded mode)', error, { message });
    }
  }

  // Phase 6.5: Start orchestrator in background (non-blocking)
  orchestrator.startup(app).catch((err) => {
    logger.error('Orchestrator startup failed (server still running in degraded mode)', err);
    setApiStatus('failed', err instanceof Error ? err.message : String(err));
  });
}

// ---------------------------------------------------------------------------
// Health & system endpoints
// ---------------------------------------------------------------------------

export function setupHealthEndpoints(
  app: express.Express,
  getRedisHealth: () => { status: string; host: string; port: number; lastError: string | null; reconnectAttempts: number },
  getWorkerStatus: () => { running: boolean },
  getXpWorkerStatus: () => { running: boolean },
  _getOrCreateQueue: (name: string) => { getJobCounts(): Promise<{ active?: number; waiting?: number; failed?: number; completed?: number; delayed?: number }> },
  QueueNames: { PLATFORM_SYNC: string; SYSTEM_MAINTENANCE: string; XP_PROCESSING: string; STREAK_RECALC: string; NOTIFICATIONS: string },
  eventBus: { getMetrics(): { activeConnections: number; totalConnections: number; totalDisconnects: number; totalReconnects: number; heartbeatFailures: number; eventsPublished: number; uptimeSeconds: number } },
  syncState: { getSnapshot(): { status: string; lastSyncStartedAt: string | null; lastSyncCompletedAt: string | null; lastSyncStatus: 'success' | 'partial' | 'failed' | null; lastSyncDurationMs: number | null; totalSyncs: number; failedSyncs: number } },
  getInfrastructureState: () => InfrastructureState,
): void {
  // Liveness probe — process is alive and responding
  app.get('/health/live', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Readiness probe — application is ready to accept user traffic
  app.get('/health/ready', (_req, res) => {
    try {
      const state = getInfrastructureState();
      const mongoState = mongoose.connection?.readyState ?? 0;
      const mongoLabels: Record<number, string> = {
        0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting',
      };
      const mongoReady = state.mongodb.status === 'healthy' && mongoState !== 0;
      const apiReady = state.api.status === 'healthy';
      const isReady = mongoReady && apiReady;

      res.status(isReady ? 200 : 503).json({
        status: isReady ? 'ok' : 'unhealthy',
        ready: isReady,
        timestamp: new Date().toISOString(),
        checks: {
          mongodb: mongoReady ? 'connected' : (state.mongodb.status || 'disconnected'),
          mongodbState: mongoLabels[mongoState] ?? 'unknown',
          mongodbReadyState: mongoState,
          ...(state.mongodb.error ? { mongodbError: sanitizeMongoError(state.mongodb.error) } : {}),
          api: state.api.status,
          clerk: process.env.CLERK_SECRET_KEY
            ? ((process.env.CLERK_SECRET_KEY || '').startsWith('sk_live_') ? 'live_configured' : (process.env.CLERK_SECRET_KEY || '').startsWith('sk_test_') ? 'test_configured' : 'configured')
            : 'missing',
          ...(state.api.error ? { apiError: state.api.error } : {}),
        },
      });
    } catch (err) {
      res.status(503).json({
        status: 'unhealthy',
        ready: false,
        timestamp: new Date().toISOString(),
        error: err instanceof Error ? err.message : 'Readiness check failed',
      });
    }
  });

  // Primary health check — overall service health, compatible with Render and frontend
  app.get('/health', (_req, res) => {
    try {
      const state = getInfrastructureState();
      const mongoState = mongoose.connection?.readyState ?? 0;
      const mongoLabels: Record<number, string> = {
        0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting',
      };
      const mongoReady = state.mongodb.status === 'healthy' && mongoState !== 0;
      const apiReady = state.api.status === 'healthy';
      const isCriticalHealthy = mongoReady && apiReady;

      const statusCode = isCriticalHealthy ? 200 : 503;

      res.status(statusCode).json({
        status: isCriticalHealthy ? (state.degraded ? 'degraded' : 'ok') : 'unhealthy',
        timestamp: new Date().toISOString(),
        environment: env.NODE_ENV,
        degraded: state.degraded,
        degradedComponents: state.degradedComponents,
        checks: {
          mongodb: mongoReady ? 'connected' : (state.mongodb.status || 'disconnected'),
          mongodbState: mongoLabels[mongoState] ?? 'unknown',
          mongodbReadyState: mongoState,
          ...(state.mongodb.error ? { mongodbError: sanitizeMongoError(state.mongodb.error) } : {}),
          api: state.api.status,
          clerk: process.env.CLERK_SECRET_KEY
            ? ((process.env.CLERK_SECRET_KEY || '').startsWith('sk_live_') ? 'live_configured' : (process.env.CLERK_SECRET_KEY || '').startsWith('sk_test_') ? 'test_configured' : 'configured')
            : 'missing',
          ...(state.api.error ? { apiError: state.api.error } : {}),
        },
      });
    } catch (err) {
      res.status(503).json({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        environment: env.NODE_ENV,
        degraded: true,
        degradedComponents: ['api'],
        checks: {
          api: 'failed',
          apiError: err instanceof Error ? err.message : 'Health check failed',
        },
      });
    }
  });

  app.get('/health/detailed', authMiddleware, adminMiddleware, (req: AuthenticatedRequest, res: express.Response) => {
    const state = getInfrastructureState();
    const sseMetrics = eventBus.getMetrics();
    const syncSnapshot = syncState.getSnapshot();

    const memoryUsage = process.memoryUsage();
    const memoryMB = {
      heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024),
      heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024),
      rss: Math.round(memoryUsage.rss / 1024 / 1024),
      external: Math.round(memoryUsage.external / 1024 / 1024),
    };

    const mongoState = mongoose.connection.readyState;
    const mongoLabels: Record<number, string> = {
      0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting',
    };

    const redisHealth = getRedisHealth();
    const workerStatus = getWorkerStatus();
    const xpWorkerStatus = getXpWorkerStatus();

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      environment: env.NODE_ENV,
      requestId: req.context?.requestId,
      uptime: Math.floor(process.uptime()),
      memory: memoryMB,
      infrastructure: state,
      mongodb: {
        state: mongoLabels[mongoState] ?? 'unknown',
        readyState: mongoState,
      },
      redis: redisHealth,
      worker: workerStatus,
      xpWorker: xpWorkerStatus,
      sse: {
        activeConnections: sseMetrics.activeConnections,
        totalConnections: sseMetrics.totalConnections,
        totalDisconnects: sseMetrics.totalDisconnects,
        totalReconnects: sseMetrics.totalReconnects,
        heartbeatFailures: sseMetrics.heartbeatFailures,
        eventsPublished: sseMetrics.eventsPublished,
        uptimeSeconds: sseMetrics.uptimeSeconds,
      },
      scheduler: {
        running: syncSnapshot.status !== 'idle',
        status: syncSnapshot.status,
        totalSyncs: syncSnapshot.totalSyncs,
        failedSyncs: syncSnapshot.failedSyncs,
        lastSyncCompletedAt: syncSnapshot.lastSyncCompletedAt,
        lastSyncDurationMs: syncSnapshot.lastSyncDurationMs,
      },
    });
  });

  // Prometheus scrape endpoint. A scraper presents METRICS_BEARER_TOKEN; without one configured,
  // only a signed-in admin can read it.
  const metricsSources: MetricsSources = {
    queues: async () => {
      const names = Object.values(QueueNames);
      const countsByQueue = await getAllQueueJobCounts(names);
      const out: Record<string, { waiting?: number; active?: number }> = {};
      for (const name of names) {
        const c = countsByQueue[name];
        out[name] = { waiting: c?.waiting ?? 0, active: c?.active ?? 0 };
      }
      return out;
    },
    sseConnections: () => ({ default: eventBus.getMetrics().activeConnections }),
  };
  const serveMetrics = async (_req: express.Request, res: express.Response) => {
    res.setHeader('Content-Type', metricsRegistry.contentType);
    res.send(await renderMetrics(metricsSources));
  };
  app.get(
    '/metrics',
    (req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (!hasValidMetricsToken(req.headers.authorization, process.env.METRICS_BEARER_TOKEN)) return next();
      serveMetrics(req, res).catch(next);
    },
    ...authMiddleware,
    adminMiddleware,
    (req: express.Request, res: express.Response, next: express.NextFunction) => {
      serveMetrics(req, res).catch(next);
    },
  );

  // Kubernetes-style probes: /healthz is liveness (event loop responsive), /readyz is readiness
  // (MongoDB and queues answer, event loop and heap healthy). Redis has been removed.
  app.get('/healthz', livenessHandler());
  app.get('/readyz', readinessHandler({
    pingMongo: async () => {
      const db = mongoose.connection?.db;
      if (!db) throw new Error('mongo not connected');
      return db.admin().command({ ping: 1 });
    },
    checkQueues: async () => {
      const queuesStatus = getInfrastructureState().queues.status;
      if (queuesStatus !== 'healthy') {
        throw new Error(`queues not ready (status: ${queuesStatus})`);
      }
      await pingBackgroundJobsCollection();
    },
  }));

  app.get('/api/system/realtime-status', authMiddleware, adminMiddleware, (_req: AuthenticatedRequest, res: express.Response) => {
    const metrics = eventBus.getMetrics();
    res.json({ success: true, data: metrics });
  });

  app.get('/api/system/scheduler-status', authMiddleware, adminMiddleware, (_req: AuthenticatedRequest, res: express.Response) => {
    const snapshot = syncState.getSnapshot();
    res.json({
      success: true,
      data: {
        status: snapshot.status,
        totalSyncs: snapshot.totalSyncs,
        failedSyncs: snapshot.failedSyncs,
        lastSyncStartedAt: snapshot.lastSyncStartedAt,
        lastSyncCompletedAt: snapshot.lastSyncCompletedAt,
        lastSyncStatus: snapshot.lastSyncStatus,
        lastSyncDurationMs: snapshot.lastSyncDurationMs,
        currentlySyncing: snapshot.status === 'running',
      },
    });
  });

  app.get('/api/system/queue-status', authMiddleware, adminMiddleware, async (_req: AuthenticatedRequest, res: express.Response) => {
    const queueStatuses = await getRegisteredWorkerStatuses();

    const redisHealth = getRedisHealth();
    const workerStatus = getWorkerStatus();
    const xpWorkerStatus = getXpWorkerStatus();

    res.json({
      success: true,
      data: { redis: redisHealth, worker: workerStatus, xpWorker: xpWorkerStatus, queues: queueStatuses },
    });
  });

  app.get('/api/system/infrastructure', authMiddleware, adminMiddleware, (_req: AuthenticatedRequest, res: express.Response) => {
    const state = getInfrastructureState();
    res.json({ success: true, data: state });
  });

  app.get('/api/system/request-metrics', authMiddleware, adminMiddleware, (_req: AuthenticatedRequest, res: express.Response) => {
    const snapshot = getMetricsSnapshot();
    const endpoints = getEndpointLatencies();
    res.json({ success: true, data: { ...snapshot, endpoints } });
  });
}

if (process.env.NODE_ENV !== 'test') {
  bootstrap().catch((error) => {
    logger.error('Failed to start server', error);
    process.exit(1);
  });
}

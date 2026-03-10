import {
  bootstrapApi,
  bootstrapWebSocket,
  bootstrapScheduler,
  bootstrapConsumers,
} from './bootstrap';

/**
 * Main entry point - decides which service to start based on SERVICE_TYPE env variable
 *
 * SERVICE_TYPE values:
 * - 'api' or undefined: Start API server (default)
 * - 'websocket': Start WebSocket server
 * - 'scheduler': Start CronJob/Scheduler
 * - 'all': Start all services in parallel (for local development)
 */
async function bootstrap() {
  const serviceType = process.env.SERVICE_TYPE || 'api';

  console.log(`🎯 Starting service type: ${serviceType.toUpperCase()}`);

  try {
    switch (serviceType.toLowerCase()) {
      case 'api':
        await bootstrapApi();
        break;

      case 'websocket':
        await bootstrapWebSocket();
        break;

      case 'scheduler':
      case 'cronjob':
        await bootstrapScheduler();
        break;
      case 'consumer':
        await bootstrapConsumers();
        break;

      case 'all':
        console.log('⚠️  Running all services in parallel. Each service on its own port.');
        await Promise.all([bootstrapApi(), bootstrapWebSocket(), bootstrapScheduler()]);
        console.log('\n✅ All services started successfully!');
        break;

      default:
        console.error(`❌ Invalid SERVICE_TYPE: ${serviceType}`);
        console.error('Valid values: api, websocket, scheduler, all');
        process.exit(1);
    }
  } catch (error: unknown) {
    console.error('❌ Failed to start application:', error);
    process.exit(1);
  }
}

void bootstrap();

/**
 * Bootstrap module - exports all service bootstrap functions
 *
 * This module provides entry points for different services:
 * - API Server: REST API endpoints with Swagger documentation
 * - WebSocket Server: Real-time WebSocket connections
 * - Scheduler: CronJobs for data synchronization
 */

export { bootstrapApi } from './api/main';
export { bootstrapWebSocket } from './websocket/main';
export { bootstrapScheduler } from './scheduler/main';
export { bootstrapConsumers } from './consumers/main';

import { GatewayMetadata } from '@nestjs/websockets';

export const getWebSocketOptions = (namespace?: string): GatewayMetadata => {
  const options: GatewayMetadata = {
    pingInterval: 10 * 1000,
    pingTimeout: 5 * 1000,
    maxHttpBufferSize: 1e7, // 10mb
    allowEIO3: true,
    allowUpgrades: true,
    path: '/socket.io',
    cors: {
      origin: '*',
    },
  };

  if (namespace) {
    options.namespace = namespace;
  }

  return options;
};

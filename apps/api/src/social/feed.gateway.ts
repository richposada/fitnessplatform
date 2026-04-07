import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';

@WebSocketGateway({ namespace: '/feed', cors: true })
export class FeedGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(FeedGateway.name);

  constructor(private readonly jwtService: JwtService) {}

  async handleConnection(socket: Socket): Promise<void> {
    try {
      const token =
        (socket.handshake.auth as any)?.token ??
        socket.handshake.headers.authorization?.replace('Bearer ', '');

      if (!token) {
        this.logger.warn(`Socket ${socket.id}: missing token, disconnecting`);
        socket.disconnect(true);
        return;
      }

      const payload = this.jwtService.verify<{ sub: string }>(token);
      socket.data.userId = payload.sub;
      await socket.join(`user:${payload.sub}`);
      this.logger.debug(`Socket ${socket.id} connected as user ${payload.sub}`);
    } catch {
      this.logger.warn(`Socket ${socket.id}: invalid token, disconnecting`);
      socket.emit('connect_error', { message: 'Unauthorized: invalid token' });
      socket.disconnect(true);
    }
  }

  handleDisconnect(socket: Socket): void {
    this.logger.debug(`Socket ${socket.id} disconnected`);
  }

  emitToUser(userId: string, event: string, data: unknown): void {
    this.server.to(`user:${userId}`).emit(event, data);
  }
}

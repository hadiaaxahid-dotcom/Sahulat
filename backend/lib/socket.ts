import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { connectMongo } from '@/lib/mongodb';
import User from '@/models/User';

declare global {
  var sahulatSocketServer: Server | undefined;
}

export function createSocketServer(httpServer: HttpServer) {
  const development = process.env.NODE_ENV !== 'production';
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL;
  const allowedOrigins = new Set([
    configuredOrigin,
    'http://localhost:3000',
    'http://127.0.0.1:3000'
  ].filter((origin): origin is string => Boolean(origin)));

  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        const localDevelopmentOrigin = development && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
        if (!origin || allowedOrigins.has(origin) || localDevelopmentOrigin) callback(null, true);
        else callback(new Error('Socket origin is not allowed'));
      },
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token || !process.env.JWT_SECRET) return next(new Error('Authentication required'));
    let decoded: { id: string; role: string };
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET) as { id: string; role: string };
    } catch {
      next(new Error('Invalid authentication token'));
      return;
    }
    try {
      await connectMongo();
      const user = await User.findById(decoded.id).select('role isActive');
      if (!user || !user.isActive) return next(new Error('Account is unavailable'));
      socket.data.user = { id: String(user._id), role: user.role };
      next();
    } catch {
      next(new Error('Authentication service unavailable'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role } = socket.data.user as { id: string; role: string };
    socket.join(`user:${id}`);
    socket.join(`role:${role}`);
  });

  global.sahulatSocketServer = io;
  return io;
}

export function emitUserEvent(userId: string, event: string, payload: unknown) {
  global.sahulatSocketServer?.to(`user:${userId}`).emit(event, payload);
}

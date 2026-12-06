import Notification from '@/models/Notification';
import { emitUserEvent } from '@/lib/socket';

export async function createNotification(input: {
  user: unknown;
  title: string;
  message: string;
  type: string;
  booking?: unknown;
}) {
  const notification = await Notification.create(input);
  emitUserEvent(String(input.user), 'notification:new', notification.toJSON());
  return notification;
}

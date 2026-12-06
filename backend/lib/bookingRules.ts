export const bookingTransitions: Record<string, string[]> = {
  Pending: ['Accepted', 'Rejected', 'Cancelled'],
  Accepted: ['Provider on the way', 'Cancelled'],
  'Provider on the way': ['In progress', 'Cancelled'],
  'In progress': ['Completed', 'Cancelled'],
  Completed: [],
  Rejected: [],
  Cancelled: []
};

export function canTransitionBooking(from: string, to: string) {
  return bookingTransitions[from]?.includes(to) ?? false;
}

export function parsePakistanDateTime(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  if (month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59) return null;
  const value = new Date(`${date}T${time}:00+05:00`);
  if (value.getUTCFullYear() !== year || value.getUTCMonth() !== month - 1 || value.getUTCDate() !== day) return null;
  return value;
}

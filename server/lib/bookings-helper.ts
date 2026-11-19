import { Db } from 'mongodb';

export function getSlotEndTime(slotId: string, slotIds?: string[]): string {
  const ids = slotIds && slotIds.length > 0 ? slotIds : [slotId];
  if (ids.includes('ALL_DAY') || ids.includes('SLOT_3')) return '17:00';
  if (ids.includes('SLOT_2')) return '13:00';
  return '11:00';
}

export function isBookingConcluded(booking: {
  bookingDate?: any;
  slotId?: any;
  slotIds?: any;
  [key: string]: any;
}): boolean {
  if (!booking?.bookingDate || !booking?.slotId) return false;
  const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const timeStrIST = new Date().toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  if (booking.bookingDate < todayIST) return true;
  if (booking.bookingDate === todayIST) {
    const endTime = getSlotEndTime(booking.slotId, booking.slotIds);
    return timeStrIST >= endTime;
  }
  return false;
}

export async function syncCompletedBookings(db: Db): Promise<void> {
  try {
    const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const timeStrIST = new Date().toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const now = new Date();

    // 1. Mark past confirmed bookings before today as COMPLETED
    await db.collection('bookings').updateMany(
      {
        status: 'CONFIRMED',
        bookingDate: { $lt: todayIST },
      },
      {
        $set: {
          status: 'COMPLETED',
          completedAt: now,
          updatedAt: now,
        },
      }
    );

    // 2. Mark today's confirmed bookings whose slot end time has passed as COMPLETED
    const todayConfirmed = await db
      .collection('bookings')
      .find({
        status: 'CONFIRMED',
        bookingDate: todayIST,
      })
      .toArray();

    const completedTodayIds = todayConfirmed
      .filter((b) => timeStrIST >= getSlotEndTime(b.slotId, b.slotIds))
      .map((b) => b._id);

    if (completedTodayIds.length > 0) {
      await db.collection('bookings').updateMany(
        { _id: { $in: completedTodayIds } },
        {
          $set: {
            status: 'COMPLETED',
            completedAt: now,
            updatedAt: now,
          },
        }
      );
    }

    // 3. Auto-close pending cancellation requests for events that have concluded
    const pendingRequests = await db
      .collection('bookings')
      .find({
        status: 'CANCELLATION_REQUESTED',
        $or: [{ bookingDate: { $lt: todayIST } }, { bookingDate: todayIST }],
      })
      .toArray();

    const expiredIds = pendingRequests
      .filter((b) => b.bookingDate < todayIST || timeStrIST >= getSlotEndTime(b.slotId, b.slotIds))
      .map((b) => b._id);

    if (expiredIds.length > 0) {
      await db.collection('bookings').updateMany(
        { _id: { $in: expiredIds } },
        {
          $set: {
            status: 'COMPLETED',
            'cancellationRequest.status': 'EXPIRED',
            'cancellationRequest.adminRemarks':
              'Event schedule concluded prior to administrative review. Booking marked completed.',
            completedAt: now,
            updatedAt: now,
          },
        }
      );
    }
  } catch (err) {
    console.error('Error syncing completed bookings:', err);
  }
}

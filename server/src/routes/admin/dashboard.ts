import type { FastifyInstance } from 'fastify';
import { addDaysIso, roomStatuses, type DashboardSummary, type RoomStatus } from '@hotel/shared';
import { prisma } from '../../db';
import { UNSELLABLE_ROOM_STATUSES } from '../../lib/bookings';
import { hotelToday, toDbDate } from '../../lib/dates';
import { bookingInclude, toBooking } from '../../lib/mappers';
import { requirePermission } from '../../plugins/auth';

export async function dashboardRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: requirePermission('dashboard.view') }, async (): Promise<DashboardSummary> => {
    const today = hotelToday();
    const todayDate = toDbDate(today);
    const monthStart = toDbDate(`${today.slice(0, 7)}-01`);
    const nextMonth = new Date(monthStart);
    nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);

    const [statusCounts, arrivals, departures, inHouse, pending, occupiedTonight, revenue] = await Promise.all([
      prisma.room.groupBy({ by: ['status'], _count: true }),
      prisma.booking.findMany({
        where: { checkIn: todayDate, status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN'] } },
        include: bookingInclude,
        orderBy: { createdAt: 'asc' },
      }),
      prisma.booking.findMany({
        where: { checkOut: todayDate, status: { in: ['CHECKED_IN', 'CHECKED_OUT'] } },
        include: bookingInclude,
        orderBy: { createdAt: 'asc' },
      }),
      prisma.booking.count({ where: { status: 'CHECKED_IN' } }),
      prisma.booking.count({ where: { status: 'PENDING' } }),
      prisma.booking.count({
        where: {
          status: { in: ['CONFIRMED', 'CHECKED_IN'] },
          checkIn: { lte: todayDate },
          checkOut: { gte: toDbDate(addDaysIso(today, 1)) },
        },
      }),
      prisma.booking.aggregate({
        _sum: { totalCents: true },
        where: { status: { not: 'CANCELLED' }, checkIn: { gte: monthStart, lt: nextMonth } },
      }),
    ]);

    const roomsByStatus = Object.fromEntries(roomStatuses.map((s) => [s, 0])) as Record<RoomStatus, number>;
    for (const row of statusCounts) roomsByStatus[row.status] = row._count;
    const totalRooms = Object.values(roomsByStatus).reduce((a, b) => a + b, 0);
    const sellable = totalRooms - UNSELLABLE_ROOM_STATUSES.reduce((n, s) => n + roomsByStatus[s], 0);

    return {
      date: today,
      totalRooms,
      roomsByStatus,
      occupancyRate: sellable > 0 ? Math.min(1, occupiedTonight / sellable) : 0,
      arrivalsToday: arrivals.map(toBooking),
      departuresToday: departures.map(toBooking),
      inHouse,
      pendingRequests: pending,
      revenueThisMonthCents: revenue._sum.totalCents ?? 0,
    };
  });
}

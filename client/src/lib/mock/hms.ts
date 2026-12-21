/**
 * Demo implementation of every admin data operation, backed by the local demo store.
 * Each function mirrors what a Supabase query / RPC will do later.
 */
import {
  ACTIVE_BOOKING_STATUSES,
  addDaysIso,
  BOOKING_TRANSITIONS,
  channels,
  guestFields,
  hotelSettings,
  nightsBetween,
  paymentInput,
  reservationInput,
  reservationUpdate,
  roomFields,
  roomTypeFields,
  staffFields,
  taskInput,
  todayIso,
  guestLoginInput,
  orderInput,
  ORDER_FLOW,
  can,
  type Permission,
  type BookingStatus,
  type DashboardOverview,
  type GuestFields,
  type GuestLoginInput,
  type GuestProfile,
  type GuestSession,
  type GuestStay,
  type MenuItem,
  type OrderInput,
  type RoomOrder,
  type HotelSettings,
  type HousekeepingTask,
  type Invoice,
  type InvoiceStatus,
  type Paginated,
  type PaymentInput,
  type ReportData,
  type Reservation,
  type ReservationInput,
  type ReservationUpdate,
  type RoomFields,
  type RoomStatus,
  type RoomTypeFields,
  type RoomView,
  type StaffFields,
  type StaffProfile,
  type TaskInput,
  type TaskStatus,
} from '@hotel/shared';
import { ApiError } from '../api';
import { DEMO_ACCOUNTS } from './auth';
import { delay } from '../config';
import { getDb, newReference, resetDb, save, uid, type DbOrder, type DbReservation } from './db';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const fail = (status: number, message: string): never => {
  throw new ApiError(status, { error: status === 404 ? 'NOT_FOUND' : 'CONFLICT', message });
};

/** Demo stand-in for the API's permission check: who is signed in, and may they do this? */
function requirePerm(permission: Permission) {
  let id: string | null = null;
  try {
    id = sessionStorage.getItem('hms.demo-session') ?? localStorage.getItem('hms.demo-session');
  } catch {
    /* storage blocked */
  }
  const user = DEMO_ACCOUNTS.find((a) => a.id === id);
  if (!user) fail(401, 'Please sign in again');
  if (!can(user!.role, permission)) fail(403, "Your role can't do this. Ask an admin.");
}
const nowIso = () => new Date().toISOString();
const clone = <T,>(v: T): T => structuredClone(v);
const active = (s: BookingStatus) => (ACTIVE_BOOKING_STATUSES as readonly BookingStatus[]).includes(s);
const fullName = (g: { firstName: string; lastName: string }) => `${g.firstName} ${g.lastName}`;

function paginate<T>(items: T[], page = 1, pageSize = 15): Paginated<T> {
  const p = Math.max(1, page);
  return { items: items.slice((p - 1) * pageSize, p * pageSize), total: items.length, page: p, pageSize };
}

function matches(q: string | undefined, ...fields: (string | undefined)[]) {
  if (!q) return true;
  const needle = q.trim().toLowerCase();
  return fields.some((f) => f?.toLowerCase().includes(needle));
}

function paidFor(reservationId: string) {
  return getDb()
    .payments.filter((p) => p.reservationId === reservationId)
    .reduce((n, p) => n + p.amountCents, 0);
}

function toReservation(r: DbReservation): Reservation {
  const db = getDb();
  const g = db.guests.find((x) => x.id === r.guestId)!;
  const room = db.rooms.find((x) => x.id === r.roomId)!;
  const type = db.roomTypes.find((t) => t.id === room.roomTypeId)!;
  const nights = nightsBetween(r.checkIn, r.checkOut);
  return {
    id: r.id,
    reference: r.reference,
    status: r.status,
    channel: r.channel,
    checkIn: r.checkIn,
    checkOut: r.checkOut,
    nights,
    adults: r.adults,
    children: r.children,
    rateCents: r.rateCents,
    totalCents: r.rateCents * nights,
    paidCents: paidFor(r.id),
    notes: r.notes,
    createdAt: r.createdAt,
    guest: { id: g.id, name: fullName(g), email: g.email, phone: g.phone, vip: g.vip },
    room: { id: room.id, number: room.number, roomTypeId: type.id, roomTypeName: type.name },
  };
}

function roomIsFree(roomId: string, checkIn: string, checkOut: string, excludeId?: string) {
  return !getDb().reservations.some(
    (r) => r.roomId === roomId && r.id !== excludeId && active(r.status) && r.checkIn < checkOut && r.checkOut > checkIn,
  );
}

const UNSELLABLE: RoomStatus[] = ['MAINTENANCE', 'OUT_OF_SERVICE'];

/* ------------------------------------------------------------------ */
/* Reservations                                                        */
/* ------------------------------------------------------------------ */

export interface ReservationQuery {
  q?: string;
  status?: BookingStatus | 'ARRIVALS' | 'DEPARTURES' | 'IN_HOUSE';
  page?: number;
  pageSize?: number;
}

export const reservations = {
  async list(query: ReservationQuery = {}): Promise<Paginated<Reservation> & { counts: Record<string, number> }> {
    await delay(200);
    const db = getDb();
    const today = todayIso();
    const all = db.reservations.map(toReservation);
    const filters: Record<string, (r: Reservation) => boolean> = {
      ARRIVALS: (r) => r.checkIn === today && r.status !== 'CANCELLED',
      DEPARTURES: (r) => r.checkOut === today && (r.status === 'CHECKED_IN' || r.status === 'CHECKED_OUT'),
      IN_HOUSE: (r) => r.status === 'CHECKED_IN',
    };
    const counts: Record<string, number> = { ALL: all.length };
    for (const [k, f] of Object.entries(filters)) counts[k] = all.filter(f).length;
    for (const s of ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED']) counts[s] = all.filter((r) => r.status === s).length;

    const filtered = all
      .filter((r) => {
        if (!query.status) return true;
        const f = filters[query.status];
        return f ? f(r) : r.status === query.status;
      })
      .filter((r) => matches(query.q, r.reference, r.guest.name, r.guest.email, r.room.number))
      .sort((a, b) => {
        // In house first, then upcoming (soonest first), then past stays (latest first).
        const rank = (r: Reservation) => (r.status === 'CHECKED_IN' ? 0 : r.status === 'PENDING' || r.status === 'CONFIRMED' ? 1 : 2);
        const d = rank(a) - rank(b);
        if (d) return d;
        return rank(a) === 2 ? b.checkOut.localeCompare(a.checkOut) : a.checkIn.localeCompare(b.checkIn);
      });
    return { ...paginate(filtered, query.page, query.pageSize), counts };
  },

  async get(id: string): Promise<Reservation> {
    await delay(100);
    const r = getDb().reservations.find((x) => x.id === id) ?? fail(404, 'Reservation not found');
    return toReservation(r);
  },

  /** Sellable rooms free for the dates that fit the party. */
  async availableRooms(checkIn: string, checkOut: string, guests: number, excludeId?: string) {
    await delay(150);
    const db = getDb();
    if (nightsBetween(checkIn, checkOut) < 1) return [];
    return db.rooms
      .filter((room) => !UNSELLABLE.includes(room.status))
      .map((room) => ({ room, type: db.roomTypes.find((t) => t.id === room.roomTypeId)! }))
      .filter(({ room, type }) => type.capacity >= guests && roomIsFree(room.id, checkIn, checkOut, excludeId))
      .map(({ room, type }) => ({
        id: room.id,
        number: room.number,
        floor: room.floor,
        roomTypeName: type.name,
        priceCents: type.priceCents,
        capacity: type.capacity,
      }))
      .sort((a, b) => a.number.localeCompare(b.number));
  },

  async create(input: ReservationInput): Promise<Reservation> {
    requirePerm('reservations.create');
    await delay(350);
    const data = reservationInput.parse(input);
    const db = getDb();
    const room = db.rooms.find((r) => r.id === data.roomId) ?? fail(404, 'Room not found');
    const type = db.roomTypes.find((t) => t.id === room.roomTypeId)!;
    if (UNSELLABLE.includes(room.status)) fail(409, `Room ${room.number} is not available for sale`);
    if (data.adults + data.children > type.capacity) fail(409, `${type.name} sleeps up to ${type.capacity} guests`);
    if (!roomIsFree(room.id, data.checkIn, data.checkOut)) fail(409, `Room ${room.number} is already booked for some of those dates`);

    let guestId = data.guestId;
    if (data.guest) {
      if (db.guests.some((g) => g.email === data.guest!.email)) fail(409, 'A guest with that email already exists. Pick them from the list.');
      guestId = uid();
      db.guests.push({ id: guestId, ...data.guest, createdAt: nowIso() });
    } else if (!db.guests.some((g) => g.id === guestId)) fail(404, 'Guest not found');

    const r: DbReservation = {
      id: uid(),
      reference: newReference(),
      guestId: guestId!,
      roomId: room.id,
      checkIn: data.checkIn,
      checkOut: data.checkOut,
      adults: data.adults,
      children: data.children,
      status: data.status,
      channel: data.channel,
      rateCents: type.priceCents,
      notes: data.notes,
      createdAt: nowIso(),
    };
    db.reservations.push(r);
    save();
    return toReservation(r);
  },

  async update(id: string, input: ReservationUpdate): Promise<Reservation> {
    requirePerm('reservations.update');
    await delay(300);
    const data = reservationUpdate.parse(input);
    const db = getDb();
    const r = db.reservations.find((x) => x.id === id) ?? fail(404, 'Reservation not found');
    if (r.status === 'CHECKED_OUT' || r.status === 'CANCELLED') fail(409, 'Closed reservations can no longer be changed');
    if (r.status === 'CHECKED_IN' && (data.roomId !== r.roomId || data.checkIn !== r.checkIn)) {
      fail(409, 'For an in-house guest only the check-out date can change. Use a room move instead.');
    }
    const room = db.rooms.find((x) => x.id === data.roomId) ?? fail(404, 'Room not found');
    const type = db.roomTypes.find((t) => t.id === room.roomTypeId)!;
    if (data.adults + data.children > type.capacity) fail(409, `${type.name} sleeps up to ${type.capacity} guests`);
    if (!roomIsFree(room.id, data.checkIn, data.checkOut, id)) fail(409, `Room ${room.number} is already booked for some of those dates`);
    if (room.id !== r.roomId) r.rateCents = type.priceCents;
    Object.assign(r, data);
    save();
    return toReservation(r);
  },

  async setStatus(id: string, status: BookingStatus): Promise<Reservation> {
    requirePerm(status === 'CANCELLED' ? 'reservations.cancel' : 'reservations.frontdesk');
    await delay(300);
    const db = getDb();
    const r = db.reservations.find((x) => x.id === id) ?? fail(404, 'Reservation not found');
    if (!BOOKING_TRANSITIONS[r.status].includes(status)) fail(409, `This reservation can't move to ${status.toLowerCase().replace('_', ' ')}`);
    const room = db.rooms.find((x) => x.id === r.roomId)!;
    const today = todayIso();

    if (status === 'CHECKED_IN') {
      if (r.checkIn > today) fail(409, 'This stay starts on a later date');
      if (room.status === 'OCCUPIED') fail(409, `Room ${room.number} is still occupied`);
      if (UNSELLABLE.includes(room.status)) fail(409, `Room ${room.number} is ${room.status.toLowerCase().replace(/_/g, ' ')}`);
      room.status = 'OCCUPIED';
    }
    if (status === 'CHECKED_OUT') {
      room.status = 'CLEANING';
      db.tasks.push({ id: uid(), roomId: room.id, type: 'Cleaning', priority: 'high', status: 'pending', assigneeId: null, notes: `Checkout ${r.reference}`, createdAt: nowIso(), completedAt: null });
    }
    r.status = status;
    save();
    return toReservation(r);
  },
};

/* ------------------------------------------------------------------ */
/* Rooms & room types                                                  */
/* ------------------------------------------------------------------ */

export const rooms = {
  async list(query: { status?: RoomStatus; roomTypeId?: string; floor?: number; q?: string } = {}): Promise<RoomView[]> {
    await delay(200);
    const db = getDb();
    const today = todayIso();
    return db.rooms
      .filter((r) => (!query.status || r.status === query.status) && (!query.roomTypeId || r.roomTypeId === query.roomTypeId) && (!query.floor || r.floor === query.floor))
      .filter((r) => matches(query.q, r.number, r.notes))
      .map((r) => {
        const type = db.roomTypes.find((t) => t.id === r.roomTypeId)!;
        const stay = db.reservations.find((b) => b.roomId === r.id && b.status === 'CHECKED_IN');
        const next = db.reservations
          .filter((b) => b.roomId === r.id && b.checkIn >= today && (b.status === 'CONFIRMED' || b.status === 'PENDING'))
          .sort((a, b) => a.checkIn.localeCompare(b.checkIn))[0];
        const guestName = (gid: string) => fullName(db.guests.find((g) => g.id === gid)!);
        return {
          id: r.id,
          number: r.number,
          floor: r.floor,
          status: r.status,
          notes: r.notes,
          roomType: { id: type.id, name: type.name, priceCents: type.priceCents, capacity: type.capacity },
          occupant: stay ? { reservationId: stay.id, guest: guestName(stay.guestId), checkOut: stay.checkOut } : null,
          nextArrival: next ? { guest: guestName(next.guestId), checkIn: next.checkIn } : null,
        };
      })
      .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
  },

  async create(input: RoomFields) {
    requirePerm('rooms.manage');
    await delay(250);
    const data = roomFields.parse(input);
    const db = getDb();
    if (db.rooms.some((r) => r.number === data.number)) fail(409, `Room ${data.number} already exists`);
    db.rooms.push({ id: uid(), ...data });
    save();
  },

  async update(id: string, input: RoomFields) {
    requirePerm('rooms.manage');
    await delay(250);
    const data = roomFields.parse(input);
    const db = getDb();
    const room = db.rooms.find((r) => r.id === id) ?? fail(404, 'Room not found');
    if (db.rooms.some((r) => r.number === data.number && r.id !== id)) fail(409, `Room ${data.number} already exists`);
    Object.assign(room, data);
    save();
  },

  async setStatus(id: string, status: RoomStatus) {
    requirePerm('rooms.status');
    await delay(150);
    const db = getDb();
    const room = db.rooms.find((r) => r.id === id) ?? fail(404, 'Room not found');
    const inHouse = db.reservations.some((b) => b.roomId === id && b.status === 'CHECKED_IN');
    if (inHouse && status !== 'OCCUPIED') fail(409, `Room ${room.number} has a guest in house. Check them out first.`);
    if (!inHouse && status === 'OCCUPIED') fail(409, 'A room becomes occupied when a guest checks in.');
    room.status = status;
    if (status === 'AVAILABLE') {
      // Finishing cleaning closes the open cleaning tasks for that room.
      db.tasks.filter((t) => t.roomId === id && t.type === 'Cleaning' && t.status !== 'done').forEach((t) => {
        t.status = 'done';
        t.completedAt = nowIso();
      });
    }
    save();
  },

  async remove(id: string) {
    requirePerm('rooms.manage');
    await delay(250);
    const db = getDb();
    const room = db.rooms.find((r) => r.id === id) ?? fail(404, 'Room not found');
    if (db.reservations.some((b) => b.roomId === id)) fail(409, `Room ${room.number} has reservation history. Set it to Out of service instead.`);
    db.rooms = db.rooms.filter((r) => r.id !== id);
    db.tasks = db.tasks.filter((t) => t.roomId !== id);
    save();
  },
};

export const roomTypes = {
  async list() {
    await delay(150);
    const db = getDb();
    return db.roomTypes.map((t) => ({ ...clone(t), roomCount: db.rooms.filter((r) => r.roomTypeId === t.id).length }));
  },
  async create(input: RoomTypeFields) {
    requirePerm('rooms.manage');
    await delay(250);
    const data = roomTypeFields.parse(input);
    const db = getDb();
    if (db.roomTypes.some((t) => t.name.toLowerCase() === data.name.toLowerCase())) fail(409, 'A room type with that name exists');
    db.roomTypes.push({ id: uid(), ...data });
    save();
  },
  async update(id: string, input: RoomTypeFields) {
    requirePerm('rooms.manage');
    await delay(250);
    const data = roomTypeFields.parse(input);
    const db = getDb();
    const t = db.roomTypes.find((x) => x.id === id) ?? fail(404, 'Room type not found');
    Object.assign(t, data);
    save();
  },
  async remove(id: string) {
    requirePerm('rooms.manage');
    await delay(250);
    const db = getDb();
    if (db.rooms.some((r) => r.roomTypeId === id)) fail(409, 'Move or delete the rooms of this type first');
    db.roomTypes = db.roomTypes.filter((t) => t.id !== id);
    save();
  },
};

/* ------------------------------------------------------------------ */
/* Guests                                                              */
/* ------------------------------------------------------------------ */

function toGuestProfile(id: string): GuestProfile {
  const db = getDb();
  const g = db.guests.find((x) => x.id === id)!;
  const stays = db.reservations.filter((r) => r.guestId === id && r.status !== 'CANCELLED');
  return {
    ...clone(g),
    stays: stays.length,
    totalSpentCents: stays.reduce((n, r) => n + paidFor(r.id), 0),
    lastStay: stays.map((r) => r.checkIn).sort().at(-1) ?? null,
  };
}

export const guests = {
  async list(query: { q?: string; vip?: boolean; page?: number; pageSize?: number } = {}): Promise<Paginated<GuestProfile>> {
    await delay(200);
    const db = getDb();
    const list = db.guests
      .filter((g) => (!query.vip || g.vip) && matches(query.q, fullName(g), g.email, g.phone, g.nationality))
      .map((g) => toGuestProfile(g.id))
      .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
    return paginate(list, query.page, query.pageSize);
  },
  /** Light list for pickers. */
  async search(q: string) {
    await delay(120);
    return getDb()
      .guests.filter((g) => matches(q, fullName(g), g.email, g.phone))
      .slice(0, 8)
      .map((g) => ({ id: g.id, name: fullName(g), email: g.email, vip: g.vip }));
  },
  async get(id: string): Promise<GuestProfile & { reservations: Reservation[] }> {
    await delay(150);
    const db = getDb();
    if (!db.guests.some((g) => g.id === id)) fail(404, 'Guest not found');
    return {
      ...toGuestProfile(id),
      reservations: db.reservations
        .filter((r) => r.guestId === id)
        .map(toReservation)
        .sort((a, b) => b.checkIn.localeCompare(a.checkIn)),
    };
  },
  async create(input: GuestFields) {
    requirePerm('guests.create');
    await delay(250);
    const data = guestFields.parse(input);
    const db = getDb();
    if (db.guests.some((g) => g.email === data.email)) fail(409, 'A guest with that email already exists');
    db.guests.push({ id: uid(), ...data, createdAt: nowIso() });
    save();
  },
  async update(id: string, input: GuestFields) {
    requirePerm('guests.update');
    await delay(250);
    const data = guestFields.parse(input);
    const db = getDb();
    const g = db.guests.find((x) => x.id === id) ?? fail(404, 'Guest not found');
    if (db.guests.some((x) => x.email === data.email && x.id !== id)) fail(409, 'Another guest uses that email');
    Object.assign(g, data);
    save();
  },
};

/* ------------------------------------------------------------------ */
/* Housekeeping                                                        */
/* ------------------------------------------------------------------ */

export const housekeeping = {
  async list(query: { assigneeId?: string } = {}): Promise<HousekeepingTask[]> {
    await delay(200);
    const db = getDb();
    const order = { high: 0, normal: 1, low: 2 };
    return db.tasks
      .filter((t) => !query.assigneeId || (query.assigneeId === 'none' ? !t.assigneeId : t.assigneeId === query.assigneeId))
      .map((t) => {
        const room = db.rooms.find((r) => r.id === t.roomId)!;
        const type = db.roomTypes.find((x) => x.id === room.roomTypeId)!;
        const who = t.assigneeId ? db.staff.find((s) => s.id === t.assigneeId) : undefined;
        return {
          id: t.id,
          type: t.type,
          priority: t.priority,
          status: t.status,
          notes: t.notes,
          createdAt: t.createdAt,
          completedAt: t.completedAt,
          room: { id: room.id, number: room.number, floor: room.floor, roomTypeName: type.name, status: room.status },
          assignee: who ? { id: who.id, name: who.name } : null,
        };
      })
      .sort((a, b) => order[a.priority] - order[b.priority] || a.room.number.localeCompare(b.room.number, undefined, { numeric: true }));
  },
  async staff() {
    await delay(50);
    return getDb()
      .staff.filter((s) => s.department === 'Housekeeping' && s.active)
      .map((s) => ({ id: s.id, name: s.name }));
  },
  async create(input: TaskInput) {
    requirePerm('housekeeping.create');
    await delay(250);
    const data = taskInput.parse(input);
    const db = getDb();
    if (!db.rooms.some((r) => r.id === data.roomId)) fail(404, 'Room not found');
    db.tasks.push({ id: uid(), roomId: data.roomId, type: data.type, priority: data.priority, status: 'pending', assigneeId: data.assigneeId || null, notes: data.notes, createdAt: nowIso(), completedAt: null });
    save();
  },
  async setStatus(id: string, status: TaskStatus) {
    requirePerm('housekeeping.work');
    await delay(200);
    const db = getDb();
    const t = db.tasks.find((x) => x.id === id) ?? fail(404, 'Task not found');
    t.status = status;
    t.completedAt = status === 'done' ? nowIso() : null;
    const room = db.rooms.find((r) => r.id === t.roomId)!;
    // Finishing a cleaning or repair makes the room sellable again.
    if (status === 'done' && ((t.type === 'Cleaning' && room.status === 'CLEANING') || (t.type === 'Maintenance' && room.status === 'MAINTENANCE'))) {
      room.status = 'AVAILABLE';
      if (t.type === 'Maintenance') room.notes = '';
    }
    save();
  },
  async assign(id: string, assigneeId: string | null) {
    requirePerm('housekeeping.work');
    await delay(150);
    const t = getDb().tasks.find((x) => x.id === id) ?? fail(404, 'Task not found');
    t.assigneeId = assigneeId;
    save();
  },
  async remove(id: string) {
    requirePerm('housekeeping.delete');
    await delay(150);
    const db = getDb();
    db.tasks = db.tasks.filter((t) => t.id !== id);
    save();
  },
};

/* ------------------------------------------------------------------ */
/* Billing                                                             */
/* ------------------------------------------------------------------ */

function toInvoice(r: DbReservation): Invoice {
  const db = getDb();
  const res = toReservation(r);
  const taxRate = db.settings.taxRatePct / 100;
  const orderLines = db.orders
    .filter((o) => o.reservationId === r.id && o.status !== 'cancelled')
    .map((o) => {
      const total = orderTotal(o);
      return { description: `Room service ${o.number} · ${o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}`, quantity: 1, unitCents: total, totalCents: total };
    })
    .filter((l) => l.totalCents > 0);
  const subtotal = res.totalCents + orderLines.reduce((n, l) => n + l.totalCents, 0);
  const tax = Math.round(subtotal * taxRate);
  const total = subtotal + tax;
  const payments = db.payments.filter((p) => p.reservationId === r.id).sort((a, b) => a.paidAt.localeCompare(b.paidAt));
  const paid = payments.reduce((n, p) => n + p.amountCents, 0);
  const balance = Math.max(0, total - paid);
  return {
    reservation: res,
    number: `INV-${r.reference.slice(4)}`,
    lines: [{ description: `${res.room.roomTypeName} · Room ${res.room.number}`, quantity: res.nights, unitCents: r.rateCents, totalCents: res.totalCents }, ...orderLines],
    subtotalCents: subtotal,
    taxCents: tax,
    totalCents: total,
    paidCents: paid,
    balanceCents: balance,
    status: balance === 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid',
    payments: clone(payments),
  };
}

export const billing = {
  async list(query: { status?: InvoiceStatus; q?: string; page?: number; pageSize?: number } = {}) {
    await delay(200);
    const db = getDb();
    const today = todayIso();
    // Invoices exist for stays that started or are confirmed — not cancelled/pending requests.
    const invoices = db.reservations
      .filter((r) => r.status === 'CHECKED_IN' || r.status === 'CHECKED_OUT' || r.status === 'CONFIRMED')
      .map(toInvoice);
    const summary = {
      outstandingCents: invoices.reduce((n, i) => n + i.balanceCents, 0),
      collectedTodayCents: db.payments.filter((p) => p.paidAt.slice(0, 10) === today).reduce((n, p) => n + p.amountCents, 0),
      collectedMonthCents: db.payments.filter((p) => p.paidAt.slice(0, 7) === today.slice(0, 7)).reduce((n, p) => n + p.amountCents, 0),
      unpaidInHouse: invoices.filter((i) => i.reservation.status === 'CHECKED_IN' && i.balanceCents > 0).length,
      counts: {
        all: invoices.length,
        unpaid: invoices.filter((i) => i.status === 'unpaid').length,
        partial: invoices.filter((i) => i.status === 'partial').length,
        paid: invoices.filter((i) => i.status === 'paid').length,
      },
    };
    const list = invoices
      .filter((i) => !query.status || i.status === query.status)
      .filter((i) => matches(query.q, i.number, i.reservation.reference, i.reservation.guest.name, i.reservation.room.number))
      .sort((a, b) => {
        const rank = (i: Invoice) => (i.reservation.status === 'CHECKED_IN' ? 0 : i.reservation.status === 'CHECKED_OUT' ? 1 : 2);
        const d = rank(a) - rank(b);
        if (d) return d;
        return rank(a) === 2 ? a.reservation.checkIn.localeCompare(b.reservation.checkIn) : b.reservation.checkOut.localeCompare(a.reservation.checkOut);
      });
    return { ...paginate(list, query.page, query.pageSize), summary };
  },
  async get(reservationId: string): Promise<Invoice> {
    await delay(120);
    const r = getDb().reservations.find((x) => x.id === reservationId) ?? fail(404, 'Invoice not found');
    return toInvoice(r);
  },
  async addPayment(reservationId: string, input: PaymentInput): Promise<Invoice> {
    requirePerm('billing.payment');
    await delay(300);
    const data = paymentInput.parse(input);
    const db = getDb();
    const r = db.reservations.find((x) => x.id === reservationId) ?? fail(404, 'Invoice not found');
    const inv = toInvoice(r);
    if (data.amountCents > inv.balanceCents) fail(409, `The balance is only ${(inv.balanceCents / 100).toFixed(2)}`);
    db.payments.push({ id: uid(), reservationId, ...data, paidAt: nowIso() });
    save();
    return toInvoice(r);
  },
};

/* ------------------------------------------------------------------ */
/* Reports & dashboard                                                 */
/* ------------------------------------------------------------------ */

function dailySeries(from: string, days: number) {
  const db = getDb();
  const sellable = db.rooms.length || 1;
  const counted = db.reservations.filter((r) => r.status !== 'CANCELLED' && r.status !== 'PENDING');
  return Array.from({ length: days }, (_, i) => {
    const date = addDaysIso(from, i);
    const nightsOn = counted.filter((r) => r.checkIn <= date && r.checkOut > date);
    return {
      date,
      revenueCents: nightsOn.reduce((n, r) => n + r.rateCents, 0),
      occupancyRate: Math.min(1, nightsOn.length / sellable),
      roomsSold: nightsOn.length,
    };
  });
}

export const reports = {
  async get(days: number): Promise<ReportData> {
    await delay(300);
    const db = getDb();
    const to = todayIso();
    const from = addDaysIso(to, -(days - 1));
    const series = dailySeries(from, days);
    const revenue = series.reduce((n, d) => n + d.revenueCents, 0);
    const sold = series.reduce((n, d) => n + d.roomsSold, 0);
    const end = addDaysIso(to, 1);
    const inRange = db.reservations.filter((r) => r.checkIn < end && r.checkOut > from);
    const kept = inRange.filter((r) => r.status !== 'CANCELLED' && r.status !== 'PENDING');

    const nightsInRange = (r: DbReservation) => {
      const s = r.checkIn > from ? r.checkIn : from;
      const e = r.checkOut < end ? r.checkOut : end;
      return Math.max(0, nightsBetween(s, e));
    };
    const byRoomType = db.roomTypes
      .map((t) => {
        const rs = kept.filter((r) => db.rooms.find((x) => x.id === r.roomId)?.roomTypeId === t.id);
        return {
          name: t.name,
          nights: rs.reduce((n, r) => n + nightsInRange(r), 0),
          revenueCents: rs.reduce((n, r) => n + nightsInRange(r) * r.rateCents, 0),
        };
      })
      .sort((a, b) => b.revenueCents - a.revenueCents);
    const byChannel = channels
      .map((c) => {
        const rs = kept.filter((r) => r.channel === c);
        return { channel: c, reservations: rs.length, revenueCents: rs.reduce((n, r) => n + nightsInRange(r) * r.rateCents, 0) };
      })
      .sort((a, b) => b.revenueCents - a.revenueCents);

    return {
      days,
      from,
      to,
      revenueCents: revenue,
      occupancyRate: sold / (db.rooms.length * days || 1),
      adrCents: sold ? Math.round(revenue / sold) : 0,
      revparCents: Math.round(revenue / (db.rooms.length * days || 1)),
      roomNightsSold: sold,
      reservations: kept.length,
      cancellations: inRange.filter((r) => r.status === 'CANCELLED').length,
      avgStayNights: kept.length ? Math.round((kept.reduce((n, r) => n + nightsBetween(r.checkIn, r.checkOut), 0) / kept.length) * 10) / 10 : 0,
      series: series.map(({ date, revenueCents, occupancyRate }) => ({ date, revenueCents, occupancyRate })),
      byRoomType,
      byChannel,
    };
  },
};

export const dashboard = {
  async getOverview(): Promise<DashboardOverview> {
    await delay(300);
    const db = getDb();
    const today = todayIso();
    const series = dailySeries(addDaysIso(today, -29), 30);
    const last = series.at(-1)!;
    const prev = series.at(-8)!; // same weekday last week
    const adr = (d: (typeof series)[number]) => (d.roomsSold ? Math.round(d.revenueCents / d.roomsSold) : 0);
    const revpar = (d: (typeof series)[number]) => Math.round(d.revenueCents / (db.rooms.length || 1));
    const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 1000) / 10 : 0);

    const name = (gid: string) => fullName(db.guests.find((g) => g.id === gid)!);
    const roomOf = (rid: string) => db.rooms.find((r) => r.id === rid)!;
    const typeName = (rid: string) => db.roomTypes.find((t) => t.id === roomOf(rid).roomTypeId)!.name;
    const thisMonth = today.slice(0, 7);
    const hk = db.tasks;

    return {
      date: today,
      hotelName: db.settings.hotelName,
      kpis: {
        occupancyRate: last.occupancyRate,
        occupancyDeltaPts: Math.round((last.occupancyRate - prev.occupancyRate) * 1000) / 10,
        revenueTodayCents: last.revenueCents,
        revenueDeltaPct: pct(last.revenueCents, prev.revenueCents),
        adrCents: adr(last),
        adrDeltaPct: pct(adr(last), adr(prev)),
        revparCents: revpar(last),
        revparDeltaPct: pct(revpar(last), revpar(prev)),
      },
      revenueSeries: series.map(({ date, revenueCents, occupancyRate }) => ({ date, revenueCents, occupancyRate })),
      roomStatus: (['OCCUPIED', 'AVAILABLE', 'CLEANING', 'MAINTENANCE', 'OUT_OF_SERVICE'] as RoomStatus[]).map((status) => ({
        status,
        count: db.rooms.filter((r) => r.status === status).length,
      })),
      bookingSources: channels
        .map((c) => ({ source: c, bookings: db.reservations.filter((r) => r.channel === c && r.createdAt.slice(0, 7) === thisMonth && r.status !== 'CANCELLED').length }))
        .sort((a, b) => b.bookings - a.bookings),
      movements: [
        ...db.reservations
          .filter((r) => r.checkIn === today && r.status !== 'CANCELLED')
          .map((r) => ({
            id: r.id,
            type: 'arrival' as const,
            guest: name(r.guestId),
            room: roomOf(r.roomId).number,
            roomType: typeName(r.roomId),
            time: db.settings.checkInTime,
            nights: nightsBetween(r.checkIn, r.checkOut),
            status: r.status === 'CHECKED_IN' ? ('checked_in' as const) : ('expected' as const),
          })),
        ...db.reservations
          .filter((r) => r.checkOut === today && (r.status === 'CHECKED_IN' || r.status === 'CHECKED_OUT'))
          .map((r) => ({
            id: r.id,
            type: 'departure' as const,
            guest: name(r.guestId),
            room: roomOf(r.roomId).number,
            roomType: typeName(r.roomId),
            time: db.settings.checkOutTime,
            nights: nightsBetween(r.checkIn, r.checkOut),
            status: r.status === 'CHECKED_OUT' ? ('checked_out' as const) : ('expected' as const),
          })),
      ],
      recentBookings: [...db.reservations]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6)
        .map((r) => ({
          reference: r.reference,
          guest: name(r.guestId),
          roomType: typeName(r.roomId),
          checkIn: r.checkIn,
          checkOut: r.checkOut,
          totalCents: r.rateCents * nightsBetween(r.checkIn, r.checkOut),
          channel: r.channel,
          status: r.status === 'CANCELLED' ? 'cancelled' : r.status === 'PENDING' ? 'pending' : 'confirmed',
        })),
      housekeeping: {
        done: hk.filter((t) => t.status === 'done').length,
        inProgress: hk.filter((t) => t.status === 'in_progress').length,
        pending: hk.filter((t) => t.status === 'pending').length,
      },
      satisfaction: {
        score: 4.7,
        reviews: 1284,
        recent: [
          { guest: 'Emma T.', rating: 5, text: 'Spotless room and the fastest check-in I have ever had.' },
          { guest: 'Bilal A.', rating: 4, text: 'Great breakfast and friendly staff. Wi-Fi was a little slow.' },
          { guest: 'Sophia G.', rating: 5, text: 'The suite view was stunning. Will definitely come back.' },
        ],
      },
    };
  },
};

/* ------------------------------------------------------------------ */
/* Staff & settings                                                    */
/* ------------------------------------------------------------------ */

export const staff = {
  async list(): Promise<StaffProfile[]> {
    await delay(200);
    const db = getDb();
    return db.staff
      .map((s) => ({ ...clone(s), openTasks: db.tasks.filter((t) => t.assigneeId === s.id && t.status !== 'done').length }))
      .sort((a, b) => Number(b.active) - Number(a.active) || Number(!!b.role) - Number(!!a.role) || a.name.localeCompare(b.name));
  },
  async create(input: StaffFields) {
    requirePerm('staff.manage');
    await delay(250);
    const data = staffFields.parse(input);
    const db = getDb();
    if (db.staff.some((s) => s.email === data.email)) fail(409, 'A team member with that email exists');
    db.staff.push({ id: uid(), ...data, createdAt: nowIso(), lastLoginAt: null });
    save();
  },
  async update(id: string, input: StaffFields, currentUserId: string) {
    requirePerm('staff.manage');
    await delay(250);
    const data = staffFields.parse(input);
    const db = getDb();
    const s = db.staff.find((x) => x.id === id) ?? fail(404, 'Team member not found');
    if (id === currentUserId && (!data.active || data.role !== s.role)) fail(409, "You can't deactivate yourself or change your own access");
    if (db.staff.some((x) => x.email === data.email && x.id !== id)) fail(409, 'Another team member uses that email');
    if (s.role === 'ADMIN' && data.role !== 'ADMIN' && db.staff.filter((x) => x.role === 'ADMIN' && x.active).length === 1) {
      fail(409, 'There must always be at least one active admin');
    }
    Object.assign(s, data);
    if (!data.active) db.tasks.filter((t) => t.assigneeId === id && t.status !== 'done').forEach((t) => (t.assigneeId = null));
    save();
  },
};

export const settings = {
  async get(): Promise<HotelSettings> {
    await delay(120);
    return clone(getDb().settings);
  },
  async update(input: HotelSettings): Promise<HotelSettings> {
    requirePerm('settings.manage');
    await delay(300);
    const data = hotelSettings.parse(input);
    getDb().settings = data;
    save();
    return clone(data);
  },
  async resetDemoData() {
    requirePerm('settings.manage');
    await delay(300);
    resetDb();
  },
};

/* ------------------------------------------------------------------ */
/* Room orders (staff side)                                            */
/* ------------------------------------------------------------------ */

const orderTotal = (o: DbOrder) => o.items.reduce((n, i) => n + i.quantity * i.unitCents, 0);

function toOrder(o: DbOrder): RoomOrder {
  const db = getDb();
  const r = db.reservations.find((x) => x.id === o.reservationId)!;
  const g = db.guests.find((x) => x.id === r.guestId)!;
  const room = db.rooms.find((x) => x.id === r.roomId)!;
  return {
    ...clone(o),
    guest: { id: g.id, name: fullName(g) },
    room: { id: room.id, number: room.number },
    totalCents: orderTotal(o),
  };
}

export type OrderFilter = 'active' | 'delivered' | 'cancelled' | 'all';
const ACTIVE_ORDER = ['placed', 'accepted', 'preparing', 'on_the_way'];

export const orders = {
  async list(filter: OrderFilter = 'active'): Promise<RoomOrder[] & { counts?: never }> {
    await delay(150);
    return getDb()
      .orders.filter((o) => filter === 'all' || (filter === 'active' ? ACTIVE_ORDER.includes(o.status) : o.status === filter))
      .map(toOrder)
      .sort((a, b) => b.placedAt.localeCompare(a.placedAt));
  },
  async counts() {
    await delay(50);
    const all = getDb().orders;
    const today = todayIso();
    return {
      active: all.filter((o) => ACTIVE_ORDER.includes(o.status)).length,
      placed: all.filter((o) => o.status === 'placed').length,
      deliveredToday: all.filter((o) => o.status === 'delivered' && o.updatedAt.slice(0, 10) === today).length,
      revenueTodayCents: all.filter((o) => o.status !== 'cancelled' && o.placedAt.slice(0, 10) === today).reduce((n, o) => n + orderTotal(o), 0),
      delivered: all.filter((o) => o.status === 'delivered').length,
      cancelled: all.filter((o) => o.status === 'cancelled').length,
      all: all.length,
    };
  },
  /** Move an order one step along: placed → accepted → preparing → on the way → delivered. */
  async advance(id: string, by: string): Promise<RoomOrder> {
    requirePerm('orders.handle');
    await delay(200);
    const o = getDb().orders.find((x) => x.id === id) ?? fail(404, 'Order not found');
    const next = ORDER_FLOW[o.status] ?? fail(409, 'This order is already closed');
    o.status = next;
    o.updatedAt = nowIso();
    o.history.push({ status: next, at: o.updatedAt, by });
    save();
    return toOrder(o);
  },
  async cancel(id: string, by: string): Promise<RoomOrder> {
    requirePerm('orders.cancel');
    await delay(200);
    const o = getDb().orders.find((x) => x.id === id) ?? fail(404, 'Order not found');
    if (o.status === 'delivered' || o.status === 'cancelled') fail(409, 'This order is already closed');
    o.status = 'cancelled';
    o.updatedAt = nowIso();
    o.history.push({ status: 'cancelled', at: o.updatedAt, by });
    save();
    return toOrder(o);
  },
};

/* ------------------------------------------------------------------ */
/* Guest portal                                                        */
/* ------------------------------------------------------------------ */

const GUEST_KEY = 'hms.guest-session';

function readGuestId(): string | null {
  try {
    return sessionStorage.getItem(GUEST_KEY) ?? localStorage.getItem(GUEST_KEY);
  } catch {
    return null;
  }
}

function currentGuest() {
  const id = readGuestId();
  const g = id ? getDb().guests.find((x) => x.id === id) : undefined;
  return g ?? fail(401, 'Please sign in again');
}

/** The stay a guest can order to: checked in right now. */
function activeStay(guestId: string) {
  return getDb().reservations.find((r) => r.guestId === guestId && r.status === 'CHECKED_IN');
}

export const guestPortal = {
  async getSession(): Promise<GuestSession | null> {
    await delay(80);
    const id = readGuestId();
    const g = id ? getDb().guests.find((x) => x.id === id) : undefined;
    return g ? { guestId: g.id, name: fullName(g), firstName: g.firstName } : null;
  },

  async login(input: GuestLoginInput): Promise<GuestSession> {
    await delay(500);
    const data = guestLoginInput.parse(input);
    const db = getDb();
    const r = db.reservations.find((x) => x.reference === data.reference);
    const g = r && db.guests.find((x) => x.id === r.guestId);
    if (!r || !g || g.lastName.toLowerCase() !== data.lastName.toLowerCase()) {
      fail(401, 'We could not find a booking with that reference and last name');
    }
    try {
      sessionStorage.removeItem(GUEST_KEY);
      localStorage.removeItem(GUEST_KEY);
      (data.remember ? localStorage : sessionStorage).setItem(GUEST_KEY, g!.id);
    } catch {
      /* storage blocked */
    }
    return { guestId: g!.id, name: fullName(g!), firstName: g!.firstName };
  },

  /** Demo helper: a reference + last name of a guest who is checked in right now. */
  async demoCredentials(): Promise<{ reference: string; lastName: string } | null> {
    await delay(50);
    const db = getDb();
    const r = db.reservations.find((x) => x.status === 'CHECKED_IN');
    const g = r && db.guests.find((x) => x.id === r.guestId);
    return r && g ? { reference: r.reference, lastName: g.lastName } : null;
  },

  async hotel() {
    await delay(50);
    const { hotelName, phone, checkInTime, checkOutTime, email, currency } = getDb().settings;
    return { hotelName, phone, checkInTime, checkOutTime, email, currency };
  },

  async logout() {
    try {
      sessionStorage.removeItem(GUEST_KEY);
      localStorage.removeItem(GUEST_KEY);
    } catch {
      /* ignore */
    }
  },

  async profile() {
    await delay(120);
    const g = currentGuest();
    return toGuestProfile(g.id);
  },

  async stays(): Promise<GuestStay[]> {
    await delay(150);
    const g = currentGuest();
    const db = getDb();
    const rank = (s: BookingStatus) => (s === 'CHECKED_IN' ? 0 : s === 'CONFIRMED' || s === 'PENDING' ? 1 : 2);
    return db.reservations
      .filter((r) => r.guestId === g.id)
      .map((r) => {
        const inv = toInvoice(r);
        return {
          ...inv.reservation,
          roomServiceCents: inv.subtotalCents - inv.reservation.totalCents,
          taxCents: inv.taxCents,
          grandTotalCents: inv.totalCents,
          balanceCents: r.status === 'CANCELLED' ? 0 : inv.balanceCents,
          canOrder: r.status === 'CHECKED_IN',
        };
      })
      .sort((a, b) => rank(a.status) - rank(b.status) || b.checkIn.localeCompare(a.checkIn));
  },

  async menu(): Promise<MenuItem[]> {
    await delay(120);
    return clone(getDb().menu.filter((m) => m.available));
  },

  async myOrders(): Promise<RoomOrder[]> {
    await delay(120);
    const g = currentGuest();
    const db = getDb();
    const mine = new Set(db.reservations.filter((r) => r.guestId === g.id).map((r) => r.id));
    return db.orders
      .filter((o) => mine.has(o.reservationId))
      .map(toOrder)
      .sort((a, b) => b.placedAt.localeCompare(a.placedAt));
  },

  async placeOrder(input: OrderInput): Promise<RoomOrder> {
    await delay(500);
    const data = orderInput.parse(input);
    const g = currentGuest();
    const stay = activeStay(g.id) ?? fail(409, 'Room orders are available once you have checked in');
    const db = getDb();
    const items = data.items.map((line) => {
      const m = db.menu.find((x) => x.id === line.menuItemId && x.available) ?? fail(409, 'An item in your cart is no longer available');
      return { menuItemId: m.id, name: m.name, quantity: line.quantity, unitCents: m.priceCents };
    });
    const at = nowIso();
    db.orderSeq += 1;
    const o: DbOrder = {
      id: uid(),
      number: `RS-${db.orderSeq}`,
      reservationId: stay.id,
      items,
      notes: data.notes,
      deliverAt: data.deliverAt,
      status: 'placed',
      placedAt: at,
      updatedAt: at,
      history: [{ status: 'placed', at, by: fullName(g) }],
    };
    db.orders.push(o);
    save();
    return toOrder(o);
  },

  /** Guests may cancel until the kitchen accepts the order. */
  async cancelOrder(id: string): Promise<RoomOrder> {
    await delay(250);
    const g = currentGuest();
    const db = getDb();
    const o = db.orders.find((x) => x.id === id) ?? fail(404, 'Order not found');
    const r = db.reservations.find((x) => x.id === o.reservationId)!;
    if (r.guestId !== g.id) fail(404, 'Order not found');
    if (o.status !== 'placed') fail(409, 'The kitchen has already started this order. Please call reception to change it.');
    o.status = 'cancelled';
    o.updatedAt = nowIso();
    o.history.push({ status: 'cancelled', at: o.updatedAt, by: fullName(g) });
    save();
    return toOrder(o);
  },
};

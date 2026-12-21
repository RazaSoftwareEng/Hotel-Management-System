/**
 * DEMO DATA STORE.
 * One consistent, generated hotel that all admin pages read and write.
 * It is saved in this browser's localStorage so changes survive a reload,
 * and regenerated each new day (dates are relative to "today").
 * Replace with Supabase tables later; the shapes mirror what those tables need.
 */
import {
  addDaysIso,
  todayIso,
  type BookingStatus,
  type Channel,
  type Department,
  type MenuItem,
  type OrderStatus,
  type HotelSettings,
  type PaymentMethod,
  type RoomStatus,
  type StaffRole,
  type TaskPriority,
  type TaskStatus,
  type TaskType,
} from '@hotel/shared';

export interface DbRoomType {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  capacity: number;
  amenities: string[];
}
export interface DbRoom {
  id: string;
  number: string;
  floor: number;
  roomTypeId: string;
  status: RoomStatus;
  notes: string;
}
export interface DbGuest {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality: string;
  vip: boolean;
  notes: string;
  createdAt: string;
}
export interface DbReservation {
  id: string;
  reference: string;
  guestId: string;
  roomId: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  status: BookingStatus;
  channel: Channel;
  rateCents: number;
  notes: string;
  createdAt: string;
}
export interface DbTask {
  id: string;
  roomId: string;
  type: TaskType;
  priority: TaskPriority;
  status: TaskStatus;
  assigneeId: string | null;
  notes: string;
  createdAt: string;
  completedAt: string | null;
}
export interface DbPayment {
  id: string;
  reservationId: string;
  amountCents: number;
  method: PaymentMethod;
  note: string;
  paidAt: string;
}
export interface DbStaff {
  id: string;
  name: string;
  email: string;
  phone: string;
  department: Department;
  /** Admin-panel access; null = team member without a login. */
  role: StaffRole | null;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}
export interface DB {
  version: 1;
  generatedOn: string;
  settings: HotelSettings;
  roomTypes: DbRoomType[];
  rooms: DbRoom[];
  guests: DbGuest[];
  reservations: DbReservation[];
  tasks: DbTask[];
  payments: DbPayment[];
  staff: DbStaff[];
  menu: MenuItem[];
  orders: DbOrder[];
  orderSeq: number;
}

export interface DbOrder {
  id: string;
  number: string;
  reservationId: string;
  items: { menuItemId: string; name: string; quantity: number; unitCents: number }[];
  notes: string;
  deliverAt: string | null;
  status: OrderStatus;
  placedAt: string;
  updatedAt: string;
  history: { status: OrderStatus; at: string; by: string }[];
}

const KEY = 'hms.demo-db.v4';

/* ------------------------------------------------------------------ */
/* Generation                                                          */
/* ------------------------------------------------------------------ */

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newReference(rand: () => number = Math.random) {
  let s = '';
  for (let i = 0; i < 6; i++) s += REF_ALPHABET[Math.floor(rand() * REF_ALPHABET.length)];
  return `HMS-${s}`;
}

const FIRST = ['Ahmed', 'Ayesha', 'Bilal', 'Fatima', 'Hamza', 'Hina', 'Imran', 'Zara', 'Usman', 'Sana', 'Omar', 'Mariam', 'Emma', 'Lucas', 'Olivia', 'Noah', 'Sophia', 'James', 'Mia', 'Daniel', 'Chloe', 'Ali', 'Noor', 'Hassan', 'Amna', 'Ethan', 'Grace', 'Yusuf', 'Leila', 'David'];
const LAST = ['Khan', 'Malik', 'Sheikh', 'Ahmed', 'Raza', 'Iqbal', 'Qureshi', 'Hussain', 'Siddiqui', 'Butt', 'Thompson', 'Martin', 'Brown', 'Williams', 'Garcia', 'Wilson', 'Lee', 'Taylor', 'Anderson', 'Clark', 'Noor', 'Farooq', 'Chaudhry', 'Mirza'];
const NATIONS = ['Pakistan', 'Pakistan', 'Pakistan', 'UAE', 'United Kingdom', 'United States', 'Germany', 'Saudi Arabia', 'China', 'Turkey'];
const CHANNEL_WEIGHTS: [Channel, number][] = [
  ['Direct website', 0.36],
  ['Booking.com', 0.3],
  ['Expedia', 0.18],
  ['Walk-in', 0.08],
  ['Phone', 0.08],
];

function pickWeighted<T>(rand: () => number, items: [T, number][]): T {
  let r = rand();
  for (const [v, w] of items) {
    if ((r -= w) <= 0) return v;
  }
  return items[items.length - 1]![0];
}

function generate(today: string): DB {
  const rand = rng(Number(today.replace(/-/g, '')));
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)]!;
  const iso = (dateIso: string, hour = 10) => `${dateIso}T${String(hour).padStart(2, '0')}:00:00.000Z`;

  const roomTypes: DbRoomType[] = [
    { id: uid(), name: 'Standard Double', description: 'Comfortable room with a double bed, work desk and rain shower.', priceCents: 1_250_000, capacity: 2, amenities: ['Wi-Fi', 'Air conditioning', 'Rain shower', 'Work desk'] },
    { id: uid(), name: 'Standard Twin', description: 'Two single beds, ideal for friends or colleagues.', priceCents: 1_350_000, capacity: 2, amenities: ['Wi-Fi', 'Air conditioning', 'Smart TV'] },
    { id: uid(), name: 'Deluxe King', description: 'Spacious room with a king bed, seating area and city view.', priceCents: 2_200_000, capacity: 3, amenities: ['Wi-Fi', 'City view', 'Minibar', 'Bathtub', 'Coffee machine'] },
    { id: uid(), name: 'Executive Suite', description: 'Separate living room, king bed and lounge access.', priceCents: 4_500_000, capacity: 3, amenities: ['Wi-Fi', 'Lounge access', 'Living room', 'Bathtub', 'Minibar'] },
    { id: uid(), name: 'Family Suite', description: 'Two connected rooms with a king bed and two singles.', priceCents: 3_500_000, capacity: 5, amenities: ['Wi-Fi', 'Kitchenette', 'Two bathrooms', 'Sofa bed'] },
  ];
  const [std, twin, deluxe, exec, family] = roomTypes as [DbRoomType, DbRoomType, DbRoomType, DbRoomType, DbRoomType];

  // 4 floors × 10 rooms
  const layout = [std, std, std, twin, twin, twin, deluxe, deluxe, deluxe, deluxe];
  const rooms: DbRoom[] = [];
  for (let floor = 1; floor <= 4; floor++) {
    layout.forEach((t, i) => {
      const type = floor === 4 && i >= 6 ? (i >= 8 ? family : exec) : t;
      rooms.push({ id: uid(), number: `${floor}${String(i + 1).padStart(2, '0')}`, floor, roomTypeId: type.id, status: 'AVAILABLE', notes: '' });
    });
  }
  const typeOf = (roomId: string) => roomTypes.find((t) => t.id === rooms.find((r) => r.id === roomId)!.roomTypeId)!;

  const guests: DbGuest[] = [];
  const usedEmails = new Set<string>();
  for (let i = 0; i < 120; i++) {
    const firstName = pick(FIRST);
    const lastName = pick(LAST);
    let email = `${firstName}.${lastName}`.toLowerCase() + '@example.com';
    if (usedEmails.has(email)) email = `${firstName}.${lastName}${i}`.toLowerCase() + '@example.com';
    usedEmails.add(email);
    guests.push({
      id: uid(),
      firstName,
      lastName,
      email,
      phone: `+92 3${Math.floor(rand() * 10)}${Math.floor(rand() * 10)} ${Math.floor(1_000_000 + rand() * 8_999_999)}`,
      nationality: pick(NATIONS),
      vip: rand() < 0.08,
      notes: rand() < 0.1 ? pick(['Prefers high floor', 'Allergic to feathers', 'Late arrival usually', 'Corporate rate']) : '',
      createdAt: iso(addDaysIso(today, -Math.floor(rand() * 400) - 70)),
    });
  }

  // Reservations: walk each room's calendar from 75 days ago to 30 days ahead.
  const reservations: DbReservation[] = [];
  const start = addDaysIso(today, -75);
  const end = addDaysIso(today, 30);
  for (const room of rooms) {
    const type = typeOf(room.id);
    let cursor = addDaysIso(start, Math.floor(rand() * 4));
    let dueOutToday = false; // a guest still in the room, leaving today
    while (cursor < end) {
      const isFuture = cursor > today;
      const gap = Math.floor(rand() * (isFuture ? 5 : 4));
      const checkIn = addDaysIso(cursor, gap);
      const nights = 2 + Math.floor(rand() * 4) + (rand() < 0.25 ? Math.floor(rand() * 5) : 0);
      const checkOut = addDaysIso(checkIn, nights);
      if (checkIn >= end) break;

      let status: BookingStatus;
      if (checkOut === today) status = rand() < 0.5 ? 'CHECKED_IN' : 'CHECKED_OUT'; // due out today
      else if (checkOut < today) status = rand() < 0.06 ? 'CANCELLED' : 'CHECKED_OUT';
      else if (checkIn < today) status = 'CHECKED_IN';
      // The next guest can't be in the room until the previous one has left.
      else if (checkIn === today) status = !dueOutToday && rand() < 0.35 ? 'CHECKED_IN' : 'CONFIRMED';
      else status = rand() < 0.07 ? 'CANCELLED' : rand() < 0.2 ? 'PENDING' : 'CONFIRMED';

      const weekendBump = rand() < 0.3 ? 1.1 : 1;
      const guest = pick(guests);
      reservations.push({
        id: uid(),
        reference: newReference(rand),
        guestId: guest.id,
        roomId: room.id,
        checkIn,
        checkOut,
        adults: Math.min(type.capacity, 1 + Math.floor(rand() * 2)),
        children: type.capacity > 2 && rand() < 0.4 ? 1 : 0,
        status,
        channel: pickWeighted(rand, CHANNEL_WEIGHTS),
        rateCents: Math.round((type.priceCents * weekendBump) / 10_000) * 10_000, // whole Rs 100
        notes: rand() < 0.12 ? pick(['Airport pickup requested', 'Late check-in', 'Honeymoon — add flowers', 'Extra pillows', 'Quiet room please']) : '',
        createdAt: iso(addDaysIso(checkIn, -1 - Math.floor(rand() * 25)), 8 + Math.floor(rand() * 12)),
      });
      dueOutToday = checkOut === today && status === 'CHECKED_IN';
      cursor = checkOut;
    }
  }

  // Room statuses from what is happening today.
  for (const room of rooms) {
    const inHouse = reservations.some((r) => r.roomId === room.id && r.status === 'CHECKED_IN');
    const departedToday = reservations.some((r) => r.roomId === room.id && r.status === 'CHECKED_OUT' && r.checkOut === today);
    room.status = inHouse ? 'OCCUPIED' : departedToday ? 'CLEANING' : 'AVAILABLE';
  }
  // A few rooms out of order (only ones with nobody in them now or arriving today).
  const free = rooms.filter(
    (r) => r.status === 'AVAILABLE' && !reservations.some((b) => b.roomId === r.id && b.checkIn === today && b.status !== 'CANCELLED'),
  );
  free.slice(0, 2).forEach((r) => {
    r.status = 'MAINTENANCE';
    r.notes = 'AC unit being serviced';
  });
  free.slice(2, 3).forEach((r) => {
    r.status = 'OUT_OF_SERVICE';
    r.notes = 'Bathroom renovation until next week';
  });

  // Staff
  const staffSeed: Omit<DbStaff, 'createdAt' | 'lastLoginAt'>[] = [
    { id: 'u-admin', name: 'Ali Raza', email: 'admin@hms.com', phone: '+92 300 1234567', department: 'Management', role: 'ADMIN', active: true },
    { id: 'u-manager', name: 'Ayesha Khan', email: 'manager@hms.com', phone: '+92 301 2345678', department: 'Management', role: 'MANAGER', active: true },
    { id: uid(), name: 'Sara Khan', email: 'sara.khan@hms.com', phone: '+92 302 3456789', department: 'Front office', role: 'MANAGER', active: true },
    { id: uid(), name: 'Omar Farooq', email: 'omar.farooq@hms.com', phone: '+92 303 4567890', department: 'Front office', role: 'MANAGER', active: true },
    { id: uid(), name: 'Nadia Butt', email: 'nadia.butt@hms.com', phone: '+92 304 5678901', department: 'Housekeeping', role: null, active: true },
    { id: uid(), name: 'Kamran Ali', email: 'kamran.ali@hms.com', phone: '+92 305 6789012', department: 'Housekeeping', role: null, active: true },
    { id: uid(), name: 'Rubina Shah', email: 'rubina.shah@hms.com', phone: '+92 306 7890123', department: 'Housekeeping', role: null, active: true },
    { id: uid(), name: 'Bilal Chaudhry', email: 'bilal.chef@hms.com', phone: '+92 308 1112233', department: 'Kitchen', role: null, active: true },
    { id: uid(), name: 'Faisal Mirza', email: 'faisal.mirza@hms.com', phone: '+92 307 8901234', department: 'Maintenance', role: null, active: false },
  ];
  const staff: DbStaff[] = staffSeed.map((s, i) => ({
    ...s,
    createdAt: iso(addDaysIso(today, -300 + i * 25)),
    lastLoginAt: s.role && s.active ? iso(addDaysIso(today, -Math.floor(rand() * 3)), 7 + i) : null,
  }));
  const housekeepers = staff.filter((s) => s.department === 'Housekeeping' && s.active);

  // Housekeeping tasks for today.
  const tasks: DbTask[] = [];
  for (const room of rooms) {
    if (room.status === 'CLEANING') {
      const r = rand();
      tasks.push({
        id: uid(),
        roomId: room.id,
        type: 'Cleaning',
        priority: reservations.some((b) => b.roomId === room.id && b.checkIn === today && b.status === 'CONFIRMED') ? 'high' : 'normal',
        status: r < 0.4 ? 'in_progress' : 'pending',
        assigneeId: r < 0.75 ? pick(housekeepers).id : null,
        notes: '',
        createdAt: iso(today, 11),
        completedAt: null,
      });
    } else if (room.status === 'OCCUPIED' && rand() < 0.55) {
      const done = rand() < 0.6;
      tasks.push({
        id: uid(),
        roomId: room.id,
        type: rand() < 0.75 ? 'Cleaning' : 'Turndown',
        priority: 'normal',
        status: done ? 'done' : rand() < 0.5 ? 'in_progress' : 'pending',
        assigneeId: pick(housekeepers).id,
        notes: rand() < 0.2 ? 'Guest asked for service after 2pm' : '',
        createdAt: iso(today, 8),
        completedAt: done ? iso(today, 10 + Math.floor(rand() * 3)) : null,
      });
    } else if (room.status === 'MAINTENANCE') {
      tasks.push({ id: uid(), roomId: room.id, type: 'Maintenance', priority: 'high', status: 'in_progress', assigneeId: null, notes: room.notes, createdAt: iso(addDaysIso(today, -1), 15), completedAt: null });
    } else if (room.status === 'AVAILABLE' && rand() < 0.12) {
      tasks.push({ id: uid(), roomId: room.id, type: 'Inspection', priority: 'low', status: 'done', assigneeId: pick(housekeepers).id, notes: '', createdAt: iso(today, 9), completedAt: iso(today, 9) });
    }
  }

  // Payments
  const payments: DbPayment[] = [];
  const methods: PaymentMethod[] = ['Card', 'Card', 'Cash', 'Online', 'Bank transfer'];
  for (const r of reservations) {
    if (r.status === 'CANCELLED') continue;
    const nights = Math.round((Date.parse(r.checkOut) - Date.parse(r.checkIn)) / 86_400_000);
    const gross = Math.round(r.rateCents * nights * 1.16);
    if (r.status === 'CHECKED_OUT') {
      payments.push({ id: uid(), reservationId: r.id, amountCents: gross, method: pick(methods), note: '', paidAt: iso(r.checkOut, 11) });
    } else if (r.status === 'CHECKED_IN') {
      const share = rand();
      if (share > 0.2) payments.push({ id: uid(), reservationId: r.id, amountCents: share > 0.6 ? gross : Math.round(gross * 0.3), method: pick(methods), note: share > 0.6 ? '' : 'Deposit', paidAt: iso(r.checkIn, 14) });
    } else if (r.status === 'CONFIRMED' && rand() < 0.45) {
      payments.push({ id: uid(), reservationId: r.id, amountCents: Math.round(gross * 0.3), method: 'Online', note: 'Deposit', paidAt: r.createdAt });
    }
  }

  // In-room dining menu (prices in paisa).
  const m = (category: MenuItem['category'], name: string, description: string, rupees: number, prepMinutes: number, extra: Partial<MenuItem> = {}): MenuItem => ({
    id: uid(),
    category,
    name,
    description,
    priceCents: rupees * 100,
    prepMinutes,
    available: true,
    ...extra,
  });
  const menu: MenuItem[] = [
    m('Breakfast', 'Desi Breakfast', 'Halwa puri, chana, aloo bhujia and lassi', 1_450, 25, { popular: true, vegetarian: true }),
    m('Breakfast', 'English Breakfast', 'Eggs your way, chicken sausages, beans, toast, juice', 1_850, 20),
    m('Breakfast', 'Paratha & Omelette', 'Two lachha parathas, cheese omelette, chai', 950, 15, { popular: true }),
    m('Breakfast', 'Fruit & Yogurt Bowl', 'Seasonal fruit, Greek yogurt, honey, granola', 850, 10, { vegetarian: true }),
    m('Mains', 'Chicken Karahi (half)', 'Tomato-ginger karahi with two naans', 2_400, 35, { popular: true }),
    m('Mains', 'Mutton Biryani', 'Sindhi-style biryani with raita and salad', 2_200, 30),
    m('Mains', 'Daal Makhni & Rice', 'Slow-cooked black lentils, jeera rice', 1_350, 20, { vegetarian: true }),
    m('Mains', 'Grilled Chicken', 'Herb chicken, sauteed vegetables, mashed potato', 2_100, 30),
    m('Mains', 'Beef Burger & Fries', 'Smash patty, cheddar, house sauce, fries', 1_650, 20),
    m('Snacks', 'Club Sandwich', 'Chicken, egg, cheese, fries', 1_250, 15, { popular: true }),
    m('Snacks', 'Chicken Tikka Pizza', 'Nine-inch thin crust, tikka, onions, peppers', 1_750, 25),
    m('Snacks', 'Samosa Platter', 'Four potato samosas with chutneys', 650, 15, { vegetarian: true }),
    m('Drinks', 'Doodh Patti Chai', 'Pot for two', 450, 8, { popular: true, vegetarian: true }),
    m('Drinks', 'Cappuccino', 'Double shot', 650, 8, { vegetarian: true }),
    m('Drinks', 'Fresh Lime Soda', 'Sweet or salted', 450, 5, { vegetarian: true }),
    m('Drinks', 'Mineral Water 1.5L', 'Chilled', 200, 5, { vegetarian: true }),
    m('Desserts', 'Gulab Jamun', 'Three pieces, served warm', 550, 10, { vegetarian: true }),
    m('Desserts', 'Chocolate Fudge Cake', 'With vanilla ice cream', 850, 10, { vegetarian: true }),
    m('Room requests', 'Extra Towels', 'Two fresh bath towels', 0, 15),
    m('Room requests', 'Extra Pillow & Blanket', 'Delivered to your room', 0, 15),
    m('Room requests', 'Toiletries Kit', 'Toothbrush, paste, comb, shaving kit', 0, 10),
    m('Room requests', 'Iron & Ironing Board', 'Returned at checkout', 0, 15),
  ];

  // Sample room orders: history for recent stays, a few live ones for in-house guests.
  const orders: DbOrder[] = [];
  let orderSeq = 1000;
  const food = menu.filter((x) => x.priceCents > 0);
  const flow: OrderStatus[] = ['placed', 'accepted', 'preparing', 'on_the_way', 'delivered'];
  const makeOrder = (r: DbReservation, placedAt: string, status: OrderStatus) => {
    const picked = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => pick(food));
    const items = [...new Map(picked.map((it) => [it.id, it])).values()].map((it) => ({
      menuItemId: it.id,
      name: it.name,
      quantity: 1 + Math.floor(rand() * 2),
      unitCents: it.priceCents,
    }));
    const upto = status === 'cancelled' ? 1 : flow.indexOf(status) + 1;
    const t0 = Date.parse(placedAt);
    const history = flow.slice(0, upto).map((st, i) => ({ status: st, at: new Date(t0 + i * 6 * 60_000).toISOString(), by: i === 0 ? 'Guest' : 'Ayesha Khan' }));
    if (status === 'cancelled') history.push({ status: 'cancelled', at: new Date(t0 + 4 * 60_000).toISOString(), by: 'Ali Raza' });
    orders.push({
      id: uid(),
      number: `RS-${++orderSeq}`,
      reservationId: r.id,
      items,
      notes: rand() < 0.25 ? pick(['Less spicy please', 'No onions', 'Ring the bell twice', 'Extra ketchup']) : '',
      deliverAt: null,
      status,
      placedAt,
      updatedAt: history[history.length - 1]!.at,
      history,
    });
  };
  for (const r of reservations) {
    if (r.status === 'CHECKED_OUT' && r.checkOut >= addDaysIso(today, -20) && rand() < 0.45) {
      makeOrder(r, iso(r.checkIn, 19 + Math.floor(rand() * 3)), rand() < 0.08 ? 'cancelled' : 'delivered');
    }
  }
  const inHouse = reservations.filter((r) => r.status === 'CHECKED_IN');
  const nowMs = Date.now();
  const live: OrderStatus[] = ['delivered', 'delivered', 'delivered', 'on_the_way', 'preparing', 'accepted', 'placed', 'placed'];
  live.forEach((st, i) => {
    const r = inHouse[(i * 3) % Math.max(1, inHouse.length)];
    if (r) makeOrder(r, new Date(nowMs - (live.length - i) * 9 * 60_000).toISOString(), st);
  });

  // Guests who already left settled their room-service bill too.
  for (const o of orders) {
    const r = reservations.find((x) => x.id === o.reservationId)!;
    if (r.status !== 'CHECKED_OUT' || o.status !== 'delivered') continue;
    const amount = Math.round(o.items.reduce((n, it) => n + it.quantity * it.unitCents, 0) * 1.16);
    if (amount > 0) payments.push({ id: uid(), reservationId: r.id, amountCents: amount, method: 'Card', note: `Room service ${o.number}`, paidAt: iso(r.checkOut, 11) });
  }

  return {
    version: 1,
    generatedOn: today,
    settings: {
      hotelName: 'Grand Horizon Hotel',
      email: 'frontdesk@grandhorizon.com',
      phone: '+92 51 111 222 333',
      address: 'Jinnah Avenue, Blue Area, Islamabad, Pakistan',
      currency: 'PKR',
      taxRatePct: 16,
      checkInTime: '14:00',
      checkOutTime: '12:00',
      notifyNewBooking: true,
      notifyCancellation: true,
      notifyDailySummary: false,
    },
    roomTypes,
    rooms,
    guests,
    reservations,
    tasks,
    payments,
    staff,
    menu,
    orders,
    orderSeq,
  };
}

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */

let db: DB | null = null;

export function getDb(): DB {
  const today = todayIso();
  if (db && db.generatedOn === today) return db;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed.version === 1 && parsed.generatedOn === today) {
        db = parsed;
        return db;
      }
    }
  } catch {
    /* fall through to a fresh dataset */
  }
  db = generate(today);
  save();
  return db;
}

export const DB_KEY = KEY;
export const DB_EVENT = 'hms:db-change';

export function save() {
  try {
    if (db) localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* storage full or blocked: changes stay in memory for this tab */
  }
  // Same tab: tell listeners. Other tabs get the browser's own `storage` event.
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(DB_EVENT));
}

// Another tab (e.g. a guest ordering on their phone in demo mode) changed the data: reload it.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) db = null;
  });
}

export function resetDb() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  db = generate(todayIso());
  save();
}

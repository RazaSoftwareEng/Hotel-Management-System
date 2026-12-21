import type {
  Booking,
  BookingListQuery,
  BookingStatus,
  BookingUpdate,
  DashboardSummary,
  Guest,
  GuestInput,
  GuestListQuery,
  GuestUpdate,
  Paginated,
  Room,
  RoomInput,
  RoomListQuery,
  RoomStatus,
  RoomType,
  RoomTypeInput,
  RoomTypeUpdate,
  RoomUpdate,
  StaffBookingInput,
  StaffCreateInput,
  StaffMember,
  StaffUpdateInput,
} from '@hotel/shared';
import { api } from '../api';

const A = '/api/admin';

export const dashboardService = {
  getSummary: () => api.get<DashboardSummary>(`${A}/dashboard`),
};

export const roomTypesService = {
  list: () => api.get<RoomType[]>(`${A}/room-types`),
  create: (input: RoomTypeInput) => api.post<RoomType>(`${A}/room-types`, input),
  update: (id: string, input: RoomTypeUpdate) => api.patch<RoomType>(`${A}/room-types/${id}`, input),
  remove: (id: string) => api.delete(`${A}/room-types/${id}`),
};

export const roomsService = {
  list: (q: RoomListQuery = {}) => api.get<Room[]>(`${A}/rooms`, q),
  create: (input: RoomInput) => api.post<Room>(`${A}/rooms`, input),
  update: (id: string, input: RoomUpdate) => api.patch<Room>(`${A}/rooms/${id}`, input),
  setStatus: (id: string, status: RoomStatus) => api.post<Room>(`${A}/rooms/${id}/status`, { status }),
  remove: (id: string) => api.delete(`${A}/rooms/${id}`),
};

export const guestsService = {
  list: (q: GuestListQuery = {}) => api.get<Paginated<Guest>>(`${A}/guests`, q),
  get: (id: string) => api.get<Guest & { bookings: Booking[] }>(`${A}/guests/${id}`),
  create: (input: GuestInput) => api.post<Guest>(`${A}/guests`, input),
  update: (id: string, input: GuestUpdate) => api.patch<Guest>(`${A}/guests/${id}`, input),
};

export const bookingsService = {
  list: (q: BookingListQuery = {}) => api.get<Paginated<Booking>>(`${A}/bookings`, q),
  get: (id: string) => api.get<Booking>(`${A}/bookings/${id}`),
  create: (input: StaffBookingInput) => api.post<Booking>(`${A}/bookings`, input),
  update: (id: string, input: BookingUpdate) => api.patch<Booking>(`${A}/bookings/${id}`, input),
  setStatus: (id: string, status: BookingStatus) => api.post<Booking>(`${A}/bookings/${id}/status`, { status }),
};

export const staffService = {
  list: () => api.get<StaffMember[]>(`${A}/staff`),
  create: (input: StaffCreateInput) => api.post<StaffMember>(`${A}/staff`, input),
  update: (id: string, input: StaffUpdateInput) => api.patch<StaffMember>(`${A}/staff/${id}`, input),
};

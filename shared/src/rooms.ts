import { z } from 'zod';
import { trimmed } from './common';

export const roomStatuses = ['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE', 'OUT_OF_SERVICE'] as const;
export const roomStatus = z.enum(roomStatuses);
export type RoomStatus = z.infer<typeof roomStatus>;

export const roomTypeInput = z.object({
  name: trimmed(1, 80),
  description: z.string().trim().max(2000).default(''),
  priceCents: z.number().int().min(0).max(10_000_000),
  capacity: z.number().int().min(1).max(20),
  amenities: z.array(trimmed(1, 60)).max(30).default([]),
});
export type RoomTypeInput = z.input<typeof roomTypeInput>;
export const roomTypeUpdate = z.object({
  name: trimmed(1, 80).optional(),
  description: z.string().trim().max(2000).optional(),
  priceCents: z.number().int().min(0).max(10_000_000).optional(),
  capacity: z.number().int().min(1).max(20).optional(),
  amenities: z.array(trimmed(1, 60)).max(30).optional(),
});
export type RoomTypeUpdate = z.input<typeof roomTypeUpdate>;

export interface RoomType {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  capacity: number;
  amenities: string[];
  roomCount: number;
}

export const roomInput = z.object({
  number: trimmed(1, 10),
  floor: z.number().int().min(-5).max(200),
  roomTypeId: z.string().uuid(),
  status: roomStatus.default('AVAILABLE'),
  notes: z.string().trim().max(1000).default(''),
});
export type RoomInput = z.input<typeof roomInput>;
export const roomUpdate = z.object({
  number: trimmed(1, 10).optional(),
  floor: z.number().int().min(-5).max(200).optional(),
  roomTypeId: z.string().uuid().optional(),
  status: roomStatus.optional(),
  notes: z.string().trim().max(1000).optional(),
});
export type RoomUpdate = z.input<typeof roomUpdate>;

export const roomStatusInput = z.object({ status: roomStatus });
export type RoomStatusInput = z.infer<typeof roomStatusInput>;

export const roomListQuery = z.object({
  status: roomStatus.optional(),
  roomTypeId: z.string().uuid().optional(),
});
export type RoomListQuery = z.infer<typeof roomListQuery>;

export interface Room {
  id: string;
  number: string;
  floor: number;
  status: RoomStatus;
  notes: string;
  roomType: { id: string; name: string };
}

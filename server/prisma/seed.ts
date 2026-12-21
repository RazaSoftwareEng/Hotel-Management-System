/**
 * Creates the first admin account and some demo rooms.
 * Safe to run more than once: existing records are left alone.
 */
import { existsSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/password';

if (existsSync('.env')) process.loadEnvFile('.env');
const prisma = new PrismaClient();

const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@hotel.local').toLowerCase();
const adminPassword = process.env.SEED_ADMIN_PASSWORD;

if (!adminPassword || adminPassword.length < 10) {
  console.error('Set SEED_ADMIN_PASSWORD (at least 10 characters) in server/.env first.');
  process.exit(1);
}

const roomTypes = [
  {
    name: 'Standard Double',
    description: 'A quiet room with a double bed, work desk and rain shower.',
    priceCents: 9_500,
    capacity: 2,
    amenities: ['Wi-Fi', 'Air conditioning', 'Rain shower', 'Work desk'],
    rooms: ['101', '102', '103', '104', '201', '202'],
  },
  {
    name: 'Deluxe King',
    description: 'A larger room with a king bed, seating area and city view.',
    priceCents: 14_500,
    capacity: 3,
    amenities: ['Wi-Fi', 'Air conditioning', 'City view', 'Minibar', 'Bathtub'],
    rooms: ['203', '204', '301', '302'],
  },
  {
    name: 'Family Suite',
    description: 'Two connected rooms with a king bed and two singles.',
    priceCents: 22_000,
    capacity: 5,
    amenities: ['Wi-Fi', 'Air conditioning', 'Kitchenette', 'Two bathrooms'],
    rooms: ['401', '402'],
  },
];

async function main() {
  const existingAdmin = await prisma.staff.findUnique({ where: { email: adminEmail } });
  if (existingAdmin) {
    console.log(`Admin ${adminEmail} already exists, left unchanged.`);
  } else {
    await prisma.staff.create({
      data: { email: adminEmail, name: 'Administrator', role: 'ADMIN', passwordHash: await hashPassword(adminPassword!) },
    });
    console.log(`Created admin ${adminEmail}.`);
  }

  for (const { rooms, ...type } of roomTypes) {
    const rt = await prisma.roomType.upsert({ where: { name: type.name }, update: {}, create: type });
    for (const number of rooms) {
      await prisma.room.upsert({
        where: { number },
        update: {},
        create: { number, floor: Number(number[0]), roomTypeId: rt.id },
      });
    }
  }
  console.log('Room types and rooms are in place.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

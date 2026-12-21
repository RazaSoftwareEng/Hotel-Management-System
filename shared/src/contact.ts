import { z } from 'zod';
import { trimmed } from './common';

export const contactTopics = ['Demo request', 'Pricing', 'Support', 'Partnership', 'Other'] as const;

export const contactInput = z.object({
  name: trimmed(2, 120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200),
  hotel: z.string().trim().max(160).default(''),
  phone: z.string().trim().max(40).default(''),
  topic: z.enum(contactTopics),
  message: trimmed(10, 4000),
});
export type ContactInput = z.input<typeof contactInput>;

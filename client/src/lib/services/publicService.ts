import type { ContactInput } from '@hotel/shared';
import { delay } from '../config';

export const publicService = {
  /**
   * Contact / demo-request form. Dummy for now: it only simulates a send.
   * Later this inserts into a Supabase table (or calls an edge function that emails the team).
   */
  async sendContactMessage(input: ContactInput): Promise<{ ticket: string }> {
    await delay(700);
    void input;
    return { ticket: `HMS-${Math.random().toString(36).slice(2, 8).toUpperCase()}` };
  },
};

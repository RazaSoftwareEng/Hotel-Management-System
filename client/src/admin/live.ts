/**
 * Live room-order alerts for staff.
 * Demo mode: reacts to changes saved by the guest portal in this browser (any tab),
 * plus a 15-second poll. With Supabase this becomes a Realtime subscription.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { RoomOrder } from '@hotel/shared';
import { DB_EVENT, DB_KEY } from '../lib/mock/db';
import { orders } from '../lib/services/hms';
import { useToast } from './kit';

/** Refresh every admin query when the shared data changes (e.g. a guest ordered from their phone). */
export function useLiveData() {
  const qc = useQueryClient();
  useEffect(() => {
    const refresh = () => void qc.invalidateQueries({ queryKey: ['admin'] });
    const onStorage = (e: StorageEvent) => e.key === DB_KEY && refresh();
    window.addEventListener('storage', onStorage);
    window.addEventListener(DB_EVENT, refresh);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(DB_EVENT, refresh);
    };
  }, [qc]);
}

function readSeen(key: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

/** A short two-note chime so the front desk hears new orders. Silently skipped if the browser blocks audio. */
let audio: AudioContext | null = null;
function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    // One shared context: browsers cap how many can exist at once.
    audio ??= new Ctx();
    const ctx = audio;
    if (ctx.state === 'suspended') void ctx.resume();
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + i * 0.18 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.18);
      osc.stop(ctx.currentTime + i * 0.18 + 0.32);
    });
  } catch {
    /* no audio */
  }
}

export function useOrderAlerts(userId: string | undefined, enabled: boolean) {
  const toast = useToast();
  const seenKey = `hms.seen-orders.${userId ?? 'anon'}`;
  const [seen, setSeen] = useState<Set<string>>(() => readSeen(seenKey));
  const known = useRef<Set<string> | null>(null);

  const { data } = useQuery({
    queryKey: ['admin', 'orders', 'active'],
    queryFn: () => orders.list('active'),
    refetchInterval: 15_000,
    enabled,
  });

  // Pop-up + chime for orders that appear while the panel is open.
  useEffect(() => {
    if (!data) return;
    const ids = new Set(data.map((o) => o.id));
    if (known.current) {
      const fresh = data.filter((o) => o.status === 'placed' && !known.current!.has(o.id));
      fresh.forEach((o) => toast('success', `New room order ${o.number} · Room ${o.room.number} · ${o.items.length} item${o.items.length > 1 ? 's' : ''}`));
      if (fresh.length) chime();
    }
    known.current = ids;
  }, [data, toast]);

  const unread: RoomOrder[] = (data ?? []).filter((o) => o.status === 'placed' && !seen.has(o.id));

  const markAllSeen = useCallback(() => {
    setSeen((prev) => {
      const next = new Set(prev);
      (data ?? []).forEach((o) => next.add(o.id));
      try {
        localStorage.setItem(seenKey, JSON.stringify([...next].slice(-500)));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, [data, seenKey]);

  return { unread, newCount: (data ?? []).filter((o) => o.status === 'placed').length, markAllSeen };
}

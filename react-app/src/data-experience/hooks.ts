import { useEffect, useRef, useState, type RefObject } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadExperience } from './repository';
import { realtimeId } from '../core/realtime-id';
import type { ExperienceData } from './types';
import type { Season } from '../../../src/app/interfaces/season';
import { latestSeason } from '../core/seasons';

export function useSeasonFilter(seasons: Season[]) {
  const [selected, setSelected] = useState<string | null>(null);
  const season =
    selected !== null && (selected === 'all' || seasons.some((s) => String(s.id) === selected))
      ? selected
      : String(latestSeason(seasons)?.id ?? 'all');
  return [season, setSelected] as const;
}

export function useExperience(client: SupabaseClient) {
  const [data, setData] = useState<ExperienceData | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [version, retry] = useState(0);
  useEffect(() => {
    let active = true,
      controller: AbortController | undefined,
      timer: ReturnType<typeof setTimeout> | undefined,
      generation = 0;
    async function read() {
      controller?.abort();
      controller = new AbortController();
      const current = ++generation;
      setLoading(true);
      try {
        const next = await loadExperience(client, controller.signal);
        if (active && current === generation) {
          setData(next);
          setError('');
        }
      } catch (e) {
        if (active && current === generation && !controller.signal.aborted)
          setError((e as Error).message || 'Statistiken kunde inte hämtas.');
      } finally {
        if (active && current === generation) setLoading(false);
      }
    }
    void read();
    const channel = client.channel(`data-experience-${realtimeId()}`);
    for (const table of [
      'rounds',
      'round_players',
      'live_draws',
      'live_events',
      'live_picks',
      'live_results',
    ])
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => void read(), 800);
      });
    channel.subscribe();
    return () => {
      active = false;
      controller?.abort();
      clearTimeout(timer);
      void client.removeChannel(channel);
    };
  }, [client, version]);
  return { data, error, loading, retry: () => retry((v) => v + 1) };
}
export function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  return reduced;
}
export function useCompact() {
  const [compact, setCompact] = useState(
    () => window.matchMedia('(max-width: 767px), (max-height: 849px)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px), (max-height: 849px)');
    const change = () => setCompact(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  return compact;
}
export function useCount(values: number[], reduced: boolean) {
  const [shown, setShown] = useState(() => (reduced ? values : values.map(() => 0)));
  const key = values.join(',');
  useEffect(() => {
    if (reduced) {
      setShown(values);
      return;
    }
    const start = performance.now();
    let raf = 0;
    function tick(now: number) {
      const t = Math.min(1, (now - start) / 650),
        eased = 1 - Math.pow(1 - t, 3);
      setShown(values.map((v) => Math.round(v * eased)));
      if (t < 1) raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key, reduced]); // Primitive key prevents restarting an animation on ordinary renders.
  return shown;
}
export function useScrollFrames(
  ref: RefObject<HTMLElement | null>,
  count: number,
  follow: boolean,
  onIndex: (index: number) => void,
) {
  const latest = useRef({ count, follow, onIndex });
  latest.current = { count, follow, onIndex };
  useEffect(() => {
    let raf = 0,
      last = -1;
    const update = () => {
      raf = 0;
      const node = ref.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const distance = Math.max(1, node.offsetHeight - window.innerHeight + 72);
      const progress = Math.max(0, Math.min(1, (72 - rect.top) / distance));
      const index = Math.round(progress * Math.max(0, latest.current.count - 1));
      if (latest.current.follow && index !== last) {
        last = index;
        latest.current.onIndex(index);
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [ref, count, follow]);
}
export function useChapterNavigation() {
  const [active, setActive] = useState('ligan');
  useEffect(() => {
    const ids = ['ligan', 'historik', 'tipp-dna', 'rivaliteter'];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-10% 0px -65% 0px', threshold: 0 },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);
  return active;
}

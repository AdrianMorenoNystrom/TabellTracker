import { Subject } from 'rxjs';
import type { LivePlayer } from '../../../src/app/interfaces/live';
import type { Round } from '../../../src/app/interfaces/round';

export class Lifetime {
  private callbacks: (() => void)[] = [];
  onDestroy(callback: () => void) {
    this.callbacks.push(callback);
  }
  dispose() {
    for (const callback of this.callbacks.splice(0).reverse()) callback();
  }
}

/** A small external store for the migrated, framework-independent presentation models. */
export class Model {
  readonly destroyed = new Subject<void>();
  readonly lifetime = new Lifetime();
  private listeners = new Set<() => void>();
  private version = 0;
  private stopped = false;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  snapshot = () => this.version;
  changed = () => {
    if (!this.stopped) {
      this.version++;
      for (const listener of this.listeners) listener();
    }
  };
  dispose() {
    this.stopped = true;
    this.destroyed.next();
    this.destroyed.complete();
    this.lifetime.dispose();
    this.listeners.clear();
  }
}

/** Observe property assignments and the in-place Map updates used by the original write queue. */
export function observe<T extends Model>(model: T): T {
  const maps = new WeakMap<object, object>();
  return new Proxy(model, {
    set(target, key, value) {
      const previous = Reflect.get(target, key);
      const result = Reflect.set(target, key, value);
      if (previous !== value) target.changed();
      return result;
    },
    get(target, key, receiver) {
      const value = Reflect.get(target, key, receiver);
      if (!(value instanceof Map)) return value;
      if (!maps.has(value))
        maps.set(
          value,
          new Proxy(value, {
            get(map, method) {
              if (['set', 'delete', 'clear'].includes(String(method)))
                return (...args: unknown[]) => {
                  const operation = Reflect.get(map, method) as (...args: unknown[]) => unknown;
                  const result = Reflect.apply(operation, map, args);
                  target.changed();
                  return result;
                };
              const entry = Reflect.get(map, method);
              return typeof entry === 'function' ? entry.bind(map) : entry;
            },
          }),
        );
      return maps.get(value);
    },
  });
}

export interface ElementRef<T> {
  nativeElement: T;
}
export interface RouterPort {
  navigateByUrl(url: string, options?: { replaceUrl?: boolean }): Promise<void>;
}
export interface RecapPort {
  reopen(roundId: number): Promise<void>;
}
export interface CouponOverviewData {
  round: number;
  capturedAt: string;
  closesAt: string;
  players: { name: string; color: string }[];
  rows: {
    number: number;
    home: string;
    away: string;
    pick: string;
    owner: string;
    color: string;
  }[];
}
export type DialogKind =
  | 'overview'
  | 'colors'
  | 'add-player'
  | 'profile'
  | 'add-round'
  | 'round-details'
  | 'round-images'
  | 'add-article';
export interface DialogResult {
  updated?: boolean;
  round?: Round;
  created?: boolean;
  id?: number;
}
export class DialogRef<T = DialogResult> {
  readonly closed = new Subject<T | undefined>();
  constructor(private finish: (value?: T) => void) {}
  close(value?: T) {
    this.finish(value);
  }
  afterClosed() {
    return this.closed.asObservable();
  }
}
export interface DialogEntry {
  key: number;
  kind: DialogKind;
  data: unknown;
  ref: DialogRef;
}
export class DialogService extends Model {
  entries: DialogEntry[] = [];
  open<T = DialogResult>(
    kind: DialogKind,
    options: { data?: unknown; [key: string]: unknown } = {},
  ): DialogRef<T> {
    const key = Date.now() + Math.random();
    const ref = new DialogRef<T>((value) => {
      this.entries = this.entries.filter((entry) => entry.key !== key);
      this.changed();
      ref.closed.next(value);
      ref.closed.complete();
    });
    this.entries = [
      ...this.entries,
      { key, kind, data: options.data, ref: ref as unknown as DialogRef },
    ];
    this.changed();
    return ref;
  }
  closeAll() {
    for (const entry of [...this.entries].reverse()) entry.ref.close();
  }
}

export class TableData<T extends object> {
  constructor(public data: T[]) {}
  filter = '';
  sort: unknown;
  sortingDataAccessor: (item: T, key: string) => unknown = (item, key) => item[key as keyof T];
  orderBy: string | null = null;
  sortDescending = false;
  visible() {
    const filter = this.filter.toLowerCase();
    const rows = this.data.filter(
      (item) => !filter || JSON.stringify(item).toLowerCase().includes(filter),
    );
    if (!this.orderBy) return rows;
    return rows.sort((a, b) => {
      const x = this.sortingDataAccessor(a, this.orderBy!),
        y = this.sortingDataAccessor(b, this.orderBy!);
      const order =
        typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), 'en-US');
      return this.sortDescending ? -order : order;
    });
  }
}
export type Players = LivePlayer[];

import { BetButton } from '@svenskaspel/ui/react/bet-button';
import { BetPrediction } from '@svenskaspel/ui/react/bet-prediction';
import { Button } from '@svenskaspel/ui/react/button';
import { NativeSelect, type NativeSelectProps } from '@svenskaspel/ui/react/select';
import {
  ToggleGroup as NovaToggleGroup,
  ToggleGroupItem,
} from '@svenskaspel/ui/react/toggle-group';
import Dustbin from '@svenskaspel/ui/react/icons/Dustbin';
import Download from '@svenskaspel/ui/react/icons/Download';
import Win from '@svenskaspel/ui/react/icons/Win';
import Login from '@svenskaspel/ui/react/icons/Login';
import Plus from '@svenskaspel/ui/react/icons/Plus';
import {
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import type { LiveDraw, LivePlayer } from '../../../src/app/interfaces/live';
import {
  avatarColor,
  resetAvatarColors,
  setAvatarColor,
} from '../../../src/app/utils/avatar-color';
import type { RoundRecap } from '../../../src/app/utils/round-recap';
import type { CouponOverviewData, ElementRef } from '../core/model';

export function Action({
  variant = 'outline',
  size = 'md',
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> & {
  variant?: 'primary' | 'secondary' | 'neutral' | 'outline' | 'quiet' | 'link' | 'destructive';
  color?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  return (
    <Button
      {...props}
      type={props.type ?? 'button'}
      size={size}
      variant={variant === 'quiet' ? 'ghost' : variant}
      className={`min-h-11 ${props.className ?? ''}`}
    />
  );
}
export function Sign({
  sign,
  selected,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  sign: '1' | 'X' | '2';
  selected: boolean;
  onClick?: () => void;
}) {
  const { onClick, ...rest } = props;
  return (
    <BetButton
      {...rest}
      value={sign}
      state={selected ? 'checked' : 'unchecked'}
      allowUSign={false}
      className={`sign-button min-h-11 w-full min-w-11 ${props.className ?? ''}`}
      onStateChange={() => {
        if (!props.disabled) onClick?.();
      }}
    />
  );
}
export function Prediction({
  sign,
  selected,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { sign: '1' | 'X' | '2'; selected: boolean }) {
  return (
    <BetPrediction
      {...props}
      value={sign}
      state={selected ? 'selected' : 'unselected'}
      className={`prediction ${props.className ?? ''}`}
    >
      {children}
    </BetPrediction>
  );
}
export const classes = (value: string | Record<string, unknown> | null) =>
  typeof value === 'string'
    ? value
    : Object.entries(value ?? {})
        .filter(([, on]) => on)
        .map(([name]) => name)
        .join(' ');
export const attributeValue = (value: unknown) => (value == null ? undefined : String(value));
export function parseStyle(value: string | CSSProperties): CSSProperties {
  if (typeof value !== 'string') return value;
  return Object.fromEntries(
    value
      .split(';')
      .filter(Boolean)
      .map((part) => {
        const i = part.indexOf(':');
        return [
          part
            .slice(0, i)
            .trim()
            .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()),
          part.slice(i + 1).trim(),
        ];
      }),
  );
}
export function pipe(name: string, value: unknown, format?: string): string {
  if (value == null) return '';
  if (name === 'number') {
    const [, min, max] = /\d+\.(\d+)-(\d+)/.exec(format ?? '1.0-3') ?? [];
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: Number(min ?? 0),
      maximumFractionDigits: Number(max ?? 3),
    }).format(Number(value));
  }
  if (name === 'date')
    return new Intl.DateTimeFormat(
      'en-US',
      format === 'short' ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'medium' },
    ).format(new Date(String(value)));
  throw new Error('Unsupported presentation formatter: ' + name);
}
export function inputValue(event: SyntheticEvent): unknown {
  const input = event.target as HTMLInputElement | HTMLSelectElement;
  if (input instanceof HTMLInputElement && input.type === 'checkbox') return input.checked;
  if (input instanceof HTMLSelectElement && input.selectedOptions[0]?.dataset.json)
    return JSON.parse(input.value);
  return input.value;
}
export function asDOMEvent(event: SyntheticEvent) {
  return event as unknown as Event & KeyboardEvent & TouchEvent & { target: HTMLInputElement };
}
export function bindRef(model: object, key: string, element: HTMLElement | null) {
  const refs = model as Record<string, ElementRef<HTMLElement> | undefined>;
  if (element && refs[key]?.nativeElement !== element) refs[key] = { nativeElement: element };
}
export function sortTable(
  model: { players: { orderBy: string | null; sortDescending: boolean }; changed: () => void },
  key: string,
) {
  const table = model.players;
  if (table.orderBy !== key) {
    table.orderBy = key;
    table.sortDescending = false;
  } else if (!table.sortDescending) table.sortDescending = true;
  else {
    table.orderBy = null;
    table.sortDescending = false;
  }
  model.changed();
}
export function Icon({ children, ...props }: HTMLAttributes<HTMLSpanElement>) {
  const icons = {
    delete: Dustbin,
    download: Download,
    emoji_events: Win,
    login: Login,
    logout: Login,
    add: Plus,
  };
  const Component = icons[String(children) as keyof typeof icons];
  return (
    <span {...props} aria-hidden="true" className={'icon ' + (props.className ?? '')}>
      {Component ? (
        <Component className="size-4" />
      ) : children === 'image' ? (
        <Download className="size-4" />
      ) : (
        children
      )}
    </span>
  );
}

export function Spinner({ className }: { className?: string; diameter?: string }) {
  return <span className={`spinner ${className ?? ''}`} role="status" aria-label="Laddar…" />;
}
type ToggleValue = string | string[];
export function ToggleGroup({
  value,
  onChange,
  multiple,
  children,
  ...props
}: {
  value?: ToggleValue;
  onChange?: (value: ToggleValue) => void;
  multiple?: boolean;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'>) {
  const common = {
    ...props,
    className: 'toggle-group ' + (props.className ?? ''),
    emphasis: 'medium' as const,
    context: 'surface' as const,
    size: 'md' as const,
  };
  return multiple ? (
    <NovaToggleGroup
      {...common}
      type="multiple"
      value={Array.isArray(value) ? value : []}
      onValueChange={(next) => onChange?.(next)}
    >
      {children}
    </NovaToggleGroup>
  ) : (
    <NovaToggleGroup
      {...common}
      type="single"
      value={typeof value === 'string' ? value : ''}
      onValueChange={(next) => {
        if (next) onChange?.(next);
      }}
    >
      {children}
    </NovaToggleGroup>
  );
}
export function Toggle(
  props: { value: string; children: ReactNode } & HTMLAttributes<HTMLButtonElement>,
) {
  return <ToggleGroupItem {...props} />;
}
export function SelectControl(
  props: Omit<NativeSelectProps, 'aria-invalid'> & { 'aria-invalid'?: boolean },
) {
  return (
    <NativeSelect
      {...props}
      aria-invalid={props['aria-invalid'] ?? false}
      context={props.context ?? 'surface'}
      className={'min-h-11 w-full max-w-full ' + (props.className ?? '')}
    />
  );
}
export { NativeSelectOption as SelectOption } from '@svenskaspel/ui/react/select';
export function useOverview(value: unknown) {
  const data = value as CouponOverviewData;
  return {
    data,
    signs: ['1', 'X', '2'] as const,
    picked: data.rows.filter((row) => row.pick).length,
  };
}
export function useColors(value: unknown) {
  const players = value as LivePlayer[];
  const [error, setError] = useState('');
  const [, render] = useState(0);
  return {
    players,
    error,
    color: avatarColor,
    changed: () => render((n) => n + 1),
    choose: (name: string, event: Event) => {
      const input = event.target as HTMLInputElement;
      setError(setAvatarColor(name, input.value) ? '' : 'Färgen kunde inte sparas i webbläsaren.');
      input.value = avatarColor(name);
      render((n) => n + 1);
    },
    reset: () => {
      setError(
        resetAvatarColors(players.map((p) => p.name))
          ? ''
          : 'Färgerna kunde inte återställas i webbläsaren.',
      );
      render((n) => n + 1);
    },
  };
}
export interface SettledProps {
  draw: LiveDraw;
  next: LiveDraw | null;
  loading: boolean;
  onOpenRecap: () => void;
}
export interface StoryProps {
  recap: RoundRecap;
  saving: boolean;
  error: string;
  onDismiss: () => void;
}

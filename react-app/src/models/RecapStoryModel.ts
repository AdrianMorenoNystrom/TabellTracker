import { Model, type ElementRef } from '../core/model';

import { avatarColor } from '../../../src/app/utils/avatar-color';
import { RoundRecap } from '../../../src/app/utils/round-recap';
export class RecapStoryModel extends Model {
  constructor(recap: RoundRecap, dismiss: () => void) {
    super();
    this.recap = recap;
    this.dismiss = { emit: dismiss };
  }
  recap!: RoundRecap;
  saving = false;
  error = '';
  dismiss: { emit: () => void };
  dialog!: ElementRef<HTMLDialogElement>;
  content!: ElementRef<HTMLElement>;
  slide = 0;
  readonly slides = ['Omgången', 'Tabellförändringen', 'Säsongen i siffror'];
  readonly color = avatarColor;
  public previousFocus: HTMLElement | null = null;
  public previousOverflow = '';
  public touch: { x: number; y: number } | null = null;

  afterMount() {
    this.previousFocus = document.activeElement as HTMLElement;
    this.previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    this.dialog.nativeElement.showModal();
    this.dialog.nativeElement.querySelector<HTMLButtonElement>('.close')?.focus();
  }
  beforeUnmount() {
    this.dialog.nativeElement.close();
    document.body.style.overflow = this.previousOverflow;
    if (this.previousFocus?.isConnected && this.previousFocus !== document.body)
      this.previousFocus.focus();
    else document.querySelector<HTMLButtonElement>('.navbar button')?.focus();
  }
  next() {
    this.go(this.slide + 1);
  }
  previous() {
    this.go(this.slide - 1);
  }
  public go(index: number) {
    if (index < 0 || index >= this.slides.length || this.saving) return;
    this.slide = index;
    this.content.nativeElement.scrollTop = 0;
    if (
      index === 0 &&
      document.activeElement === this.dialog.nativeElement.querySelector('.previous')
    ) {
      this.dialog.nativeElement.querySelector<HTMLButtonElement>('.primary')?.focus();
    }
  }
  close() {
    if (!this.saving) this.dismiss.emit();
  }
  cancel(event: Event) {
    event.preventDefault();
    this.close();
  }
  key(event: KeyboardEvent) {
    if (event.key === 'Tab') {
      const buttons = Array.from(
        this.dialog.nativeElement.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
      );
      const first = buttons[0],
        last = buttons.at(-1);
      if (!first) {
        event.preventDefault();
        this.dialog.nativeElement.focus();
      } else if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === this.dialog.nativeElement)
      ) {
        event.preventDefault();
        last?.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || document.activeElement === this.dialog.nativeElement)
      ) {
        event.preventDefault();
        first.focus();
      }
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      event.key === 'ArrowRight' ? this.next() : this.previous();
    }
  }
  touchStart(event: TouchEvent) {
    this.touch =
      event.touches.length === 1
        ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
        : null;
  }
  touchEnd(event: TouchEvent) {
    const start = this.touch;
    this.touch = null;
    if (!start || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5)
      dx < 0 ? this.next() : this.previous();
  }
  touchCancel() {
    this.touch = null;
  }
  number(value: number) {
    return value.toLocaleString('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }
  movement(change: number | null) {
    return change == null ? 'Ny' : change > 0 ? `↑${change}` : change < 0 ? `↓${-change}` : '—';
  }
  movementLabel(change: number | null) {
    return change == null
      ? 'Ny i tabellen'
      : change > 0
        ? `Upp ${change} placeringar`
        : change < 0
          ? `Ner ${-change} placeringar`
          : 'Oförändrad placering';
  }
}

import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { BetSign } from '../ui.types';

@Component({
  selector: 'button[stBetButton]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ng-content />',
  styleUrl: './bet-button.component.scss',
  host: {
    type: 'button',
    '[class.selected]': 'selected',
    '[class.read-only]': 'readOnly',
    '[disabled]': 'disabled || readOnly',
    '[attr.aria-pressed]': 'selected',
    '(click)': 'activate()',
  },
})
export class BetButtonComponent {
  @Input({ required: true }) sign!: BetSign;
  @Input() selected = false;
  @Input() disabled = false;
  @Input() readOnly = false;
  @Output() choose = new EventEmitter<BetSign>();

  activate() {
    if (!this.disabled && !this.readOnly) this.choose.emit(this.sign);
  }
}

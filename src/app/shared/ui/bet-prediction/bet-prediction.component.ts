import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { BetSign, PredictionState } from '../ui.types';

@Component({
  selector: 'span[stBetPrediction]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-content />
    @if (state === 'correct' || state === 'incorrect') {
      <span class="outcome" aria-hidden="true">{{ state === 'correct' ? '✓' : '×' }}</span>
    }`,
  styleUrl: './bet-prediction.component.scss',
  host: {
    class: 'prediction',
    role: 'img',
    '[attr.data-state]': 'state',
    '[attr.data-size]': 'size',
    '[attr.aria-label]': 'description',
  },
})
export class BetPredictionComponent {
  @Input({ required: true }) sign!: BetSign;
  @Input() state: PredictionState = 'unselected';
  @Input() label = '';
  @Input() size: 'regular' | 'compact' = 'regular';

  get description() {
    const states: Record<PredictionState, string> = {
      unselected: 'inte valt', selected: 'valt', correct: 'valt, rätt', incorrect: 'valt, fel',
    };
    return `${this.label || 'Tecken ' + this.sign}, ${states[this.state]}, skrivskyddat`;
  }
}

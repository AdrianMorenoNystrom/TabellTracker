import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/** Native button host preserves click, disabled, form and keyboard semantics. */
@Component({
  selector: 'button[stButton]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ng-content />',
  styleUrl: './app-button.component.scss',
  host: { '[attr.data-variant]': 'variant', '[attr.type]': 'type' },
})
export class AppButtonComponent {
  @Input() variant: 'primary' | 'outline' | 'quiet' = 'outline';
  @Input() type: 'button' | 'submit' | 'reset' = 'button';
}

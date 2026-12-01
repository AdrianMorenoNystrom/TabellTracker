import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { BetButtonComponent } from './bet-button/bet-button.component';
import { BetPredictionComponent } from './bet-prediction/bet-prediction.component';
import { BetSign } from './ui.types';

@Component({
  standalone: true,
  imports: [BetButtonComponent],
  template: `<button stBetButton [sign]="sign" [selected]="selected" [disabled]="disabled" [readOnly]="readOnly"
    aria-label="Match 7, tecken X" (click)="clicks = clicks + 1">{{ sign }}</button>`,
})
class ButtonHost {
  sign: BetSign = 'X';
  selected = true;
  disabled = false;
  readOnly = false;
  clicks = 0;
}

@Component({
  standalone: true,
  imports: [BetPredictionComponent],
  template: `<span stBetPrediction sign="2" [state]="state" [size]="size" label="Match 12, tecken 2">{{ text }}</span>`,
})
class PredictionHost {
  state: 'incorrect' | 'unselected' = 'incorrect';
  size: 'regular' | 'compact' = 'regular';
  text = '2';
}

describe('Presentational coupon controls', () => {
  it('emits an intent without mutating a controlled selection', () => {
    const fixture = TestBed.createComponent(ButtonHost);
    fixture.detectChanges();
    const component = fixture.debugElement.query(By.directive(BetButtonComponent)).componentInstance as BetButtonComponent;
    const chosen = spyOn(component.choose, 'emit');
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    button.click();
    expect(chosen).toHaveBeenCalledOnceWith('X');
    expect(button.type).toBe('button');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Match 7, tecken X');
    expect(component.selected).toBeTrue();
    expect(fixture.componentInstance.clicks).toBe(1);
    expect(button.textContent?.trim()).toBe('X');
  });

  for (const input of ['disabled', 'readOnly']) {
    it(`prevents native and programmatic activation when ${input}`, () => {
      const fixture = TestBed.createComponent(ButtonHost);
      if (input === 'disabled') fixture.componentInstance.disabled = true;
      else fixture.componentInstance.readOnly = true;
      fixture.detectChanges();
      const component = fixture.debugElement.query(By.directive(BetButtonComponent)).componentInstance as BetButtonComponent;
      const chosen = spyOn(component.choose, 'emit');
      const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
      expect(button.disabled).toBeTrue();
      button.click();
      component.activate();
      expect(chosen).not.toHaveBeenCalled();
      expect(fixture.componentInstance.clicks).toBe(0);
    });
  }

  it('communicates a graded prediction through text and a symbol, without a focus stop', () => {
    const fixture = TestBed.createComponent(PredictionHost);
    fixture.detectChanges();
    const prediction: HTMLElement = fixture.nativeElement.querySelector('.prediction');
    expect(prediction.getAttribute('aria-label')).toBe('Match 12, tecken 2, valt, fel, skrivskyddat');
    expect(prediction.textContent).toContain('×');
    expect(fixture.nativeElement.querySelector('button,[tabindex]')).toBeNull();
  });

  it('preserves the overview dash and compact non-interactive presentation', () => {
    const fixture = TestBed.createComponent(PredictionHost);
    fixture.componentInstance.state = 'unselected';
    fixture.componentInstance.size = 'compact';
    fixture.componentInstance.text = '–';
    fixture.detectChanges();
    const prediction: HTMLSpanElement = fixture.nativeElement.querySelector('span[stBetPrediction]');
    expect(prediction.textContent?.trim()).toBe('–');
    expect(prediction.getAttribute('data-size')).toBe('compact');
    expect(prediction.getAttribute('aria-label')).toContain('inte valt');
    expect(fixture.nativeElement.querySelector('button,[tabindex]')).toBeNull();
  });
});

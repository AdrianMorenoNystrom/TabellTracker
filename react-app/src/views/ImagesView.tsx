import { Action, asDOMEvent, bindRef, Icon } from '../components/ui';
import { useServices } from '../core/context';
import { useModel } from '../core/hooks';
import type { RoundRecapDialogData } from '../models/ResultImagesModel';
import { ResultImagesModel } from '../models/ResultImagesModel';

export function ImagesView({ data, close }: { data?: unknown; close?: () => void } = {}) {
  const s = useServices();
  const c = useModel(() => new ResultImagesModel(data as RoundRecapDialogData));
  return (
    <div className="view-ImagesView">
      <h2>{'Omgångsbild'}</h2>
      <div className="mat-dialog-content recap-content">
        <p className="description">
          {
            ' Bilden skapas lokalt från de sparade resultaten. Kontrollera den och ladda sedan ner den som PNG. '
          }
        </p>
        <section className="image-section">
          <div className="image-heading">
            <strong>{'1. Omgången'}</strong>
            <span>{'Vinnare och resultat'}</span>
          </div>
          <div className="canvas-shell">
            <canvas
              role="img"
              aria-label={'Resultatbild för omgång ' + c.data.round.roundNumber}
              ref={(element) => bindRef(c, 'canvasRef', element)}
            ></canvas>
          </div>
          <Action
            color="primary"
            type="button"
            onClick={() => {
              c.downloadRound();
              c.changed?.();
            }}
          >
            <Icon className="mat-icon">{'download'}</Icon>
            {' Ladda ner omgången '}
          </Action>
        </section>
        <section className="image-section">
          <div className="image-heading">
            <strong>{'2. Säsongsläget'}</strong>
            <span>{'Tabell, form och utveckling efter omgången'}</span>
          </div>
          <div className="canvas-shell">
            <canvas
              role="img"
              aria-label={'Säsongsstatistik efter omgång ' + c.data.round.roundNumber}
              ref={(element) => bindRef(c, 'seasonCanvasRef', element)}
            ></canvas>
          </div>
          <Action
            color="primary"
            type="button"
            onClick={() => {
              c.downloadSeason();
              c.changed?.();
            }}
          >
            <Icon className="mat-icon">{'download'}</Icon>
            {' Ladda ner säsongsläget '}
          </Action>
        </section>
      </div>
      <footer className="mat-dialog-actions">
        <Action onClick={() => close?.()}>{'Stäng'}</Action>
      </footer>
    </div>
  );
}

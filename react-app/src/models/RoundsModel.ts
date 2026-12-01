import { takeUntil } from 'rxjs';
import { DialogService, Model } from '../core/model';

import { Round } from '../../../src/app/interfaces/round';
import { getRoundWinners } from '../../../src/app/utils/standings';
import { ApiService } from '../services/api.service';
import { AuthService } from '../services/auth.service';
export class RoundsModel extends Model {
  rounds: Round[] = [];
  sortMode: 'recent' | 'oldest' | 'score_desc' | 'score_asc' = 'recent';
  currentSeasonName = '';
  constructor(
    public api: ApiService,
    public auth: AuthService,
    public dialog: DialogService,
  ) {
    super();
  }
  initialize() {}

  showAll = false;
  visibleRounds: Round[] = [];

  start() {
    this.api
      .getSeasons()
      .pipe(takeUntil(this.destroyed))
      .subscribe((seasons) => {
        this.currentSeasonName = seasons.find((season) => season.isCurrent)?.name ?? '';
      });

    this.api
      .watchRounds()
      .pipe(takeUntil(this.destroyed))
      .subscribe((data) => {
        this.rounds = data ?? [];
        this.applySort();
        this.updateVisibleRounds();
      });
  }

  toggleShowAll() {
    this.showAll = !this.showAll;
    this.updateVisibleRounds();
  }

  winnerNames(round: Round): string[] {
    return getRoundWinners(round);
  }

  public updateVisibleRounds() {
    if (this.showAll) {
      this.visibleRounds = [...this.rounds];
    } else {
      this.visibleRounds = this.rounds.slice(0, 3);
    }
  }

  onSortChange(mode: string): void {
    if (mode === 'recent') {
      this.setSortRecent();
    } else if (mode === 'oldest') {
      this.setSortOldest();
    } else if (mode === 'score_desc') {
      this.setSortScoreDesc();
    } else if (mode === 'score_asc') {
      this.setSortScoreAsc();
    }
  }

  loadRounds() {
    this.api
      .getRounds()
      .pipe(takeUntil(this.destroyed))
      .subscribe((data) => {
        this.rounds = data ?? [];
        this.applySort();
      });
  }

  openAddRoundDialog() {
    const ref = this.dialog.open('add-round', {
      width: '600px',
      data: {},
    });

    ref
      .afterClosed()
      .pipe(takeUntil(this.destroyed))
      .subscribe((result: { round?: Round } | undefined) => {
        if (result?.round) {
          const createdRound = {
            ...result.round,
            seasonName: this.currentSeasonName,
          };
          this.rounds = [
            createdRound,
            ...this.rounds.filter((round) => round.id !== createdRound.id),
          ];
          this.applySort();
          this.openRoundRecap(createdRound);
        }
      });
  }

  openRoundRecap(round: Round): void {
    this.dialog.open('round-images', {
      width: '680px',
      maxWidth: '96vw',
      data: {
        round,
        seasonName: round.seasonName || this.currentSeasonName,
        seasonRounds: this.rounds,
      },
    });
  }

  openDetails(round: Round) {
    this.dialog.open('round-details', {
      width: '480px',
      data: round,
    });
  }

  deleteRound(roundId: number) {
    if (!roundId) return;
    this.api
      .deleteRoundById(roundId)
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: () => {
          this.rounds = this.rounds.filter((r) => r.id !== roundId);
          this.applySort();
        },
        error: (err) => {
          console.error('Failed to delete round', err);
        },
      });
  }

  setSortRecent() {
    this.sortMode = 'recent';
    this.applySort();
  }

  setSortOldest() {
    this.sortMode = 'oldest';
    this.applySort();
  }

  setSortScoreDesc() {
    this.sortMode = 'score_desc';
    this.applySort();
  }

  setSortScoreAsc() {
    this.sortMode = 'score_asc';
    this.applySort();
  }

  public applySort() {
    if (this.sortMode === 'recent') {
      this.rounds = [...this.rounds].sort((a, b) => b.roundNumber - a.roundNumber);
    } else if (this.sortMode === 'oldest') {
      this.rounds = [...this.rounds].sort((a, b) => a.roundNumber - b.roundNumber);
    } else if (this.sortMode === 'score_desc') {
      this.rounds = [...this.rounds].sort((a, b) => b.totalScore - a.totalScore || b.id - a.id);
    } else {
      this.rounds = [...this.rounds].sort((a, b) => a.totalScore - b.totalScore || b.id - a.id);
    }

    this.updateVisibleRounds();
  }
}

import { takeUntil } from 'rxjs';
import { DialogService, Model, TableData } from '../core/model';

import { combineLatest, of, switchMap } from 'rxjs';
import { Player } from '../../../src/app/interfaces/player';
import { Round } from '../../../src/app/interfaces/round';
import {
  calculatePlayerPerformance,
  PlayerPerformanceComparison,
} from '../../../src/app/utils/player-performance';
import {
  calculatePlacementSummaries,
  PlayerPlacementSummary,
} from '../../../src/app/utils/standings';
import { ApiService } from '../services/api.service';
import { AuthService } from '../services/auth.service';
export class StandingsModel extends Model {
  constructor(
    public api: ApiService,
    public dialog: DialogService,
    public auth: AuthService,
  ) {
    super();
  }
  initialize() {}
  players = new TableData<Player>([]);
  displayedColumns = ['name', 'score', 'placement', 'seasonForm'];
  sort: unknown;
  topScore: number | null = null;
  topMatches: number | null = null;
  currentSeasonName = '';
  previousSeasonName = '';
  public seasonPerformanceByPlayer = new Map<string, PlayerPerformanceComparison>();
  public placementByPlayer = new Map<string, PlayerPlacementSummary>();

  start() {
    this.api
      .getSeasons()
      .pipe(
        switchMap((seasons) => {
          const current = seasons.find((season) => season.isCurrent);
          const previous = seasons
            .filter((season) => current && season.startYear < current.startYear)
            .sort((a, b) => b.startYear - a.startYear)[0];

          this.currentSeasonName = current?.name ?? '';
          this.previousSeasonName = previous?.name ?? '';

          if (!current) {
            return of({ currentRounds: [] as Round[], previousRounds: [] as Round[] });
          }

          return combineLatest({
            currentRounds: this.api.watchRounds(),
            previousRounds: previous ? this.api.getRounds(previous.id) : of([] as Round[]),
          });
        }),
      )
      .pipe(takeUntil(this.destroyed))
      .subscribe(({ currentRounds, previousRounds }) => {
        const performance = calculatePlayerPerformance(currentRounds, previousRounds);
        this.seasonPerformanceByPlayer = new Map(
          performance.map((player) => [player.name, player]),
        );
        const placements = calculatePlacementSummaries(currentRounds);
        this.placementByPlayer = new Map(
          placements.map((placement) => [placement.name, placement]),
        );
        this.players.data = this.withPlayerInsights(this.players.data);
      });

    this.api
      .watchPlayers()
      .pipe(takeUntil(this.destroyed))
      .subscribe((p) => {
        const arr = (p ?? []).slice().sort((a, b) => {
          // 1) mest poäng vinner
          if (b.score !== a.score) return b.score - a.score;
          // 2) vid lika poäng – färre matcher vinner
          const aMatches = a.total_matches ?? 0;
          const bMatches = b.total_matches ?? 0;
          return aMatches - bMatches;
        });

        this.players.data = this.withPlayerInsights(arr);

        if (arr.length) {
          this.topScore = arr[0].score;
          this.topMatches = arr[0].total_matches ?? 0;
        } else {
          this.topScore = null;
          this.topMatches = null;
        }
      });
  }

  afterMount(): void {
    this.players.sortingDataAccessor = (item: Player, property: string): any => {
      switch (property) {
        case 'score':
          return Number(item.score) || 0;
        case 'placement':
          return item.currentPlacement ?? Number.POSITIVE_INFINITY;
        case 'seasonForm':
          return item.seasonFormDifference ?? Number.NEGATIVE_INFINITY;
        default:
          return (item as any)[property];
      }
    };

    this.players.sort = this.sort;
  }

  loadPlayers() {
    this.api
      .getPlayers()
      .pipe(takeUntil(this.destroyed))
      .subscribe((p) => {
        const arr = (p ?? []).slice().sort((a, b) => b.score - a.score);
        this.players.data = this.withPlayerInsights(arr);
      });
  }

  seasonFormClass(value: number | null | undefined): string {
    if (value == null) return 'form-empty';
    if (value >= 5) return 'form-positive';
    if (value <= -5) return 'form-negative';
    if (Math.abs(value) <= 3) return 'form-steady';
    return 'form-transition';
  }

  public withPlayerInsights(players: Player[]): Player[] {
    return players.map((player) => {
      const performance = this.seasonPerformanceByPlayer.get(player.name);
      const placement = this.placementByPlayer.get(player.name);
      return {
        ...player,
        seasonFormDifference: performance?.seasonDifference ?? null,
        seasonCurrentAccuracy: performance?.currentSeasonAccuracy ?? null,
        seasonPreviousAccuracy: performance?.previousSeasonAccuracy ?? null,
        seasonCurrentScore: performance?.currentScore ?? 0,
        seasonCurrentPossible: performance?.currentPossible ?? 0,
        seasonPreviousScore: performance?.previousScore ?? 0,
        seasonPreviousPossible: performance?.previousPossible ?? 0,
        currentPlacement: placement?.currentPlacement ?? null,
        previousPlacement: placement?.previousPlacement ?? null,
        placementChange: placement?.placementChange ?? null,
        bestPlacement: placement?.bestPlacement ?? null,
      };
    });
  }

  openAddPlayerDialog() {
    const ref = this.dialog.open('add-player', {
      width: '600px',
      data: {},
    });
    ref
      .afterClosed()
      .pipe(takeUntil(this.destroyed))
      .subscribe((r) => {
        if (r?.updated) this.loadPlayers();
      });
  }

  applyFilter(value: string) {
    this.players.filter = (value || '').trim().toLowerCase();
  }

  openHistory(p: Player) {
    this.dialog.open('profile', {
      width: '760px',
      maxWidth: '96vw',
      maxHeight: '92vh',
      panelClass: 'player-profile-dialog',
      data: { player: p },
    });
  }
}

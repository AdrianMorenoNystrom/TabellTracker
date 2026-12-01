import { takeUntil } from 'rxjs';
import { Model } from '../core/model';

import { Chart, ChartConfiguration, ChartOptions, registerables } from 'chart.js';
import { forkJoin, map, of, switchMap } from 'rxjs';
import { Player } from '../../../src/app/interfaces/player';
import { Round } from '../../../src/app/interfaces/round';
import { Season } from '../../../src/app/interfaces/season';
import {
  calculatePlayerPerformance,
  PlayerPerformanceComparison,
} from '../../../src/app/utils/player-performance';
import {
  calculatePlacementSummaries,
  calculateRoundWins,
  PlayerPlacementSummary,
  RoundWinSummary,
} from '../../../src/app/utils/standings';
import { ApiService } from '../services/api.service';

Chart.register(...registerables);

interface Entry {
  roundNumber: number;
  week: number;
  score: number;
  matchesPicked: number;
  seasonName: string;
}

interface SeasonSummary {
  name: string;
  rounds: number;
  score: number;
  possible: number;
  accuracy: number | null;
  isCurrent: boolean;
}
export class PlayerProfileModel extends Model {
  entries: Entry[] = [];
  seasonSummaries: SeasonSummary[] = [];
  displayedColumns = ['round', 'week', 'score'];
  loading = true;
  loadError = false;
  currentSeasonName = '';
  previousSeasonName = '';
  currentScore = 0;
  currentPossible = 0;
  currentAccuracy: number | null = null;
  currentAverage = 0;
  recentFormAccuracy: number | null = null;
  allTimeScore = 0;
  allTimePossible = 0;
  comparison: PlayerPerformanceComparison | null = null;
  placement: PlayerPlacementSummary | null = null;
  roundWins: RoundWinSummary = { total: 0, solo: 0, shared: 0 };
  scoreChartData: ChartConfiguration<'bar'>['data'] = {
    labels: [],
    datasets: [],
  };
  scoreChartOptions: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (item) => `Resultat: ${item.parsed.y} rätt`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        suggestedMax: 4,
        ticks: { stepSize: 1 },
      },
    },
  };
  constructor(
    public data: { player: Player },
    public api: ApiService,
  ) {
    super();
  }
  initialize() {
    this.load();
  }

  differenceClass(value: number | null | undefined): string {
    if (value == null) return 'difference-empty';
    if (value >= 5) return 'difference-positive';
    if (value <= -5) return 'difference-negative';
    return 'difference-steady';
  }

  public load(): void {
    this.api
      .getSeasons()
      .pipe(
        switchMap((seasons) => {
          if (!seasons.length) return of([]);
          return forkJoin(
            seasons.map((season) =>
              this.api.getRounds(season.id).pipe(map((rounds) => ({ season, rounds }))),
            ),
          );
        }),
      )
      .pipe(takeUntil(this.destroyed))
      .subscribe({
        next: (seasonData) => this.buildProfile(seasonData),
        error: () => {
          this.loadError = true;
          this.loading = false;
        },
      });
  }

  public buildProfile(seasonData: Array<{ season: Season; rounds: Round[] }>): void {
    const sortedSeasons = [...seasonData].sort((a, b) => b.season.startYear - a.season.startYear);
    const currentData = sortedSeasons.find(({ season }) => season.isCurrent) ?? sortedSeasons[0];
    const previousData = sortedSeasons.find(
      ({ season }) => currentData && season.startYear < currentData.season.startYear,
    );

    this.currentSeasonName = currentData?.season.name ?? '';
    this.previousSeasonName = previousData?.season.name ?? '';

    const currentRounds = currentData?.rounds ?? [];
    const previousRounds = previousData?.rounds ?? [];
    this.entries = this.entriesFor(currentRounds, this.currentSeasonName).sort(
      (a, b) => b.roundNumber - a.roundNumber || b.week - a.week,
    );

    this.seasonSummaries = sortedSeasons
      .map(({ season, rounds }) => this.summaryFor(season, this.entriesFor(rounds, season.name)))
      .filter((summary) => summary.rounds > 0);

    this.currentScore = this.entries.reduce((sum, entry) => sum + entry.score, 0);
    this.currentPossible = this.entries.reduce((sum, entry) => sum + entry.matchesPicked, 0);
    this.currentAccuracy = this.accuracy(this.entries);
    this.currentAverage = this.entries.length ? this.currentScore / this.entries.length : 0;
    this.recentFormAccuracy = this.accuracy(this.entries.slice(0, 5));

    const allEntries = sortedSeasons.flatMap(({ season, rounds }) =>
      this.entriesFor(rounds, season.name),
    );
    this.allTimeScore = allEntries.reduce((sum, entry) => sum + entry.score, 0);
    this.allTimePossible = allEntries.reduce((sum, entry) => sum + entry.matchesPicked, 0);
    this.comparison =
      calculatePlayerPerformance(currentRounds, previousRounds).find(
        (comparison) => comparison.name === this.data.player.name,
      ) ?? null;
    this.placement =
      calculatePlacementSummaries(currentRounds).find(
        (placement) => placement.name === this.data.player.name,
      ) ?? null;
    this.roundWins = calculateRoundWins(currentRounds, this.data.player.name);
    this.buildScoreChart();
    this.loading = false;
  }

  public buildScoreChart(): void {
    const chronological = [...this.entries].sort(
      (a, b) => a.roundNumber - b.roundNumber || a.week - b.week,
    );
    this.scoreChartData = {
      labels: chronological.map((entry) => `Omg ${entry.roundNumber}`),
      datasets: [
        {
          label: 'Rätt',
          data: chronological.map((entry) => entry.score),
          backgroundColor: chronological.map((entry) =>
            entry.score >= this.currentAverage ? '#087A2F' : '#7A9AB5',
          ),
          borderColor: chronological.map((entry) =>
            entry.score >= this.currentAverage ? '#087A2F' : '#00427A',
          ),
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    };
  }

  public entriesFor(rounds: Round[], seasonName: string): Entry[] {
    return (rounds ?? []).flatMap((round) => {
      const player = round.players?.find(
        (candidate) =>
          candidate.id === this.data.player.id || candidate.name === this.data.player.name,
      );
      if (!player) return [];

      const matchesPicked = Number(player.matchesPicked) || 3;
      const score = Number(player.score) || 0;
      return [
        {
          roundNumber: round.roundNumber,
          week: round.week,
          score,
          matchesPicked,
          seasonName,
        },
      ];
    });
  }

  public summaryFor(season: Season, entries: Entry[]): SeasonSummary {
    const score = entries.reduce((sum, entry) => sum + entry.score, 0);
    const possible = entries.reduce((sum, entry) => sum + entry.matchesPicked, 0);
    return {
      name: season.name,
      rounds: entries.length,
      score,
      possible,
      accuracy: possible ? (score / possible) * 100 : null,
      isCurrent: season.isCurrent,
    };
  }

  public accuracy(entries: Entry[]): number | null {
    const possible = entries.reduce((sum, entry) => sum + entry.matchesPicked, 0);
    if (!possible) return null;
    const score = entries.reduce((sum, entry) => sum + entry.score, 0);
    return (score / possible) * 100;
  }
}

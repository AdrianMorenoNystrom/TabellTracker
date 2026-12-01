import type { Season } from '../../../src/app/interfaces/season';

export function latestSeason(seasons: Season[]): Season | undefined {
  return seasons.reduce<Season | undefined>(
    (latest, season) =>
      !latest ||
      season.startYear > latest.startYear ||
      (season.startYear === latest.startYear && season.endYear > latest.endYear)
        ? season
        : latest,
    undefined,
  );
}

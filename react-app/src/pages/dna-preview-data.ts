import type { ExperienceData } from '../data-experience/types';

// Entirely fictional, local examples. Never sent to a service or persisted.
const players = ['Adrian', 'Ompen', 'Sillen', 'Danne'].map((name, i) => ({ id: i + 1, name }));
const matches = [
  ['Arsenal', 'Chelsea', 'Premier League'],
  ['Liverpool', 'Everton', 'Premier League'],
  ['Newcastle', 'Brighton', 'Premier League'],
  ['Leeds', 'Norwich', 'Championship'],
  ['Coventry', 'Watford', 'Championship'],
  ['Sunderland', 'Middlesbrough', 'Championship'],
  ['Barcelona', 'Sevilla', 'La Liga'],
  ['Real Madrid', 'Valencia', 'La Liga'],
  ['Inter', 'Roma', 'Serie A'],
  ['Milan', 'Napoli', 'Serie A'],
  ['Bayern München', 'Dortmund', 'Bundesliga'],
  ['Celtic', 'Rangers', 'Scottish Premiership'],
  ['Paris Saint-Germain', 'Lyon', 'Ligue 1'],
] as const;

export const dnaPreviewData: ExperienceData = {
  players,
  seasons: [{ id: 1, name: '2026/27', startYear: 2026, endYear: 2027, isCurrent: true }],
  rounds: [],
  matchError: null,
  draws: Array.from({ length: 8 }, (_, round) => ({
    draw_number: 800001 + round,
    season_id: 1,
    round_number: round + 1,
    round_id: null,
    status: 'settled',
    reg_close_time: new Date(Date.UTC(2026, 8, 5 + round * 7)).toISOString(),
    events: Array.from({ length: 13 }, (_, i) => {
      const slot = i < 4 ? 0 : i < 7 ? 1 : i < 10 ? 2 : 3;
      const owner = (slot + round) % 4;
      const ownedIndex = i - [0, 4, 7, 10][slot];
      const [home, away, league] = matches[(i + round * (owner + 1)) % matches.length];
      const matchId = `dna-mock-${round + 1}-${i + 1}`;
      const pick =
        ownedIndex < 2
          ? ['1X', 'X2', '12'][(owner + round + ownedIndex) % 3]
          : ['1', 'X', '2'][(owner + round + i) % 3];
      return {
        event_number: i + 1,
        match_id: matchId,
        home_team: home,
        away_team: away,
        league,
        kickoff: null,
        player_id: owner + 1,
        cancelled: false,
        pick: { pick, match_id: matchId },
        result: { outcome: ['1', 'X', '2'][(i * 2 + round) % 3], match_id: matchId },
      };
    }),
  })),
};

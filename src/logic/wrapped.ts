import type { Player, SavedMatch, TeamSide } from '../types/models';
import {
  goalsFor,
  matchWinnerSide,
  totalGoalsClara,
  totalGoalsOscura,
} from '../types/models';

export interface WrappedRef {
  playerId: string;
  name: string;
  imageUri?: string | null;
}

export interface GroupWrapped {
  year: number;
  matchesCount: number;
  totalGoals: number;
  avgGoals: number;
  playersCount: number;
  busiestMonth: { month: number; count: number } | null;
  topScorer: (WrappedRef & { goals: number; matches: number }) | null;
  bestPerformance: (WrappedRef & { goals: number; dateMillis: number }) | null;
  biggestWin: {
    dateMillis: number;
    winner: TeamSide;
    winnerGoals: number;
    loserGoals: number;
  } | null;
  sides: { oscura: number; clara: number; draws: number };
  ironMan: (WrappedRef & { matches: number }) | null;
  talisman: (WrappedRef & { winRate: number; matches: number }) | null;
  bestDuo: { a: WrappedRef; b: WrappedRef; wins: number; together: number } | null;
  rivalry: {
    a: WrappedRef;
    b: WrappedRef;
    meetings: number;
    aWins: number;
    bWins: number;
  } | null;
  participants: (WrappedRef & { matches: number })[];
}

export interface Archetype {
  title: string;
  description: string;
}

export interface PlayerWrapped {
  year: number;
  player: WrappedRef;
  groupMatches: number;
  played: number;
  goals: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  goalsRank: number | null;
  bestMatch: { goals: number; dateMillis: number; outcome: 'won' | 'lost' | 'draw' } | null;
  longestWinStreak: number;
  bestTeammate: { ref: WrappedRef; wins: number; together: number } | null;
  nemesis: { ref: WrappedRef; losses: number; meetings: number } | null;
  favoriteSide: { side: TeamSide; count: number } | null;
  archetype: Archetype;
}

export function matchDate(match: SavedMatch): number {
  return match.finalizedAtMillis ?? match.createdAtMillis;
}

/** Año actual si ya hubo partidos finalizados; si no, el último año con partidos. */
export function wrappedYear(matches: SavedMatch[]): number | null {
  const years = matches
    .filter((m) => m.isFinalized)
    .map((m) => new Date(matchDate(m)).getFullYear());
  if (years.length === 0) return null;
  const current = new Date().getFullYear();
  return years.includes(current) ? current : Math.max(...years);
}

function matchesOfYear(matches: SavedMatch[], year: number): SavedMatch[] {
  return matches
    .filter((m) => m.isFinalized && new Date(matchDate(m)).getFullYear() === year)
    .sort((a, b) => matchDate(a) - matchDate(b));
}

function refResolver(players: Player[], matches: SavedMatch[]) {
  const refs = new Map<string, WrappedRef>();
  for (const match of matches) {
    for (const entry of match.roster) {
      refs.set(entry.playerId, {
        playerId: entry.playerId,
        name: entry.name,
        imageUri: entry.imageUri,
      });
    }
  }
  for (const p of players) {
    refs.set(p.id, { playerId: p.id, name: p.name, imageUri: p.imageUri });
  }
  return (playerId: string): WrappedRef =>
    refs.get(playerId) ?? { playerId, name: 'Desconocido' };
}

function pairKey(a: string, b: string): [string, string, string] {
  return a < b ? [`${a}|${b}`, a, b] : [`${b}|${a}`, b, a];
}

interface PlayerTotals {
  matches: number;
  goals: number;
  wins: number;
}

function totalsByPlayer(matches: SavedMatch[]): Map<string, PlayerTotals> {
  const totals = new Map<string, PlayerTotals>();
  for (const match of matches) {
    const winner = matchWinnerSide(match);
    for (const entry of match.roster) {
      const t = totals.get(entry.playerId) ?? { matches: 0, goals: 0, wins: 0 };
      t.matches += 1;
      t.goals += goalsFor(match, entry.playerId);
      if (winner && entry.team === winner) t.wins += 1;
      totals.set(entry.playerId, t);
    }
  }
  return totals;
}

function goalsRanking(totals: Map<string, PlayerTotals>): string[] {
  return [...totals.entries()]
    .filter(([, t]) => t.goals > 0)
    .sort((a, b) => b[1].goals - a[1].goals)
    .map(([id]) => id);
}

function talismanMinMatches(matchesCount: number): number {
  return Math.max(3, Math.ceil(matchesCount * 0.25));
}

export function buildGroupWrapped(
  allMatches: SavedMatch[],
  players: Player[],
  year: number,
): GroupWrapped {
  const matches = matchesOfYear(allMatches, year);
  const ref = refResolver(players, matches);
  const totals = totalsByPlayer(matches);

  let totalGoals = 0;
  const byMonth = new Map<number, number>();
  const sides = { oscura: 0, clara: 0, draws: 0 };
  let bestPerformance: GroupWrapped['bestPerformance'] = null;
  let biggestWin: GroupWrapped['biggestWin'] = null;
  const duos = new Map<string, { a: string; b: string; wins: number; together: number }>();
  const rivals = new Map<
    string,
    { a: string; b: string; meetings: number; aWins: number; bWins: number }
  >();

  for (const match of matches) {
    const date = matchDate(match);
    const month = new Date(date).getMonth();
    byMonth.set(month, (byMonth.get(month) ?? 0) + 1);

    const oscura = totalGoalsOscura(match);
    const clara = totalGoalsClara(match);
    totalGoals += oscura + clara;
    const winner = matchWinnerSide(match);
    if (winner === 'OSCURA') sides.oscura += 1;
    else if (winner === 'CLARA') sides.clara += 1;
    else sides.draws += 1;

    if (winner) {
      const margin = Math.abs(oscura - clara);
      const prevMargin = biggestWin ? biggestWin.winnerGoals - biggestWin.loserGoals : -1;
      if (margin > prevMargin) {
        biggestWin = {
          dateMillis: date,
          winner,
          winnerGoals: Math.max(oscura, clara),
          loserGoals: Math.min(oscura, clara),
        };
      }
    }

    for (const entry of match.roster) {
      const g = goalsFor(match, entry.playerId);
      if (g > 0 && (!bestPerformance || g >= bestPerformance.goals)) {
        bestPerformance = { ...ref(entry.playerId), goals: g, dateMillis: date };
      }
    }

    for (let i = 0; i < match.roster.length; i++) {
      for (let j = i + 1; j < match.roster.length; j++) {
        const p = match.roster[i];
        const q = match.roster[j];
        const [key, a, b] = pairKey(p.playerId, q.playerId);
        if (p.team === q.team) {
          const duo = duos.get(key) ?? { a, b, wins: 0, together: 0 };
          duo.together += 1;
          if (winner === p.team) duo.wins += 1;
          duos.set(key, duo);
        } else {
          const rival = rivals.get(key) ?? { a, b, meetings: 0, aWins: 0, bWins: 0 };
          rival.meetings += 1;
          const aSide = p.playerId === a ? p.team : q.team;
          if (winner) {
            if (winner === aSide) rival.aWins += 1;
            else rival.bWins += 1;
          }
          rivals.set(key, rival);
        }
      }
    }
  }

  const busiest = [...byMonth.entries()].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0];
  const ranking = goalsRanking(totals);
  const topId = ranking[0];

  const byMatches = [...totals.entries()].sort(
    (x, y) => y[1].matches - x[1].matches || y[1].goals - x[1].goals,
  );
  const ironEntry = byMatches[0];

  const minMatches = talismanMinMatches(matches.length);
  const talismanEntry = [...totals.entries()]
    .filter(([, t]) => t.matches >= minMatches && t.wins / t.matches > 0.5)
    .sort(
      (x, y) =>
        y[1].wins / y[1].matches - x[1].wins / x[1].matches || y[1].matches - x[1].matches,
    )[0];

  const duo = [...duos.values()]
    .filter((d) => d.wins > 0)
    .sort((x, y) => y.wins - x.wins || x.together - y.together)[0];
  const rivalry = [...rivals.values()].sort(
    (x, y) => y.meetings - x.meetings || Math.abs(x.aWins - x.bWins) - Math.abs(y.aWins - y.bWins),
  )[0];

  return {
    year,
    matchesCount: matches.length,
    totalGoals,
    avgGoals: matches.length ? totalGoals / matches.length : 0,
    playersCount: totals.size,
    busiestMonth: busiest ? { month: busiest[0], count: busiest[1] } : null,
    topScorer: topId
      ? { ...ref(topId), goals: totals.get(topId)!.goals, matches: totals.get(topId)!.matches }
      : null,
    bestPerformance,
    biggestWin,
    sides,
    ironMan: ironEntry ? { ...ref(ironEntry[0]), matches: ironEntry[1].matches } : null,
    talisman: talismanEntry
      ? {
          ...ref(talismanEntry[0]),
          matches: talismanEntry[1].matches,
          winRate: talismanEntry[1].wins / talismanEntry[1].matches,
        }
      : null,
    bestDuo: duo ? { a: ref(duo.a), b: ref(duo.b), wins: duo.wins, together: duo.together } : null,
    rivalry: rivalry
      ? {
          a: ref(rivalry.a),
          b: ref(rivalry.b),
          meetings: rivalry.meetings,
          aWins: rivalry.aWins,
          bWins: rivalry.bWins,
        }
      : null,
    participants: byMatches
      .map(([id, t]) => ({ ...ref(id), matches: t.matches }))
      .sort((x, y) => x.name.localeCompare(y.name, 'es')),
  };
}

function archetypeFor(stats: {
  played: number;
  goals: number;
  winRate: number;
  goalsRank: number | null;
  groupMatches: number;
}): Archetype {
  const { played, goals, winRate, goalsRank, groupMatches } = stats;
  const attendance = groupMatches ? played / groupMatches : 0;

  if (goalsRank === 1) {
    return {
      title: 'El Pichichi',
      description: 'Nadie la metió más que vos. Los arqueros tienen tu foto pegada en la heladera.',
    };
  }
  if (played > 0 && goals / played >= 1.5) {
    return {
      title: 'El Killer',
      description: 'Más de un gol y medio por partido. Si la pelota pasa cerca tuyo, es gol.',
    };
  }
  if (played >= 3 && winRate >= 0.65) {
    return {
      title: 'El Talismán',
      description: 'Con vos en cancha se gana. Todos quieren que caigas en su equipo.',
    };
  }
  if (attendance >= 0.8) {
    return {
      title: 'El Abonado',
      description: 'No te perdiste casi ninguno. La cancha ya te debería cobrar expensas.',
    };
  }
  if (played >= 3 && winRate <= 0.3) {
    return {
      title: 'El Mufa',
      description: 'Las estadísticas no mienten… pero tranqui, nadie te va a dejar afuera. Creo.',
    };
  }
  if (played >= 3 && goals === 0) {
    return {
      title: 'El Fantasma',
      description: 'Muchos partidos, cero goles. Pero alguien tiene que correr y bancar atrás.',
    };
  }
  if (attendance <= 0.2) {
    return {
      title: 'El Turista',
      description: 'Venís poco, pero cuando venís se nota. A veces para bien.',
    };
  }
  return {
    title: 'El Todoterreno',
    description: 'Un poco de todo: goles, garra, alguna puteada y el asado después.',
  };
}

export function buildPlayerWrapped(
  allMatches: SavedMatch[],
  players: Player[],
  year: number,
  playerId: string,
): PlayerWrapped | null {
  const matches = matchesOfYear(allMatches, year);
  const mine = matches.filter((m) => m.roster.some((r) => r.playerId === playerId));
  if (mine.length === 0) return null;

  const ref = refResolver(players, matches);
  const ranking = goalsRanking(totalsByPlayer(matches));

  let goals = 0;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let streak = 0;
  let longestWinStreak = 0;
  let bestMatch: PlayerWrapped['bestMatch'] = null;
  const sideCount: Record<TeamSide, number> = { OSCURA: 0, CLARA: 0 };
  const mates = new Map<string, { wins: number; together: number }>();
  const opponents = new Map<string, { losses: number; meetings: number }>();

  for (const match of mine) {
    const me = match.roster.find((r) => r.playerId === playerId)!;
    const winner = matchWinnerSide(match);
    const outcome = !winner ? 'draw' : winner === me.team ? 'won' : 'lost';
    const g = goalsFor(match, playerId);

    goals += g;
    sideCount[me.team] += 1;
    if (outcome === 'won') {
      wins += 1;
      streak += 1;
      longestWinStreak = Math.max(longestWinStreak, streak);
    } else {
      streak = 0;
      if (outcome === 'draw') draws += 1;
      else losses += 1;
    }
    if (g > 0 && (!bestMatch || g >= bestMatch.goals)) {
      bestMatch = { goals: g, dateMillis: matchDate(match), outcome };
    }

    for (const other of match.roster) {
      if (other.playerId === playerId) continue;
      if (other.team === me.team) {
        const m = mates.get(other.playerId) ?? { wins: 0, together: 0 };
        m.together += 1;
        if (outcome === 'won') m.wins += 1;
        mates.set(other.playerId, m);
      } else {
        const o = opponents.get(other.playerId) ?? { losses: 0, meetings: 0 };
        o.meetings += 1;
        if (outcome === 'lost') o.losses += 1;
        opponents.set(other.playerId, o);
      }
    }
  }

  const mate = [...mates.entries()]
    .filter(([, m]) => m.wins > 0)
    .sort((x, y) => y[1].wins - x[1].wins || x[1].together - y[1].together)[0];
  const nemesis = [...opponents.entries()]
    .filter(([, o]) => o.losses > 0)
    .sort((x, y) => y[1].losses - x[1].losses || x[1].meetings - y[1].meetings)[0];

  const played = mine.length;
  const winRate = wins / played;
  const rankIndex = ranking.indexOf(playerId);
  const goalsRank = rankIndex >= 0 ? rankIndex + 1 : null;
  const favorite: TeamSide = sideCount.OSCURA >= sideCount.CLARA ? 'OSCURA' : 'CLARA';

  return {
    year,
    player: ref(playerId),
    groupMatches: matches.length,
    played,
    goals,
    wins,
    draws,
    losses,
    winRate,
    goalsRank,
    bestMatch,
    longestWinStreak,
    bestTeammate: mate ? { ref: ref(mate[0]), ...mate[1] } : null,
    nemesis: nemesis ? { ref: ref(nemesis[0]), ...nemesis[1] } : null,
    favoriteSide: { side: favorite, count: sideCount[favorite] },
    archetype: archetypeFor({ played, goals, winRate, goalsRank, groupMatches: matches.length }),
  };
}

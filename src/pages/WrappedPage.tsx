import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { WrappedStories, type WrappedSlide } from '../components/WrappedStories';
import { useTeam } from '../context/TeamContext';
import {
  buildGroupWrapped,
  buildPlayerWrapped,
  wrappedYear,
  type GroupWrapped,
  type PlayerWrapped,
  type WrappedRef,
} from '../logic/wrapped';
import { TEAM_NAMES } from '../types/models';
import './WrappedPage.css';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? value : 0));

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1100);
      setShown(value * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <>
      {shown.toLocaleString('es-AR', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
    </>
  );
}

function Avatar({ who, size = 128 }: { who: WrappedRef; size?: number }) {
  return (
    <span className="w-avatar">
      <PlayerAvatar name={who.name} imageUri={who.imageUri} size={size} />
    </span>
  );
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const pct = (ratio: number) => Math.round(ratio * 100);

function monthName(month: number): string {
  const name = new Intl.DateTimeFormat('es-AR', { month: 'long' }).format(
    new Date(2000, month, 1),
  );
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function dayAndMonth(millis: number): string {
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long' }).format(
    new Date(millis),
  );
}

function sidesVerdict({ oscura, clara }: GroupWrapped['sides']): string {
  if (oscura === clara) return 'Paridad total. Ni el VAR lo puede desempatar.';
  const leader = oscura > clara ? TEAM_NAMES.OSCURA : TEAM_NAMES.CLARA;
  return `La ${leader} mandó este año. La otra pide revancha.`;
}

function groupSlides(g: GroupWrapped, tournamentName: string): WrappedSlide[] {
  const slides: WrappedSlide[] = [
    {
      id: 'intro',
      theme: 'night',
      content: (
        <>
          <p className="w-kicker w-anim-1">Amiguis Wrapped</p>
          <p className="w-giant w-anim-2">{g.year}</p>
          <p className="w-caption w-anim-3">
            {tournamentName || 'Tu grupo'}: el año en que la pelota no paró de rodar.
          </p>
          <p className="w-hint w-anim-4">Tocá para seguir</p>
        </>
      ),
    },
    {
      id: 'matches',
      theme: 'lime',
      content: (
        <>
          <p className="w-kicker w-anim-1">Este año jugaron</p>
          <p className="w-giant w-anim-2">
            <CountUp value={g.matchesCount} />
          </p>
          <p className="w-title w-anim-2">{plural(g.matchesCount, 'partido', 'partidos')}</p>
          <p className="w-caption w-anim-3">
            Y gritaron <strong>{g.totalGoals}</strong> {plural(g.totalGoals, 'gol', 'goles')}:{' '}
            {g.avgGoals.toLocaleString('es-AR', { maximumFractionDigits: 1 })} por partido.{' '}
            {g.playersCount} jugadores pasaron por la cancha.
          </p>
        </>
      ),
    },
  ];

  if (g.busiestMonth) {
    slides.push({
      id: 'month',
      theme: 'orange',
      content: (
        <>
          <p className="w-kicker w-anim-1">El mes más futbolero fue</p>
          <p className="w-title-xl w-anim-2">{monthName(g.busiestMonth.month)}</p>
          <p className="w-caption w-anim-3">
            {g.busiestMonth.count} {plural(g.busiestMonth.count, 'partido', 'partidos')}. Las
            rodillas todavía se acuerdan.
          </p>
        </>
      ),
    });
  }

  if (g.topScorer) {
    slides.push({
      id: 'top-scorer',
      theme: 'pink',
      content: (
        <>
          <p className="w-kicker w-anim-1">El Pichichi del año</p>
          <div className="w-anim-2">
            <Avatar who={g.topScorer} size={150} />
          </div>
          <p className="w-title w-anim-3">{g.topScorer.name}</p>
          <p className="w-caption w-anim-4">
            <strong>{g.topScorer.goals}</strong> goles en {g.topScorer.matches}{' '}
            {plural(g.topScorer.matches, 'partido', 'partidos')}. Que alguien le marque, por favor.
          </p>
        </>
      ),
    });
  }

  if (g.bestPerformance) {
    slides.push({
      id: 'best-performance',
      theme: 'violet',
      content: (
        <>
          <p className="w-kicker w-anim-1">La noche de {g.bestPerformance.name}</p>
          <p className="w-giant w-anim-2">
            <CountUp value={g.bestPerformance.goals} />
          </p>
          <p className="w-title w-anim-2">
            {plural(g.bestPerformance.goals, 'gol', 'goles')} en un solo partido
          </p>
          <p className="w-caption w-anim-3">
            Fue el {dayAndMonth(g.bestPerformance.dateMillis)}. Ese día no lo paraba nadie.
          </p>
        </>
      ),
    });
  }

  if (g.biggestWin) {
    slides.push({
      id: 'biggest-win',
      theme: 'red',
      content: (
        <>
          <p className="w-kicker w-anim-1">La goleada del año</p>
          <p className="w-giant w-anim-2">
            {g.biggestWin.winnerGoals}–{g.biggestWin.loserGoals}
          </p>
          <p className="w-caption w-anim-3">
            Ganó la {TEAM_NAMES[g.biggestWin.winner]} el {dayAndMonth(g.biggestWin.dateMillis)}. Los
            del otro equipo todavía no lo superaron.
          </p>
        </>
      ),
    });
  }

  const sideMax = Math.max(g.sides.oscura, g.sides.clara, g.sides.draws, 1);
  slides.push({
    id: 'sides',
    theme: 'blue',
    content: (
      <>
        <p className="w-kicker w-anim-1">El clásico eterno</p>
        <p className="w-title w-anim-1">Oscura vs Clara</p>
        <div className="w-sides w-anim-2">
          {(
            [
              ['Oscura', g.sides.oscura, 'is-oscura'],
              ['Clara', g.sides.clara, 'is-clara'],
              ['Empates', g.sides.draws, 'is-draw'],
            ] as const
          ).map(([label, count, cls]) => (
            <div key={label} className="w-side-row">
              <span>{label}</span>
              <div className="w-bar">
                <div className={`w-bar-fill ${cls}`} style={{ width: `${(count / sideMax) * 100}%` }} />
              </div>
              <strong>{count}</strong>
            </div>
          ))}
        </div>
        <p className="w-caption w-anim-3">{sidesVerdict(g.sides)}</p>
      </>
    ),
  });

  if (g.ironMan) {
    slides.push({
      id: 'iron-man',
      theme: 'teal',
      content: (
        <>
          <p className="w-kicker w-anim-1">El que nunca falta</p>
          <div className="w-anim-2">
            <Avatar who={g.ironMan} size={140} />
          </div>
          <p className="w-title w-anim-3">{g.ironMan.name}</p>
          <p className="w-caption w-anim-4">
            Jugó <strong>{g.ironMan.matches}</strong> de {g.matchesCount} partidos. ¿Tiene casa o vive
            en la cancha?
          </p>
        </>
      ),
    });
  }

  if (g.talisman) {
    slides.push({
      id: 'talisman',
      theme: 'gold',
      content: (
        <>
          <p className="w-kicker w-anim-1">El talismán</p>
          <div className="w-anim-2">
            <Avatar who={g.talisman} size={120} />
          </div>
          <p className="w-title w-anim-2">{g.talisman.name}</p>
          <p className="w-giant w-anim-3">
            <CountUp value={pct(g.talisman.winRate)} />%
          </p>
          <p className="w-caption w-anim-4">
            de victorias en {g.talisman.matches} partidos. Si cae en tu equipo, ya ganaste.
          </p>
        </>
      ),
    });
  }

  if (g.bestDuo) {
    slides.push({
      id: 'duo',
      theme: 'green',
      content: (
        <>
          <p className="w-kicker w-anim-1">La dupla letal</p>
          <div className="w-duo w-anim-2">
            <Avatar who={g.bestDuo.a} size={120} />
            <Avatar who={g.bestDuo.b} size={120} />
          </div>
          <p className="w-title w-anim-3">
            {g.bestDuo.a.name} & {g.bestDuo.b.name}
          </p>
          <p className="w-caption w-anim-4">
            <strong>{g.bestDuo.wins}</strong> {plural(g.bestDuo.wins, 'victoria', 'victorias')}{' '}
            jugando juntos. Separarlos debería ser ilegal.
          </p>
        </>
      ),
    });
  }

  if (g.rivalry) {
    const { a, b, meetings, aWins, bWins } = g.rivalry;
    slides.push({
      id: 'rivalry',
      theme: 'magenta',
      content: (
        <>
          <p className="w-kicker w-anim-1">La rivalidad del año</p>
          <div className="w-duo w-anim-2">
            <Avatar who={a} size={110} />
            <span className="w-vs">VS</span>
            <Avatar who={b} size={110} />
          </div>
          <p className="w-title w-anim-3">
            {a.name} vs {b.name}
          </p>
          <p className="w-caption w-anim-4">
            Se enfrentaron <strong>{meetings}</strong> veces. Va {aWins} a {bWins}
            {aWins === bWins ? ': nadie afloja.' : '. El asado lo paga el que pierde.'}
          </p>
        </>
      ),
    });
  }

  slides.push({
    id: 'pick',
    theme: 'night',
    content: (
      <>
        <p className="w-kicker w-anim-1">¿Y vos?</p>
        <p className="w-title w-anim-1">Elegí tu jugador y mirá tu Wrapped</p>
        <div className="w-picker w-anim-2">
          {g.participants.map((p) => (
            <Link key={p.playerId} to={`/wrapped/${p.playerId}`} className="w-picker-item">
              <PlayerAvatar name={p.name} imageUri={p.imageUri} size={36} />
              <span>{p.name}</span>
            </Link>
          ))}
        </div>
      </>
    ),
  });

  return slides;
}

function ShareButton({ w }: { w: PlayerWrapped }) {
  const [copied, setCopied] = useState(false);
  const text =
    `Mi Wrapped ${w.year} de Amiguis: ${w.played} ${plural(w.played, 'partido', 'partidos')}, ` +
    `${w.goals} ${plural(w.goals, 'gol', 'goles')} y ${w.wins} ${plural(w.wins, 'victoria', 'victorias')}. ` +
    `Soy ${w.archetype.title}.`;

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        // cancelado por el usuario: caemos al portapapeles
      }
    }
    await navigator.clipboard.writeText(text);
    setCopied(true);
  };

  return (
    <button type="button" className="w-btn w-btn-primary" onClick={() => void share()}>
      {copied ? '¡Copiado!' : 'Compartir'}
    </button>
  );
}

function playerSlides(w: PlayerWrapped): WrappedSlide[] {
  const { player } = w;
  const attendance = w.groupMatches ? w.played / w.groupMatches : 0;
  const slides: WrappedSlide[] = [
    {
      id: 'intro',
      theme: 'night',
      content: (
        <>
          <div className="w-anim-1">
            <Avatar who={player} size={150} />
          </div>
          <p className="w-kicker w-anim-2">Tu Wrapped {w.year}</p>
          <p className="w-title-xl w-anim-2">{player.name}</p>
          <p className="w-caption w-anim-3">Preparate, que esto no lo revisa el VAR.</p>
          <p className="w-hint w-anim-4">Tocá para seguir</p>
        </>
      ),
    },
    {
      id: 'played',
      theme: 'lime',
      content: (
        <>
          <p className="w-kicker w-anim-1">Este año jugaste</p>
          <p className="w-giant w-anim-2">
            <CountUp value={w.played} />
          </p>
          <p className="w-title w-anim-2">{plural(w.played, 'partido', 'partidos')}</p>
          <p className="w-caption w-anim-3">
            De los {w.groupMatches} que se jugaron: {pct(attendance)}% de asistencia.{' '}
            {attendance >= 0.8
              ? 'Presente siempre.'
              : attendance <= 0.3
                ? 'Te extrañamos, eh.'
                : 'Nada mal.'}
          </p>
        </>
      ),
    },
    {
      id: 'goals',
      theme: 'pink',
      content:
        w.goals > 0 ? (
          <>
            <p className="w-kicker w-anim-1">Metiste</p>
            <p className="w-giant w-anim-2">
              <CountUp value={w.goals} />
            </p>
            <p className="w-title w-anim-2">{plural(w.goals, 'gol', 'goles')}</p>
            <p className="w-caption w-anim-3">
              {w.goalsRank === 1
                ? 'Terminaste primero en la tabla de goleadores. ¡Pichichi!'
                : w.goalsRank && w.goalsRank <= 3
                  ? `Quedaste #${w.goalsRank} en la tabla de goleadores. Podio.`
                  : `Puesto #${w.goalsRank} en la tabla de goleadores.`}{' '}
              Promedio:{' '}
              {(w.goals / w.played).toLocaleString('es-AR', { maximumFractionDigits: 2 })} por
              partido.
            </p>
          </>
        ) : (
          <>
            <p className="w-kicker w-anim-1">Goles este año</p>
            <p className="w-giant w-anim-2">0</p>
            <p className="w-caption w-anim-3">
              Cero. Nada. Ni de rebote. Pero el esfuerzo se valora (un poco).
            </p>
          </>
        ),
    },
    {
      id: 'record',
      theme: 'blue',
      content: (
        <>
          <p className="w-kicker w-anim-1">Tu récord</p>
          <div className="w-record w-anim-2">
            {(
              [
                ['Ganados', w.wins],
                ['Empatados', w.draws],
                ['Perdidos', w.losses],
              ] as const
            ).map(([label, n]) => (
              <div key={label} className="w-record-box">
                <strong>
                  <CountUp value={n} />
                </strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <p className="w-caption w-anim-3">
            Ganaste el <strong>{pct(w.winRate)}%</strong> de los partidos.{' '}
            {w.winRate >= 0.6
              ? 'Ganador serial.'
              : w.winRate <= 0.35
                ? 'El año que viene es el tuyo. Seguro.'
                : 'Ni tan tan, ni muy muy.'}
          </p>
        </>
      ),
    },
  ];

  if (w.bestMatch) {
    const outcomeText =
      w.bestMatch.outcome === 'won'
        ? 'Y encima ganaron.'
        : w.bestMatch.outcome === 'draw'
          ? 'Igual terminó empatado.'
          : 'Y aun así perdieron. Injusticia total.';
    slides.push({
      id: 'best-match',
      theme: 'violet',
      content: (
        <>
          <p className="w-kicker w-anim-1">Tu mejor noche</p>
          <p className="w-giant w-anim-2">
            <CountUp value={w.bestMatch.goals} />
          </p>
          <p className="w-title w-anim-2">
            {plural(w.bestMatch.goals, 'gol', 'goles')} en un partido
          </p>
          <p className="w-caption w-anim-3">
            El {dayAndMonth(w.bestMatch.dateMillis)}. {outcomeText}
          </p>
        </>
      ),
    });
  }

  if (w.longestWinStreak >= 2) {
    slides.push({
      id: 'streak',
      theme: 'orange',
      content: (
        <>
          <p className="w-kicker w-anim-1">Racha ganadora</p>
          <p className="w-giant w-anim-2">
            <CountUp value={w.longestWinStreak} />
          </p>
          <p className="w-title w-anim-2">partidos seguidos ganando</p>
          <p className="w-caption w-anim-3">Estabas imparable. Nadie te quería enfrente.</p>
        </>
      ),
    });
  }

  if (w.bestTeammate) {
    slides.push({
      id: 'teammate',
      theme: 'teal',
      content: (
        <>
          <p className="w-kicker w-anim-1">Tu socio</p>
          <div className="w-duo w-anim-2">
            <Avatar who={player} size={110} />
            <Avatar who={w.bestTeammate.ref} size={110} />
          </div>
          <p className="w-title w-anim-3">{w.bestTeammate.ref.name}</p>
          <p className="w-caption w-anim-4">
            <strong>{w.bestTeammate.wins}</strong>{' '}
            {plural(w.bestTeammate.wins, 'victoria', 'victorias')} juntos en {w.bestTeammate.together}{' '}
            {plural(w.bestTeammate.together, 'partido', 'partidos')}. Química pura.
          </p>
        </>
      ),
    });
  }

  if (w.nemesis) {
    slides.push({
      id: 'nemesis',
      theme: 'red',
      content: (
        <>
          <p className="w-kicker w-anim-1">Tu némesis</p>
          <div className="w-anim-2">
            <Avatar who={w.nemesis.ref} size={140} />
          </div>
          <p className="w-title w-anim-3">{w.nemesis.ref.name}</p>
          <p className="w-caption w-anim-4">
            Te ganó <strong>{w.nemesis.losses}</strong> de las {w.nemesis.meetings} veces que lo
            tuviste enfrente. Lo sabe. Y te lo va a recordar.
          </p>
        </>
      ),
    });
  }

  if (w.favoriteSide) {
    const sideName = TEAM_NAMES[w.favoriteSide.side];
    slides.push({
      id: 'side',
      theme: w.favoriteSide.side === 'OSCURA' ? 'oscura' : 'clara',
      content: (
        <>
          <p className="w-kicker w-anim-1">Tu camiseta</p>
          <p className="w-title-xl w-anim-2">{sideName}</p>
          <p className="w-caption w-anim-3">
            Jugaste {w.favoriteSide.count} {plural(w.favoriteSide.count, 'partido', 'partidos')} con
            la {sideName}. Ya es parte de tu identidad.
          </p>
        </>
      ),
    });
  }

  slides.push(
    {
      id: 'archetype',
      theme: 'gold',
      content: (
        <>
          <p className="w-kicker w-anim-1">Tu personalidad futbolera es…</p>
          <p className="w-title-xl w-pop">{w.archetype.title}</p>
          <p className="w-caption w-anim-3">{w.archetype.description}</p>
        </>
      ),
    },
    {
      id: 'summary',
      theme: 'night',
      content: (
        <>
          <div className="w-card w-anim-1">
            <Avatar who={player} size={88} />
            <p className="w-card-name">{player.name}</p>
            <p className="w-card-archetype">{w.archetype.title}</p>
            <dl className="w-card-stats">
              <div>
                <dt>Partidos</dt>
                <dd>{w.played}</dd>
              </div>
              <div>
                <dt>Goles</dt>
                <dd>{w.goals}</dd>
              </div>
              <div>
                <dt>Victorias</dt>
                <dd>{w.wins}</dd>
              </div>
              <div>
                <dt>Mejor racha</dt>
                <dd>{w.longestWinStreak}</dd>
              </div>
            </dl>
            <p className="w-card-foot">Amiguis Wrapped {w.year}</p>
          </div>
          <div className="w-actions w-anim-2">
            <ShareButton w={w} />
            <Link to="/wrapped" state={{ startAtEnd: true }} className="w-btn w-btn-ghost">
              Ver otro jugador
            </Link>
          </div>
        </>
      ),
    },
  );

  return slides;
}

export function WrappedPage() {
  const { playerId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const team = useTeam();
  const year = wrappedYear(team.savedMatches);
  const startAtEnd = Boolean((location.state as { startAtEnd?: boolean } | null)?.startAtEnd);

  const slides = useMemo(() => {
    if (!year) return null;
    if (playerId) {
      const w = buildPlayerWrapped(team.savedMatches, team.players, year, playerId);
      return w ? playerSlides(w) : null;
    }
    return groupSlides(buildGroupWrapped(team.savedMatches, team.players, year), team.tournamentName);
  }, [year, playerId, team.savedMatches, team.players, team.tournamentName]);

  if (team.isLoading) {
    return (
      <div className="wrapped-backdrop">
        <p className="wrapped-empty">Cargando tu año…</p>
      </div>
    );
  }

  if (!slides) {
    return (
      <div className="wrapped-backdrop">
        <div className="wrapped-empty">
          <p>
            {playerId
              ? 'Este jugador no jugó ningún partido finalizado este año.'
              : 'Todavía no hay partidos finalizados para armar el Wrapped.'}
          </p>
          <Link to="/" className="w-btn w-btn-primary">
            Volver
          </Link>
        </div>
      </div>
    );
  }

  return (
    <WrappedStories
      key={`${playerId ?? 'group'}-${location.key}`}
      slides={slides}
      initialIndex={startAtEnd ? slides.length - 1 : 0}
      onClose={() => navigate('/')}
    />
  );
}

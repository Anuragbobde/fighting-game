import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Game } from './game/engine';
import type { Difficulty, Mode } from './game/engine';
import { Sfx } from './game/sfx';
import type { Input } from './game/constants';

type Screen = 'menu' | 'playing';

const FONT = { fontFamily: "'Russo One', Impact, 'Arial Black', sans-serif" };

function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex min-w-7 items-center justify-center rounded-md border border-white/25 bg-white/10 px-1.5 py-0.5 text-xs font-semibold text-white shadow-[0_2px_0_rgba(255,255,255,0.15)]">
      {children}
    </kbd>
  );
}

function ControlsCard({ title, color, rows }: { title: string; color: string; rows: [string, React.ReactNode][] }) {
  return (
    <div className="rounded-xl border bg-black/40 p-4 backdrop-blur" style={{ borderColor: color }}>
      <h3 className="mb-3 text-sm tracking-widest" style={{ ...FONT, color }}>
        {title}
      </h3>
      <ul className="space-y-1.5 text-sm text-white/80">
        {rows.map(([label, keys]) => (
          <li key={label} className="flex items-center justify-between gap-4">
            <span>{label}</span>
            <span className="flex gap-1">{keys}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Menu({ onStart }: { onStart: (m: Mode, d: Difficulty) => void }) {
  const [mode, setMode] = useState<Mode>('cpu');
  const [diff, setDiff] = useState<Difficulty>('normal');

  const seg = (active: boolean) =>
    `flex-1 rounded-lg px-4 py-3 text-sm tracking-wider transition ${
      active
        ? 'bg-gradient-to-b from-fuchsia-500 to-pink-600 text-white shadow-lg shadow-fuchsia-900/50'
        : 'bg-white/10 text-white/70 hover:bg-white/20'
    }`;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#0d0626] px-4 py-10">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,rgba(255,90,140,0.35),transparent_60%)]" />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 opacity-40"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,80,200,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,80,200,0.5) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          transform: 'perspective(300px) rotateX(55deg)',
          transformOrigin: 'bottom',
          maskImage: 'linear-gradient(to top, black, transparent)',
        }}
      />
      <div className="relative z-10 w-full max-w-3xl">
        <div className="mb-8 text-center">
          <p className="mb-2 text-xs tracking-[0.5em] text-cyan-300" style={FONT}>
            ★ ARCADE FIGHTING ★
          </p>
          <h1
            className="bg-gradient-to-b from-yellow-200 via-orange-400 to-pink-500 bg-clip-text text-6xl leading-none text-transparent drop-shadow-[0_4px_0_rgba(0,0,0,0.6)] sm:text-8xl"
            style={{ ...FONT, WebkitTextStroke: '2px rgba(20,0,40,0.8)' }}
          >
            NEON
            <br />
            BRAWL
          </h1>
        </div>

        <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-white/15 bg-black/50 p-5 backdrop-blur">
          <div>
            <p className="mb-2 text-xs tracking-widest text-white/60" style={FONT}>
              MODE
            </p>
            <div className="flex gap-2" style={FONT}>
              <button className={seg(mode === 'cpu')} onClick={() => setMode('cpu')}>
                1 PLAYER
              </button>
              <button className={seg(mode === 'versus')} onClick={() => setMode('versus')}>
                2 PLAYERS
              </button>
            </div>
          </div>
          {mode === 'cpu' && (
            <div>
              <p className="mb-2 text-xs tracking-widest text-white/60" style={FONT}>
                DIFFICULTY
              </p>
              <div className="flex gap-2" style={FONT}>
                {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                  <button key={d} className={seg(diff === d)} onClick={() => setDiff(d)}>
                    {d.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button
            onClick={() => onStart(mode, diff)}
            className="w-full rounded-xl bg-gradient-to-b from-yellow-300 to-orange-500 py-4 text-2xl tracking-widest text-[#2b0a3d] shadow-[0_6px_0_#a2410b] transition hover:brightness-110 active:translate-y-1 active:shadow-[0_2px_0_#a2410b]"
            style={FONT}
          >
            FIGHT!
          </button>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <ControlsCard
            title={mode === 'cpu' ? 'PLAYER 1' : 'PLAYER 1'}
            color="#ff5252"
            rows={[
              ['Move / Jump', <><Key>A</Key><Key>D</Key><Key>W</Key></>],
              ['Block', <Key>S</Key>],
              ['Punch', <Key>F</Key>],
              ['Kick', <Key>G</Key>],
              ['Fireball', <Key>H</Key>],
            ]}
          />
          {mode === 'versus' ? (
            <ControlsCard
              title="PLAYER 2"
              color="#40c4ff"
              rows={[
                ['Move / Jump', <><Key>←</Key><Key>→</Key><Key>↑</Key></>],
                ['Block', <Key>↓</Key>],
                ['Punch', <Key>K</Key>],
                ['Kick', <Key>L</Key>],
                ['Fireball', <Key>;</Key>],
              ]}
            />
          ) : (
            <ControlsCard
              title="ALT KEYS (1P)"
              color="#40c4ff"
              rows={[
                ['Move / Jump', <><Key>←</Key><Key>→</Key><Key>↑</Key></>],
                ['Block', <Key>↓</Key>],
                ['Punch', <Key>Z</Key>],
                ['Kick', <Key>X</Key>],
                ['Fireball', <Key>C</Key>],
              ]}
            />
          )}
        </div>
        <p className="mt-4 text-center text-xs leading-relaxed text-white/50">
          Hold back or block to guard. Fireball costs 25% meter — land and take hits to fill it. Best of 3 rounds. Press{' '}
          <Key>Esc</Key> to pause.
        </p>
      </div>
    </div>
  );
}

function TouchButton({
  label,
  k,
  touch,
  className = '',
}: {
  label: string;
  k: keyof Input;
  touch: React.MutableRefObject<Input | null>;
  className?: string;
}) {
  const set = (v: boolean) => {
    if (touch.current) touch.current[k] = v;
  };
  return (
    <button
      className={`touch-none select-none rounded-full border border-white/30 bg-white/15 text-white backdrop-blur active:bg-fuchsia-500/70 ${className}`}
      style={FONT}
      onPointerDown={(e) => {
        e.preventDefault();
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        set(true);
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onPointerLeave={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );
}

function PlayScreen({
  mode,
  difficulty,
  sfx,
  onQuit,
}: {
  mode: Mode;
  difficulty: Difficulty;
  sfx: Sfx;
  onQuit: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const touchRef = useRef<Input | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(sfx.muted);
  const [result, setResult] = useState<{ winner: 0 | 1 | null; wins: [number, number] } | null>(null);
  const [session, setSession] = useState(0);
  const isTouch = useMemo(
    () => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current!;
    setResult(null);
    setPaused(false);
    const g = new Game(canvas, {
      mode,
      difficulty,
      sfx,
      onMatchEnd: (winner, wins) => setResult({ winner, wins }),
    });
    gameRef.current = g;
    touchRef.current = g.touch;
    g.start();
    return () => g.destroy();
  }, [mode, difficulty, sfx, session]);

  const togglePause = useCallback(() => {
    setPaused((p) => {
      const n = !p;
      gameRef.current?.setPaused(n);
      return n;
    });
  }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!result) togglePause();
      }
      if (e.code === 'Enter' && result) setSession((s) => s + 1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [togglePause, result]);

  const winnerName =
    result?.winner === null || !result
      ? ''
      : result.winner === 0
        ? 'PLAYER 1'
        : mode === 'cpu'
          ? 'CPU'
          : 'PLAYER 2';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#07031a] p-2 sm:p-4">
      <div className="w-full max-w-[1100px]">
        <div className="mb-2 flex items-center justify-between text-white" style={FONT}>
          <button
            onClick={onQuit}
            className="rounded-lg bg-white/10 px-3 py-1.5 text-xs tracking-widest hover:bg-white/20"
          >
            ◀ MENU
          </button>
          <span className="text-xs tracking-widest text-white/50">
            {mode === 'cpu' ? `1P VS CPU · ${difficulty.toUpperCase()}` : '2 PLAYER VERSUS'}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => {
                sfx.muted = !sfx.muted;
                setMuted(sfx.muted);
              }}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs tracking-widest hover:bg-white/20"
            >
              {muted ? '🔇 MUTED' : '🔊 SOUND'}
            </button>
            <button
              onClick={togglePause}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs tracking-widest hover:bg-white/20"
            >
              {paused ? '▶ RESUME' : '❚❚ PAUSE'}
            </button>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl border-2 border-fuchsia-500/60 shadow-[0_0_40px_rgba(255,0,200,0.3)]">
          <canvas ref={canvasRef} className="block aspect-[16/9] w-full bg-black" />

          {paused && !result && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/70 backdrop-blur-sm">
              <h2 className="text-5xl text-white" style={FONT}>
                PAUSED
              </h2>
              <div className="flex gap-3" style={FONT}>
                <button
                  onClick={togglePause}
                  className="rounded-xl bg-gradient-to-b from-yellow-300 to-orange-500 px-6 py-3 text-[#2b0a3d]"
                >
                  RESUME
                </button>
                <button
                  onClick={() => setSession((s) => s + 1)}
                  className="rounded-xl bg-white/15 px-6 py-3 text-white hover:bg-white/25"
                >
                  RESTART
                </button>
                <button onClick={onQuit} className="rounded-xl bg-white/15 px-6 py-3 text-white hover:bg-white/25">
                  QUIT
                </button>
              </div>
            </div>
          )}

          {result && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 backdrop-blur-sm">
              <p className="text-sm tracking-[0.4em] text-cyan-300" style={FONT}>
                MATCH OVER
              </p>
              <h2
                className="bg-gradient-to-b from-yellow-200 to-orange-500 bg-clip-text text-4xl text-transparent sm:text-6xl"
                style={FONT}
              >
                {winnerName} WINS!
              </h2>
              <p className="text-xl text-white" style={FONT}>
                {result.wins[0]} – {result.wins[1]}
              </p>
              <div className="mt-2 flex gap-3" style={FONT}>
                <button
                  onClick={() => setSession((s) => s + 1)}
                  className="rounded-xl bg-gradient-to-b from-yellow-300 to-orange-500 px-6 py-3 text-[#2b0a3d]"
                >
                  REMATCH
                </button>
                <button onClick={onQuit} className="rounded-xl bg-white/15 px-6 py-3 text-white hover:bg-white/25">
                  MENU
                </button>
              </div>
              <p className="text-xs text-white/50">Press Enter for rematch</p>
            </div>
          )}
        </div>

        {isTouch && mode === 'cpu' ? (
          <div className="mt-3 flex items-end justify-between px-2 pb-4">
            <div className="grid grid-cols-3 grid-rows-2 gap-2">
              <span />
              <TouchButton label="↑" k="up" touch={touchRef} className="h-14 w-14 text-xl" />
              <span />
              <TouchButton label="←" k="left" touch={touchRef} className="h-14 w-14 text-xl" />
              <TouchButton label="🛡" k="down" touch={touchRef} className="h-14 w-14 text-xl" />
              <TouchButton label="→" k="right" touch={touchRef} className="h-14 w-14 text-xl" />
            </div>
            <div className="flex items-end gap-2">
              <TouchButton label="FIRE" k="special" touch={touchRef} className="h-14 w-14 text-xs" />
              <TouchButton label="KICK" k="kick" touch={touchRef} className="h-16 w-16 text-sm" />
              <TouchButton label="PUNCH" k="punch" touch={touchRef} className="mb-6 h-16 w-16 text-xs" />
            </div>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-xs text-white/60">
            <span>
              <b className="text-red-400">P1</b> <Key>A</Key>
              <Key>D</Key> move · <Key>W</Key> jump · <Key>S</Key> block · <Key>F</Key> punch · <Key>G</Key> kick ·{' '}
              <Key>H</Key> fireball
            </span>
            {mode === 'versus' ? (
              <span>
                <b className="text-sky-400">P2</b> <Key>←</Key>
                <Key>→</Key> move · <Key>↑</Key> jump · <Key>↓</Key> block · <Key>K</Key> punch · <Key>L</Key> kick ·{' '}
                <Key>;</Key> fireball
              </span>
            ) : (
              <span className="text-white/40">Arrows + Z / X / C also work</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [mode, setMode] = useState<Mode>('cpu');
  const [diff, setDiff] = useState<Difficulty>('normal');
  const sfx = useMemo(() => new Sfx(), []);

  if (screen === 'menu') {
    return (
      <Menu
        onStart={(m, d) => {
          sfx.init();
          setMode(m);
          setDiff(d);
          setScreen('playing');
        }}
      />
    );
  }
  return <PlayScreen mode={mode} difficulty={diff} sfx={sfx} onQuit={() => setScreen('menu')} />;
}

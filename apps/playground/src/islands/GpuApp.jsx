import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cpu, Grid3x3, Code2, Pause, Play } from 'lucide-react';
import { createChartRenderer } from '@colordx/gpu';
import { useColor } from '../color-state.jsx';
import { colordx } from '../lib.js';
import { clamp, f } from '../utils.js';
import ActiveBar from '../components/ActiveBar.jsx';
import { CodeBlock, SectionHead, Segmented } from '../components/ui.jsx';

const DPR = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));
const P3 = window.matchMedia?.('(color-gamut: p3)').matches ?? false;

const PLANES = {
  cl: [0, 1, 2],
  ch: [2, 1, 0],
  lh: [2, 0, 1],
  ab: [1, 2, 0],
  la: [0, 1, 2],
  lb: [0, 2, 1],
  sl: [1, 2, 0],
  sv: [1, 2, 0],
  hs: [0, 1, 2],
  hl: [0, 2, 1],
  hv: [0, 2, 1],
};

const axis = (label, min, max, digits = 0, unit = '') => ({ label, min, max, digits, unit });
const HUE = axis('H', 0, 360, 0, '°');

const SPACES = [
  {
    model: 'oklch',
    name: 'OKLCH',
    note: 'Perceptual, polar',
    axes: [axis('L', 0, 1, 2), axis('C', 0, 0.4, 3), HUE],
    planes: ['cl', 'ch', 'lh'],
    read: (c) => { const o = c.toOklch(6); return [o.l, o.c, o.h]; },
    write: ([l, c, h]) => ({ l, c, h }),
  },
  {
    model: 'oklab',
    name: 'OKLab',
    note: 'Perceptual, Cartesian',
    axes: [axis('L', 0, 1, 2), axis('a', -0.4, 0.4, 3), axis('b', -0.4, 0.4, 3)],
    planes: ['ab', 'la', 'lb'],
    read: (c) => { const o = c.toOklab(6); return [o.l, o.a, o.b]; },
    write: ([l, a, b]) => ({ l, a, b }),
  },
  {
    model: 'lch',
    name: 'LCH',
    note: 'CIE, D50, polar',
    axes: [axis('L', 0, 100, 0), axis('C', 0, 150, 0), HUE],
    planes: ['cl', 'ch', 'lh'],
    read: (c) => { const o = c.toLch(4); return [o.l, o.c, o.h]; },
    write: ([l, c, h]) => ({ l, c, h, colorSpace: 'lch' }),
  },
  {
    model: 'lab',
    name: 'Lab',
    note: 'CIE, D50, Cartesian',
    axes: [axis('L', 0, 100, 0), axis('a', -125, 125, 0), axis('b', -125, 125, 0)],
    planes: ['ab', 'la', 'lb'],
    read: (c) => { const o = c.toLab(4); return [o.l, o.a, o.b]; },
    write: ([l, a, b]) => ({ l, a, b, colorSpace: 'lab' }),
  },
  {
    model: 'okhsl',
    name: 'Okhsl',
    note: 'sRGB as a cylinder',
    axes: [HUE, axis('S', 0, 100, 0), axis('L', 0, 100, 0)],
    planes: ['sl', 'hs', 'hl'],
    read: (c) => { const o = c.toOkhsl(4); return [o.h, o.s, o.l]; },
    write: ([h, s, l]) => ({ h, s, l, colorSpace: 'okhsl' }),
  },
  {
    model: 'okhsv',
    name: 'Okhsv',
    note: 'sRGB as a cylinder',
    axes: [HUE, axis('S', 0, 100, 0), axis('V', 0, 100, 0)],
    planes: ['sv', 'hs', 'hv'],
    read: (c) => { const o = c.toOkhsv(4); return [o.h, o.s, o.v]; },
    write: ([h, s, v]) => ({ h, s, v, colorSpace: 'okhsv' }),
  },
];

const GAMUT_OPTIONS = [
  { key: 'srgb', label: 'sRGB' },
  { key: 'p3', label: 'P3' },
  { key: 'rec2020', label: 'Rec.2020' },
];
const WHITE = [1, 1, 1, 0.9];
const layersFor = (gamut) =>
  gamut === 'srgb'
    ? [{ space: 'srgb', fill: true, border: WHITE }]
    : [{ space: 'srgb', border: WHITE }, { space: gamut, fill: true, border: [1, 1, 1, 0.45] }];

const frame = { count: 0, ms: 0, queued: false, listeners: new Set() };
function tally(ms) {
  frame.count++;
  frame.ms += ms;
  if (frame.queued) return;
  frame.queued = true;
  requestAnimationFrame(() => {
    const snapshot = { count: frame.count, ms: frame.ms };
    frame.count = 0;
    frame.ms = 0;
    frame.queued = false;
    for (const listener of frame.listeners) listener(snapshot);
  });
}

function drawMarker(ctx, x, y, size) {
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.lineWidth = size * 0.55;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.stroke();
  ctx.lineWidth = size * 0.3;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
}

function Slice({ model, paint, marker, onPick, className = 'gpu-slice' }) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const rendererRef = useRef(null);
  const drawRef = useRef(null);
  const dragging = useRef(false);

  drawRef.current = () => {
    const renderer = rendererRef.current;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!renderer || !stage) return;
    const w = Math.max(1, Math.round(stage.clientWidth * DPR));
    const h = Math.max(1, Math.round(stage.clientHeight * DPR));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const start = performance.now();
    if (!renderer.paint({ ...paint, p3Output: P3 })) return;
    if (marker) drawMarker(canvas.getContext('2d'), marker.x * w, (1 - marker.y) * h, Math.max(4, w / 34));
    tally(performance.now() - start);
  };

  useEffect(() => {
    rendererRef.current = createChartRenderer(canvasRef.current, { model });
    drawRef.current();
    const observer = new ResizeObserver(() => drawRef.current());
    observer.observe(stageRef.current);
    return () => {
      observer.disconnect();
      rendererRef.current?.destroy();
      rendererRef.current = null;
    };
  }, [model]);

  useEffect(() => {
    drawRef.current();
  }, [paint, marker]);

  const pick = (e) => {
    const rect = stageRef.current.getBoundingClientRect();
    onPick(clamp((e.clientX - rect.left) / rect.width, 0, 1), clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1));
  };

  return (
    <div
      className={className}
      ref={stageRef}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e);
      }}
      onPointerMove={(e) => dragging.current && pick(e)}
      onPointerUp={() => {
        dragging.current = false;
      }}
    >
      <canvas ref={canvasRef} />
    </div>
  );
}

const keyOf = (S) => `${S.l}|${S.c}|${S.h}`;

function SpacePlane({ space, plane, comps, gamut, onChange }) {
  const [xi, yi, fi] = PLANES[plane];
  const x = space.axes[xi];
  const y = space.axes[yi];
  const fixed = space.axes[fi];
  const value = comps[fi];

  const paint = useMemo(
    () => ({ plane, value, xMin: x.min, xMax: x.max, yMin: y.min, yMax: y.max, gamuts: layersFor(gamut), borderWidth: DPR }),
    [plane, value, x, y, gamut],
  );
  const mx = clamp((comps[xi] - x.min) / (x.max - x.min), 0, 1);
  const my = clamp((comps[yi] - y.min) / (y.max - y.min), 0, 1);
  const marker = useMemo(() => ({ x: mx, y: my }), [mx, my]);

  const onPick = useCallback(
    (nx, ny) => {
      const next = [...comps];
      next[xi] = x.min + nx * (x.max - x.min);
      next[yi] = y.min + ny * (y.max - y.min);
      onChange(space, next);
    },
    [comps, xi, yi, x, y, space, onChange],
  );

  return (
    <figure className="gpu-plane">
      <Slice model={space.model} paint={paint} marker={marker} onPick={onPick} />
      <figcaption>
        <span>
          {x.label} × {y.label}
        </span>
        <span className="gpu-fixed">
          {fixed.label} <b>{f(value, fixed.digits)}{fixed.unit}</b>
        </span>
      </figcaption>
    </figure>
  );
}

function Wall({ S, setS, color, gamut }) {
  const [pin, setPin] = useState(null);
  const key = keyOf(S);

  const onChange = useCallback(
    (space, comps) => {
      const next = colordx(space.write(comps));
      if (!next.isValid()) return;
      const o = next.toOklch(6);
      const prev = { l: S.l, c: S.c, h: S.h, alpha: S.alpha };
      const h = o.c < 1e-4 ? prev.h : o.h;
      const value = { l: o.l, c: o.c, h, alpha: prev.alpha };
      setPin({ model: space.model, comps, key: keyOf(value) });
      setS(value);
    },
    [S, setS],
  );

  return (
    <div className="gpu-wall">
      {SPACES.map((space) => {
        const comps = pin && pin.model === space.model && pin.key === key ? pin.comps : space.read(color);
        return (
          <div className="gpu-space card" key={space.model}>
            <div className="gpu-space-head">
              <span className="gpu-space-name">{space.name}</span>
              <span className="gpu-space-note">{space.note}</span>
              <span className="gpu-space-values">
                {space.axes.map((a, i) => (
                  <span key={a.label}>
                    {a.label} <b>{f(comps[i], a.digits)}{a.unit}</b>
                  </span>
                ))}
              </span>
            </div>
            <div className="gpu-planes">
              {space.planes.map((plane) => (
                <SpacePlane key={plane} space={space} plane={plane} comps={comps} gamut={gamut} onChange={onChange} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const CUTS = {
  h: { label: 'Hue', plane: 'cl', at: (t) => t * 360, of: (S) => S.h / 360, wrap: true, tag: (v) => `${f(v, 0)}°`, xMax: 1, yMax: 0.4, pick: (nx, ny, v) => ({ l: nx, c: ny * 0.4, h: v }), mark: (S) => [S.l, S.c / 0.4] },
  l: { label: 'Lightness', plane: 'ch', at: (t) => t, of: (S) => S.l, tag: (v) => f(v, 2), xMax: 360, yMax: 0.4, pick: (nx, ny, v) => ({ h: nx * 360, c: ny * 0.4, l: v }), mark: (S) => [S.h / 360, S.c / 0.4] },
  c: { label: 'Chroma', plane: 'lh', at: (t) => t * 0.37, of: (S) => S.c / 0.37, tag: (v) => f(v, 3), xMax: 360, yMax: 1, pick: (nx, ny, v) => ({ h: nx * 360, l: ny, c: v }), mark: (S) => [S.h / 360, S.l] },
};
const CUT_OPTIONS = Object.entries(CUTS).map(([key, c]) => ({ key, label: c.label }));
const COUNT_OPTIONS = [24, 60, 120].map((n) => ({ key: n, label: String(n) }));

function Multiple({ cut, value, active, S, gamut, setS }) {
  const paint = useMemo(
    () => ({ plane: cut.plane, value, xMax: cut.xMax, yMax: cut.yMax, gamuts: layersFor(gamut), borderWidth: 1 }),
    [cut, value, gamut],
  );
  const marker = useMemo(() => {
    if (!active) return null;
    const [x, y] = cut.mark(S);
    return { x: clamp(x, 0, 1), y: clamp(y, 0, 1) };
  }, [active, cut, S.l, S.c, S.h]);
  const onPick = useCallback((nx, ny) => setS((prev) => ({ ...prev, ...cut.pick(nx, ny, value) })), [cut, value, setS]);

  return (
    <figure className={`gpu-multiple${active ? ' on' : ''}`}>
      <Slice model="oklch" paint={paint} marker={marker} onPick={onPick} className="gpu-slice gpu-slice--sm" />
      <figcaption>{cut.tag(value)}</figcaption>
    </figure>
  );
}

function Multiples({ S, setS, gamut }) {
  const [cutKey, setCutKey] = useState('h');
  const [count, setCount] = useState(60);
  const cut = CUTS[cutKey];
  const position = clamp(cut.of(S), 0, 1);
  const activeIndex = cut.wrap ? Math.round(position * count) % count : Math.min(count - 1, Math.round(position * (count - 1)));
  const values = useMemo(
    () => Array.from({ length: count }, (_, i) => cut.at(cut.wrap ? i / count : i / (count - 1))),
    [cut, count],
  );

  return (
    <>
      <SectionHead
        as="h1"
        icon={<Grid3x3 size={13} />}
        eyebrow="Small multiples"
        title="The whole gamut at once"
        desc={`OKLCH cut into ${count} slices, each one its own renderer. Click a slice to take its color.`}
        right={
          <>
            <Segmented options={CUT_OPTIONS} value={cutKey} onChange={setCutKey} small />
            <Segmented options={COUNT_OPTIONS} value={count} onChange={setCount} small />
          </>
        }
      />
      <div className="gpu-multiples" style={{ '--cell': count > 100 ? '74px' : count > 40 ? '104px' : '168px' }}>
        {values.map((value, i) => (
          <Multiple key={`${cutKey}-${count}-${i}`} cut={cut} value={value} active={i === activeIndex} S={S} gamut={gamut} setS={setS} />
        ))}
      </div>
    </>
  );
}

function Stats({ charts }) {
  const [last, setLast] = useState({ count: 0, ms: 0 });
  useEffect(() => {
    frame.listeners.add(setLast);
    return () => frame.listeners.delete(setLast);
  }, []);
  return (
    <div className="gpu-stats">
      <div className="gpu-stat">
        <b>{charts}</b>
        <span>live charts on this page</span>
      </div>
      <div className="gpu-stat">
        <b>1</b>
        <span>hidden WebGL context</span>
      </div>
      <div className="gpu-stat">
        <b>{last.count}</b>
        <span>charts in the last repaint</span>
      </div>
      <div className="gpu-stat">
        <b>{last.ms.toFixed(1)} ms</b>
        <span>to paint them</span>
      </div>
    </div>
  );
}

const CODE = `import { createChartRenderer } from '@colordx/gpu';

// one renderer per canvas, as many as the page needs
const renderer = createChartRenderer(canvas, { model: 'oklch' });

renderer.paint({ plane: 'cl', value: hue, xMax: 1, yMax: 0.4 });

// the canvas is still a 2D canvas: draw on top of the frame
const ctx = canvas.getContext('2d');
ctx.arc(x, y, 6, 0, Math.PI * 2);
ctx.stroke();`;

const STILL = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

function useDrift(S, setS) {
  const [playing, setPlaying] = useState(!STILL);
  const [live, setLive] = useState(null);
  const shown = playing && live ? live : S;
  const shownRef = useRef(shown);
  shownRef.current = shown;

  useEffect(() => {
    if (!playing) return;
    const base = shownRef.current;
    const start = performance.now();
    let id = requestAnimationFrame(function step(now) {
      const t = (now - start) / 1000;
      setLive({
        l: clamp(base.l + 0.16 * Math.sin(t * 0.55), 0.25, 0.92),
        c: clamp(base.c + 0.07 * Math.sin(t * 0.8), 0.02, 0.3),
        h: (base.h + t * 22) % 360,
        alpha: base.alpha,
      });
      id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [playing]);

  const stop = useCallback(() => {
    setS(shownRef.current);
    setPlaying(false);
    setLive(null);
  }, [setS]);
  const set = useCallback(
    (next) => {
      setS(typeof next === 'function' ? next(shownRef.current) : next);
      setPlaying(false);
      setLive(null);
    },
    [setS],
  );
  const toggle = useCallback(() => (playing ? stop() : setPlaying(true)), [playing, stop]);
  return { shown, set, playing, toggle };
}

export default function GpuApp() {
  const stored = useColor();
  const { shown: S, set: setS, playing, toggle } = useDrift(stored.S, stored.setS);
  const color = useMemo(() => colordx({ l: S.l, c: S.c, h: S.h, alpha: S.alpha }), [S]);
  const [gamut, setGamut] = useState(P3 ? 'p3' : 'srgb');
  const [multiples, setMultiples] = useState(60);
  const wallCharts = SPACES.length * 3;

  return (
    <>
      <ActiveBar />
      <section className="section" id="wall">
        <SectionHead
          icon={<Cpu size={13} />}
          eyebrow="@colordx/gpu"
          title="One color, eighteen charts"
          desc="The active color in six color models, three planes each. The color drifts on its own; drag in any chart to take over and the other seventeen follow. Every chart is its own renderer, and all of them draw with one hidden WebGL context."
          right={
            <>
              <button type="button" className="ibtn gpu-play" onClick={toggle} aria-pressed={playing}>
                {playing ? <Pause size={15} /> : <Play size={15} />}
                <span>{playing ? 'Pause' : 'Animate'}</span>
              </button>
              <Segmented options={GAMUT_OPTIONS} value={gamut} onChange={setGamut} small />
            </>
          }
        />
        <Stats charts={wallCharts + multiples} />
        <Wall S={S} setS={setS} color={color} gamut={gamut} />
      </section>
      <section className="section" id="multiples">
        <MultiplesCount onCount={setMultiples}>
          <Multiples S={S} setS={setS} gamut={gamut} />
        </MultiplesCount>
      </section>
      <section className="section" id="code">
        <SectionHead
          icon={<Code2 size={13} />}
          eyebrow="How"
          title="A renderer per canvas"
          desc="A browser allows about sixteen WebGL contexts on a page. These charts share one, and each copies its frame onto a plain 2D canvas, so the count is not a limit and the marker is drawn with the ordinary canvas API."
        />
        <CodeBlock code={CODE} lang="js" />
      </section>
    </>
  );
}

function MultiplesCount({ onCount, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const report = () => onCount(ref.current.querySelectorAll('canvas').length);
    report();
    const observer = new MutationObserver(report);
    observer.observe(ref.current, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [onCount]);
  return <div ref={ref}>{children}</div>;
}

// Interactive pieces in the style of the Corbel dashboard (count-ups, a sliding pill,
// cards that land in order, pastel tiles with mini charts, a bar chart with a travelling
// lens, a donut and a heatmap), rebuilt with plain CSS so they sit in the app's own look.
// All motion follows the phone's Reduce Motion setting.
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';

export const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
const CALM: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** A number that counts up to its value (and from the old value when it changes). */
export function Count({ value, format = (n) => String(Math.round(n)), duration = 1.1, delay = 0 }: { value: number; format?: (n: number) => string; duration?: number; delay?: number }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    if (reduce) { mv.set(value); return; }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] });
    return () => c.stop();
  }, [value, duration, delay, reduce, mv]);
  return <motion.span>{text}</motion.span>;
}

/** A card landing in reading order: up, a touch of scale, settle. */
export function Land({ i = 0, className, children, style }: { i?: number; className?: string; children: ReactNode; style?: CSSProperties }) {
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0, y: 22, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.8, ease: EXPO, delay: 0.04 + i * 0.07 }}
    >
      {children}
    </motion.div>
  );
}

/** Equal-width segmented switch whose pill glides between options. */
export function Slider<T extends string>({ items, value, onChange, label, className = '', fromIndex }: { items: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string; className?: string; fromIndex?: number }) {
  const i = Math.max(0, items.findIndex((x) => x.id === value));
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const n = (i + (e.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length;
    onChange(items[n].id);
    e.currentTarget.querySelectorAll('button')[n]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKey} className={`mb-slider ${className}`} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      <span className="mb-slider-track" style={{ width: `calc((100% - 8px) / ${items.length})` }} aria-hidden="true">
        <motion.span className="mb-slider-pill" initial={fromIndex !== undefined && fromIndex !== i ? { x: `${fromIndex * 100}%` } : false} animate={{ x: `${i * 100}%` }} transition={{ duration: 0.5, ease: EXPO }} />
      </span>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button key={it.id} type="button" role="tab" aria-selected={on} tabIndex={on ? 0 : -1} className={on ? 'mb-slider-btn on' : 'mb-slider-btn'} onClick={() => onChange(it.id)}>
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

/** Letters ride up out of a mask, word by word. */
export function RiseText({ text, className }: { text: string; className?: string }) {
  let n = 0;
  return (
    <span aria-label={text} className={className}>
      {text.split(' ').map((w, wi, all) => (
        <span key={`${text}-${wi}`} aria-hidden="true">
          <span className="mb-rise">
            {[...w].map((c, ci) => (
              <motion.span key={ci} className="mb-rise-ch" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ duration: 0.8, ease: EXPO, delay: n++ * 0.02 }}>{c}</motion.span>
            ))}
          </span>
          {wi < all.length - 1 ? ' ' : null}
        </span>
      ))}
    </span>
  );
}

/** A small ring that fills to a share (0..1) with the percentage inside. */
export function MiniRing({ share, delay = 0.3, label }: { share: number; delay?: number; label?: string }) {
  return (
    <span className="mb-ring" aria-hidden="true">
      <svg viewBox="0 0 44 44">
        <circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} className="mb-ring-bg" />
        <motion.circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} strokeLinecap="round" className="mb-ring-fg" initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(0.001, Math.min(1, share)) }} transition={{ duration: 1.3, ease: IN_OUT, delay }} />
      </svg>
      <b>{label ?? <Count value={share * 100} format={(n) => `${Math.round(n)}%`} duration={1.3} delay={delay} />}</b>
    </span>
  );
}

/** Little bars rising from the bottom, the last one in ink. */
export function MiniBars({ values, delay = 0.3 }: { values: number[]; delay?: number }) {
  const max = Math.max(1, ...values);
  return (
    <span className="mb-bars" aria-hidden="true">
      {values.map((v, i) => (
        <span key={i} className="mb-bar">
          <motion.span className={i === values.length - 1 ? 'mb-bar-fill last' : 'mb-bar-fill'} initial={{ y: '100%' }} animate={{ y: `${(1 - Math.min(1, v / max)) * 100}%` }} transition={{ duration: 1, ease: EXPO, delay: delay + i * 0.07 }} />
        </span>
      ))}
    </span>
  );
}

/** A coloured tile with a label, a counting figure, a footnote and a small picture. */
export function Tile({ i = 0, tone, label, figure, foot, art, onClick, vacant = false, ariaLabel }: {
  i?: number; tone: 'sky' | 'mint' | 'lemon' | 'coral' | 'plain'; label: string; figure: ReactNode; foot?: ReactNode; art?: ReactNode; onClick?: () => void; vacant?: boolean; ariaLabel?: string;
}) {
  const body = (
    <>
      <span className="mb-tile-label">{label}</span>
      <span className="mb-tile-row">
        <span className="mb-tile-fig">{figure}</span>
        {art && <span className="mb-tile-art">{art}</span>}
      </span>
      {foot && <span className="mb-tile-foot">{foot}</span>}
    </>
  );
  const common = {
    className: `mb-tile t-${tone}${vacant ? ' vacant' : ''}`,
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, ease: CALM, delay: 0.15 + i * 0.08 },
  };
  return onClick
    ? <motion.button type="button" {...common} aria-label={ariaLabel} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }} onClick={onClick}>{body}</motion.button>
    : <motion.div {...common} aria-label={ariaLabel}>{body}</motion.div>;
}

/** Monthly bars with a highlighted lens that glides to the month you touch, and a tooltip that rides along. */
export function LensBars({ labels, values, format, avgLabel, detail, start, onPick, avg: avgIn, max: maxIn, short = false }: {
  labels: string[]; values: number[]; format: (n: number) => string; avgLabel?: string; detail?: (i: number) => ReactNode; start?: number; onPick?: (i: number) => void;
  /** The average line; defaults to the mean of every value. */ avg?: number; max?: number; short?: boolean;
}) {
  const n = values.length;
  const [shown, setShown] = useState(start ?? n - 1);
  const [pinned, setPinned] = useState(start ?? n - 1);
  const cols = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const max = maxIn ?? Math.max(1, ...values) * 1.08;
  const avg = avgIn ?? (n ? values.reduce((a, b) => a + b, 0) / n : 0);
  const fill = (v: number) => (1 - Math.min(1, v / max)) * 100;
  const at = (x: number) => {
    const b = cols.current?.getBoundingClientRect();
    if (!b || !b.width) return shown;
    return Math.max(0, Math.min(n - 1, Math.floor(((x - b.left) / b.width) * n)));
  };
  const onKey = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const k = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1;
    if (k < 0 || k >= n) return;
    e.preventDefault();
    setPinned(k); setShown(k); btns.current[k]?.focus();
  };
  const w = `calc(100% / ${n})`;
  return (
    <div className="mb-lens">
      <div className={short ? 'mb-lens-plot short' : 'mb-lens-plot'}>
        {avg > 0 && (
          <motion.div className="mb-lens-avg" initial={{ top: '100%', opacity: 0 }} animate={{ top: `${fill(avg)}%`, opacity: 1 }} transition={{ duration: 1, ease: EXPO, delay: 0.6 }} aria-hidden="true">
            <span>{avgLabel ?? 'avg'} {format(avg)}</span>
          </motion.div>
        )}
        <div
          ref={cols}
          className="mb-lens-cols"
          style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
          onPointerMove={(e) => { const i = at(e.clientX); if (i !== shown) setShown(i); }}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') setShown(pinned); }}
          onPointerDown={(e) => { const i = at(e.clientX); setPinned(i); setShown(i); }}
          onPointerUp={(e) => { if (onPick) onPick(at(e.clientX)); }}
        >
          <motion.div className="mb-lens-glide" style={{ width: w }} initial={false} animate={{ x: `${shown * 100}%` }} transition={{ duration: 0.5, ease: EXPO }} aria-hidden="true">
            <span className="mb-lens-slot">
              <motion.span className="mb-lens-fill" initial={{ y: '100%' }} animate={{ y: `${fill(values[shown] ?? 0)}%` }} transition={{ duration: 0.55, ease: EXPO }}>
                <i />
              </motion.span>
            </span>
          </motion.div>
          {labels.map((m, i) => (
            <button
              key={m + i}
              ref={(el) => { btns.current[i] = el; }}
              type="button"
              tabIndex={i === pinned ? 0 : -1}
              aria-label={`${m}: ${format(values[i] ?? 0)}`}
              onFocus={() => setShown(i)}
              onKeyDown={(e) => { if (onPick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onPick(i); } else onKey(i)(e); }}
              className="mb-lens-col"
            >
              <span className="mb-lens-slot">
                <motion.span className="mb-lens-hatch" initial={{ y: '100%' }} animate={{ y: `${fill(values[i] ?? 0)}%` }} transition={{ duration: 1, ease: EXPO, delay: 0.3 + i * 0.04 }} />
              </span>
              <span className={i === shown ? 'mb-lens-x on' : 'mb-lens-x'}>{m}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mb-lens-tip" aria-live="polite">
        <b>{labels[shown]}</b>
        <span className="mb-lens-tip-val"><Count value={values[shown] ?? 0} format={format} duration={0.5} /></span>
        {detail && <span className="mb-lens-tip-more">{detail(shown)}</span>}
      </div>
    </div>
  );
}

/** A donut whose slices you can touch to focus; the middle shows that slice's share. */
export function Donut({ parts, format, total: totalLabel }: { parts: { label: string; value: number; color: string }[]; format: (n: number) => string; total: string }) {
  const [focus, setFocus] = useState(-1);
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const big = parts.reduce((b, p, j) => (p.value > (parts[b]?.value ?? 0) ? j : b), 0);
  const k = focus < 0 ? big : focus;
  const GAP = parts.length > 1 ? 1.4 : 0;
  let acc = 0;
  const segs = parts.map((p) => { const s = { start: acc, len: (p.value / total) * 100 }; acc += s.len; return s; });
  return (
    <div className="mb-donut">
      <div className="mb-donut-ring">
        <svg viewBox="0 0 160 160" role="img" aria-label={`${totalLabel}: ${format(total)}`}>
          <circle cx="80" cy="80" r="62" fill="none" strokeWidth={20} className="mb-ring-bg" />
          {segs.map((s, i) => (
            <motion.circle
              key={parts[i].label}
              cx="80" cy="80" r="62" fill="none" strokeWidth={20} stroke={parts[i].color}
              onPointerEnter={() => setFocus(i)} onPointerLeave={() => setFocus(-1)}
              initial={{ pathLength: 0, rotate: -90 }}
              animate={{ pathLength: Math.max(0, s.len - GAP) / 100, rotate: -90 + (s.start + GAP / 2) * 3.6, opacity: focus < 0 || focus === i ? 1 : 0.3, scale: focus === i ? 1.05 : 1 }}
              transition={{ pathLength: { duration: 1, ease: IN_OUT, delay: 0.3 + i * 0.12 }, rotate: { duration: 1, ease: IN_OUT, delay: 0.3 + i * 0.12 }, default: { duration: 0.4, ease: CALM } }}
              style={{ originX: '50%', originY: '50%' }}
            />
          ))}
        </svg>
        <div className="mb-donut-mid">
          <b><Count value={parts[k] ? (parts[k].value / total) * 100 : 0} format={(n) => `${Math.round(n)}%`} duration={0.5} /></b>
          <small>{parts[k]?.label}</small>
        </div>
      </div>
      <ul className="mb-donut-list">
        {parts.map((p, i) => (
          <li key={p.label}>
            <button
              type="button"
              aria-pressed={focus === i}
              className={focus >= 0 && focus !== i ? 'dim' : ''}
              onPointerEnter={() => setFocus(i)} onPointerLeave={() => setFocus(-1)}
              onFocus={() => setFocus(i)} onBlur={() => setFocus(-1)}
              onClick={() => setFocus((f) => (f === i ? -1 : i))}
            >
              <i style={{ background: p.color }} />
              <span>{p.label}</span>
              <b><Count value={p.value} format={format} duration={1} delay={0.3} /></b>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A grid of days coloured by how much got done, with a tooltip on touch. */
export function Heatmap({ rows, cols, cell, tip, label }: {
  rows: string[]; cols: string[]; cell: (r: number, c: number) => number | null; tip: (r: number, c: number) => string; label: string;
}) {
  const [hot, setHot] = useState<{ r: number; c: number } | null>(null);
  const id = useId();
  const level = (v: number | null) => (v === null ? -1 : v <= 0 ? 0 : Math.max(1, Math.ceil(v * 4)));
  return (
    <div className="mb-heat" role="group" aria-label={label} onPointerLeave={() => setHot(null)}>
      <div className="mb-heat-grid" style={{ gridTemplateColumns: `52px repeat(${cols.length}, minmax(0, 1fr))` }}>
        <span />
        {cols.map((c) => <span key={c} className="mb-heat-col">{c}</span>)}
        {rows.map((rl, r) => (
          <div key={rl} className="mb-heat-rowwrap">
            <span className="mb-heat-row">{rl}</span>
            {cols.map((_, c) => {
              const lv = level(cell(r, c));
              const on = hot?.r === r && hot.c === c;
              return (
                <motion.button
                  key={c}
                  type="button"
                  aria-label={tip(r, c)}
                  aria-describedby={on ? id : undefined}
                  className={`mb-heat-cell l${lv}${on ? ' on' : ''}`}
                  onPointerEnter={() => setHot({ r, c })}
                  onFocus={() => setHot({ r, c })}
                  onClick={() => setHot({ r, c })}
                  initial={{ scale: 0.3, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.6, ease: CALM, delay: 0.3 + (r * cols.length + c) * 0.02 }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.p key={hot ? `${hot.r}-${hot.c}` : 'none'} id={id} className="mb-heat-tip" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
          {hot ? tip(hot.r, hot.c) : 'Touch a day to see it.'}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

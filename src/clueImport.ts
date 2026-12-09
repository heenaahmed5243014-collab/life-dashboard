// Reads a Clue data export and pulls out period days (with flow where Clue saved it).
// Clue's export format has changed over the years (".cluedata" backups, JSON downloads, CSV),
// so this doesn't rely on exact field names: it looks for records with a date and a
// period / bleeding / menstruation value, and reads the flow words inside them.
import type { Day } from './dates';
import type { Flow } from './types';

export interface ImportRow { day: Day; flow: Flow | null }

const DATE = /(\d{4})-(\d{2})-(\d{2})/;
const PERIOD = /period|bleed|menstru|flow|spotting/i;
const NOT_PERIOD = /predict|forecast|reminder|pms|fertile|ovulat|birth[_ ]?control|\bpill\b/i;

function flowOf(text: string): Flow | null | undefined {
  const t = text.toLowerCase();
  if (/spotting/.test(t)) return 'spotting';
  if (/heavy|super/.test(t)) return 'heavy';
  if (/medium|moderate|normal/.test(t)) return 'medium';
  if (/light/.test(t)) return 'light';
  if (PERIOD.test(t)) return null; // a period day, flow not given
  return undefined; // not a period record
}

/** The calendar day in the UK. A timestamp like 2026-06-21T23:00:00Z is 22 June here. */
function localDay(v: string): Day | null {
  const m = v.match(DATE);
  if (!m) return null;
  if (/T\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/.test(v.trim())) {
    const t = Date.parse(v.trim());
    if (!Number.isNaN(t)) return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
  }
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function dateOf(o: Record<string, unknown>): Day | null {
  for (const k of ['day', 'date', 'Day', 'Date', 'start', 'startDate', 'start_date', 'timestamp', 'time', 'created_at']) {
    const v = o[k];
    if (typeof v === 'string') { const d = localDay(v); if (d) return d; }
  }
  return null;
}

/** Walks any JSON shape and collects period days. */
function fromJson(root: unknown): ImportRow[] {
  const out: ImportRow[] = [];
  const walk = (node: unknown, inheritedDay: Day | null) => {
    if (Array.isArray(node)) { node.forEach((n) => walk(n, inheritedDay)); return; }
    if (!node || typeof node !== 'object') return;
    const o = node as Record<string, unknown>;
    const day = dateOf(o) ?? inheritedDay;
    if (day) {
      // Check each field on its own, so a PMS, pill or ovulation entry on the same day doesn't hide the period.
      const fields = Object.entries(o)
        .filter(([k, v]) => !/^(day|date|start|startdate|start_date|timestamp|time|created_at|id)$/i.test(k) && v !== null && v !== false && v !== '' && !(Array.isArray(v) && v.length === 0))
        .map(([k, v]) => ({ k, text: `${k} ${typeof v === 'object' ? JSON.stringify(v) : String(v)}` }));
      const period = fields.filter((f) => PERIOD.test(f.text) && !NOT_PERIOD.test(f.text));
      if (period.length) {
        // Flow can sit in the period field itself or in a separate value / option field.
        const extra = fields.filter((f) => /^(value|values|option|options|intensity|amount|level|selected)$/i.test(f.k));
        const f = flowOf([...period, ...extra].map((x) => x.text).join(' '));
        if (f !== undefined) out.push({ day, flow: f });
      }
    }
    for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, day);
  };
  walk(root, null);
  return out;
}

/** CSV or plain text: any line with a date and a period word, or (for pasted lists) just dates. */
function fromText(text: string, datesOnly: boolean): ImportRow[] {
  const out: ImportRow[] = [];
  for (const line of text.split(/\r?\n/)) {
    for (const m of line.matchAll(new RegExp(DATE, 'g'))) {
      const day = `${m[1]}-${m[2]}-${m[3]}`;
      if (datesOnly) { out.push({ day, flow: null }); continue; }
      const rest = line.replace(m[0], '');
      if (NOT_PERIOD.test(rest)) continue;
      const f = flowOf(rest);
      if (f !== undefined) out.push({ day, flow: f });
    }
  }
  return out;
}

/** Merges duplicates (keeps the heaviest flow) and drops impossible dates. */
function tidy(rows: ImportRow[]): ImportRow[] {
  const rank: Record<string, number> = { spotting: 1, light: 2, medium: 3, heavy: 4 };
  const by = new Map<Day, ImportRow>();
  const max = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  for (const r of rows) {
    if (r.day < '2000-01-01' || r.day > max || Number.isNaN(Date.parse(r.day))) continue;
    const old = by.get(r.day);
    if (!old || (rank[r.flow ?? ''] ?? 0) > (rank[old.flow ?? ''] ?? 0)) by.set(r.day, r);
  }
  return [...by.values()].sort((a, b) => a.day.localeCompare(b.day));
}

export function readClueExport(text: string): ImportRow[] {
  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try { return tidy(fromJson(JSON.parse(trimmed))); } catch { /* not JSON after all */ }
  }
  return tidy(fromText(trimmed, false));
}

/** A pasted list of period dates, one per line or comma-separated (2026-11-06 style). */
export function readDateList(text: string): ImportRow[] {
  return tidy(fromText(text, true));
}

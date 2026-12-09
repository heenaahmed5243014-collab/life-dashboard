// Where data is saved. The real app uses Supabase.
// "Demo mode" (add ?demo to the address) keeps everything in memory so the
// screens can be tried before Supabase is connected. Nothing is saved in demo mode.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_DOMAINS, REMOVED_DOMAINS, type Account, type Affirmation, type Lead, type WeightReward, type Budget, type Spend, type Balance, type Bill, type Domain, type Routine, type IncomeSettings, type Payslip, type SavingsGoal, type StepDay, type WaterDay, type PeriodDay, type CycleLog, type Flow, type StepCheckin, type ProgressPhoto, type SmmTask, type EmailItem, type Client, type ContentPost, type Subcategory, type Task, type Tick, type Weight } from './types';
import { addDays, today, type Day } from './dates';
import { TICK_HISTORY_DAYS } from './routines';

export interface Snapshot {
  domains: Domain[];
  tasks: Task[];
  routines: Routine[];
  ticks: Tick[];
  subcategories: Subcategory[];
  accounts: Account[];
  balances: Balance[];
  weights: Weight[];
  income: IncomeSettings | null;
  payslips: Payslip[];
  bills: Bill[];
  steps?: StepDay[];
  goals?: SavingsGoal[];
  noSpend?: Day[];
  /** False until database update 9 (steps, goals, no-spend days) has been run. */
  healthReady?: boolean;
  affirmations?: Affirmation[];
  /** True once database update 12 (repeat, gym sessions, interest rate, emoji) has been run. */
  db12?: boolean;
  rewards?: WeightReward[];
  /** False until database update 13 (weight rewards) has been run. */
  rewardsReady?: boolean;
  budgets?: Budget[];
  spends?: Spend[];
  /** False until database update 15 (budgets) has been run. */
  budgetReady?: boolean;
  periods?: PeriodDay[];
  /** False until database update 20 (cycle) has been run. */
  periodsReady?: boolean;
  cycleLogs?: CycleLog[];
  /** False until database update 21 (cycle log) has been run. */
  cycleLogReady?: boolean;
  water?: WaterDay[];
  /** False until database update 16 (water) has been run. */
  waterReady?: boolean;
  /** False until database update 10 has been run. */
  affirmReady?: boolean;
  leads?: Lead[];
  stepCheckins?: StepCheckin[];
  photos?: ProgressPhoto[];
  /** True once database update 17 (my journey, gym minutes, step check-ins, cancel dates) has been run. */
  db17?: boolean;
  smm?: SmmTask[];
  emails?: EmailItem[];
  /** False until database update 18 (social media jobs, email tracker) has been run. */
  smmReady?: boolean;
  clients?: Client[];
  posts?: ContentPost[];
}

export interface Backend {
  load(now: Day): Promise<Snapshot>;
  insertTask(t: Task): Promise<void>;
  updateTask(id: string, changes: Partial<Task>): Promise<void>;
  insertRoutine(r: Routine): Promise<void>;
  updateRoutine(id: string, changes: Partial<Routine>): Promise<void>;
  /** count 0 removes the tick for that day. */
  /** session: gym only, what was trained (e.g. "Legs"). Left out when not given. */
  setTick(routineId: string, day: Day, count: number, session?: string | null): Promise<void>;
  insertDomain(d: Domain): Promise<void>;
  insertSubcategory(s: Subcategory): Promise<void>;
  updateSubcategory(id: string, changes: Partial<Subcategory>): Promise<void>;
  deleteSubcategory(id: string): Promise<void>;
  insertAccount(a: Account): Promise<void>;
  updateAccount(id: string, changes: Partial<Account>): Promise<void>;
  setBalance(b: Balance): Promise<void>;
  setWeight(w: Weight): Promise<void>;
  setIncome(i: IncomeSettings): Promise<void>;
  addPayslip(p: Payslip): Promise<void>;
  deletePayslip(id: string): Promise<void>;
  insertBill(b: Bill): Promise<void>;
  updateBill(id: string, changes: Partial<Bill>): Promise<void>;
  deleteBill(id: string): Promise<void>;
  setSteps(s: StepDay): Promise<void>;
  setWater(w: WaterDay): Promise<void>;
  setPeriodDay(day: Day, on: boolean): Promise<void>;
  setCycleLog(log: CycleLog): Promise<void>;
  deleteCycleLog(day: Day): Promise<void>;
  /** Bulk import (e.g. from a Clue export). Never overwrites days already logged. */
  importCycle(rows: { day: Day; flow: Flow | null }[], replace?: boolean): Promise<void>;
  insertGoal(g: SavingsGoal): Promise<void>;
  updateGoal(id: string, changes: Partial<SavingsGoal>): Promise<void>;
  deleteGoal(id: string): Promise<void>;
  setNoSpend(day: Day, on: boolean): Promise<void>;
  /** The private code the iPhone Shortcut uses to send steps. `fresh` makes a new one. */
  stepLink(fresh: boolean): Promise<string | null>;
  insertAffirmation(a: Affirmation): Promise<void>;
  deleteAffirmation(id: string): Promise<void>;
  insertLead(l: Lead): Promise<void>;
  updateLead(id: string, changes: Partial<Lead>): Promise<void>;
  deleteLead(id: string): Promise<void>;
  insertReward(r: WeightReward): Promise<void>;
  updateReward(id: string, changes: Partial<WeightReward>): Promise<void>;
  deleteReward(id: string): Promise<void>;
  insertSpends(s: Spend[]): Promise<void>;
  updateSpend(id: string, changes: Partial<Spend>): Promise<void>;
  deleteSpend(id: string): Promise<void>;
  upsertBudget(b: Budget): Promise<void>;
  deleteBudget(id: string): Promise<void>;
  /** Saves a QR screenshot privately and returns where it's stored. */
  uploadQr(taskId: string, file: File): Promise<string>;
  /** A short-lived link to show a stored QR screenshot. */
  qrUrl(path: string): Promise<string>;
  removeQr(path: string): Promise<void>;
  /** Gym: how long the session lasted (update 17). */
  setTickMinutes(routineId: string, day: Day, minutes: number | null): Promise<void>;
  insertSmm(t: SmmTask): Promise<void>;
  updateSmm(id: string, changes: Partial<SmmTask>): Promise<void>;
  deleteSmm(id: string): Promise<void>;
  insertEmail(e: EmailItem): Promise<void>;
  updateEmail(id: string, changes: Partial<EmailItem>): Promise<void>;
  deleteEmail(id: string): Promise<void>;
  /** Content tab (update 18): clients you onboard, planned posts, and their pictures. */
  insertClient(c: Client): Promise<void>;
  updateClient(id: string, changes: Partial<Client>): Promise<void>;
  deleteClient(id: string): Promise<void>;
  insertPost(p: ContentPost): Promise<void>;
  updatePost(id: string, changes: Partial<ContentPost>): Promise<void>;
  deletePost(p: ContentPost): Promise<void>;
  uploadContent(file: Blob): Promise<string>;
  contentUrl(path: string): Promise<string>;
  removeContent(path: string): Promise<void>;
  /** Progress photos (update 17): stored privately. */
  uploadProgress(file: Blob): Promise<string>;
  insertPhoto(p: ProgressPhoto): Promise<void>;
  deletePhoto(p: ProgressPhoto): Promise<void>;
  photoUrl(path: string): Promise<string>;
  /** Offline support: keep a copy of the list on the phone. */
  saveSnapshot?(s: Snapshot): void;
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined;

export const isConfigured = Boolean(url && key);
export const isDemo = new URLSearchParams(location.search).has('demo');

export const supabase: SupabaseClient | null = isConfigured && !isDemo ? createClient(url!, key!) : null;

const check = <T,>(res: { error: { message: string } | null; data?: unknown }) => {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
};

/** Tasks closed more than this many days ago aren't loaded (they stay in the database). */
const RECENT_DAYS = 14;

export function supabaseBackend(sb: SupabaseClient): Backend {
  // Income is loaded separately so the rest of the app still opens if its tables aren't set up yet.
  const loadExtras = async (): Promise<{ bills: Bill[]; waiting: Task[] }> => {
    const [bills, waiting] = await Promise.all([
      sb.from('bills').select('*').order('created_at'),
      sb.from('tasks').select('*').eq('refund_status', 'waiting'),
    ]);
    const net = (e: { message: string } | null) => e && /fetch|network|load failed/i.test(e.message);
    if (net(bills.error) || net(waiting.error)) throw new Error((bills.error ?? waiting.error)!.message);
    return {
      bills: bills.error ? [] : (bills.data as (Bill & { user_id?: string })[]).map(({ user_id: _u, ...b }) => ({ ...b, amount: Number(b.amount) })),
      waiting: waiting.error ? [] : (waiting.data as Task[]),
    };
  };
  // Steps, savings goals and no-spend days (update 9). Missing tables just mean empty lists.
  const loadHealthMoney = async (now: Day): Promise<{ steps: StepDay[]; goals: SavingsGoal[]; noSpend: Day[]; healthReady: boolean }> => {
    const [steps, goals, ns] = await Promise.all([
      sb.from('steps').select('day, count, source').gte('day', addDays(now, -120)).order('day'),
      sb.from('savings_goals').select('id, name, target, months, account_id, sort').order('sort'),
      sb.from('no_spend_days').select('day').gte('day', addDays(now, -120)),
    ]);
    const net = (e: { message: string } | null) => e && /fetch|network|load failed/i.test(e.message);
    const err = steps.error ?? goals.error ?? ns.error;
    if (net(err)) throw new Error(err!.message);
    return {
      steps: steps.error ? [] : (steps.data as StepDay[]).map((s) => ({ ...s, count: Number(s.count) })),
      goals: goals.error ? [] : (goals.data as SavingsGoal[]).map((g) => ({ ...g, target: g.target === null ? null : Number(g.target) })),
      noSpend: ns.error ? [] : (ns.data as { day: Day }[]).map((x) => x.day),
      healthReady: !err,
    };
  };
  // Update 10: your affirmations, plus the outreach pipeline. Missing tables just mean "not set up yet".
  const loadAffirmations = async (): Promise<{ affirmations: Affirmation[]; affirmReady: boolean; leads: Lead[] }> => {
    const [res, leads] = await Promise.all([
      sb.from('affirmations').select('id, text, created_at').order('created_at'),
      sb.from('leads').select('id, domain_id, name, biz, channel, stage, follow_up, notes, created_at, updated_at').order('created_at'),
    ]);
    const err = res.error ?? leads.error;
    if (err) {
      if (/fetch|network|load failed/i.test(err.message)) throw new Error(err.message);
      return { affirmations: [], affirmReady: false, leads: [] };
    }
    return { affirmations: res.data as Affirmation[], affirmReady: true, leads: leads.data as Lead[] };
  };
  const loadRewards = async (): Promise<{ rewards: WeightReward[]; rewardsReady: boolean }> => {
    const res = await sb.from('weight_rewards').select('id, kg, target_lb, title, emoji, unlocked_on, claimed_on').order('kg');
    if (res.error) {
      if (/fetch|network|load failed/i.test(res.error.message)) throw new Error(res.error.message);
      return { rewards: [], rewardsReady: false };
    }
    return { rewards: (res.data as WeightReward[]).map((r) => ({ ...r, kg: Number(r.kg), target_lb: Number(r.target_lb) })), rewardsReady: true };
  };
  const loadBudget = async (now: Day): Promise<{ budgets: Budget[]; spends: Spend[]; budgetReady: boolean }> => {
    const [b, s] = await Promise.all([
      sb.from('budgets').select('id, key, name, emoji, amount, sort').order('sort'),
      sb.from('spends').select('id, day, amount, category, note, source, import_key').gte('day', addDays(now, -400)).order('day'),
    ]);
    const err = b.error ?? s.error;
    if (err) {
      if (/fetch|network|load failed/i.test(err.message)) throw new Error(err.message);
      return { budgets: [], spends: [], budgetReady: false };
    }
    return {
      budgets: (b.data as Budget[]).map((x) => ({ ...x, amount: Number(x.amount) })),
      spends: (s.data as Spend[]).map((x) => ({ ...x, amount: Number(x.amount) })),
      budgetReady: true,
    };
  };
  const loadWater = async (now: Day): Promise<{ water: WaterDay[]; waterReady: boolean }> => {
    const res = await sb.from('water').select('day, ml').gte('day', addDays(now, -120)).order('day');
    if (res.error) {
      if (/fetch|network|load failed/i.test(res.error.message)) throw new Error(res.error.message);
      return { water: [], waterReady: false };
    }
    return { water: (res.data as WaterDay[]).map((w) => ({ ...w, ml: Number(w.ml) })), waterReady: true };
  };
  const loadPeriods = async (now: Day): Promise<{ periods: PeriodDay[]; periodsReady: boolean; cycleLogs?: CycleLog[]; cycleLogReady?: boolean }> => {
    const res = await sb.from('period_days').select('day, source').gte('day', addDays(now, -800)).order('day');
    if (res.error) {
      if (/fetch|network|load failed/i.test(res.error.message)) throw new Error(res.error.message);
      return { periods: [], periodsReady: false };
    }
    const logs = await sb.from('cycle_logs').select('day, flow, symptoms, note').gte('day', addDays(now, -800)).order('day');
    return {
      periods: res.data as PeriodDay[], periodsReady: true,
      cycleLogs: logs.error ? [] : (logs.data as CycleLog[]).map((l) => ({ ...l, symptoms: l.symptoms ?? [], note: l.note ?? '' })),
      cycleLogReady: !logs.error,
    };
  };
  // Update 17: extra columns and tables. Missing ones just mean "not set up yet".
  const loadDb17 = async (now: Day) => {
    const [ck, ph, wx, tx, bx] = await Promise.all([
      sb.from('step_checkins').select('day, part, count').gte('day', addDays(now, -60)),
      sb.from('progress_photos').select('id, day, path').order('day'),
      sb.from('weights').select('day, body_fat, muscle').gte('day', addDays(now, -180)),
      sb.from('routine_ticks').select('routine_id, day, minutes').not('minutes', 'is', null),
      sb.from('bills').select('id, cancel_by').not('cancel_by', 'is', null),
    ]);
    const err = ck.error ?? ph.error ?? wx.error ?? tx.error ?? bx.error;
    if (err) {
      if (/fetch|network|load failed/i.test(err.message)) throw new Error(err.message);
      return null;
    }
    return {
      stepCheckins: (ck.data as StepCheckin[]).map((c) => ({ ...c, count: Number(c.count) })),
      photos: ph.data as ProgressPhoto[],
      body: new Map((wx.data as { day: Day; body_fat: number | null; muscle: number | null }[]).map((w) => [w.day, w])),
      minutes: new Map((tx.data as { routine_id: string; day: Day; minutes: number }[]).map((t) => [t.routine_id + '|' + t.day, Number(t.minutes)])),
      cancels: new Map((bx.data as { id: string; cancel_by: Day }[]).map((b) => [b.id, b.cancel_by])),
    };
  };
  const loadSmm = async (): Promise<{ smm: SmmTask[]; emails: EmailItem[]; clients: Client[]; posts: ContentPost[]; smmReady: boolean }> => {
    const [a, b, c, p] = await Promise.all([
      sb.from('smm_tasks').select('id, client, title, platform, brief, due, agent, status, output, created_at').order('created_at'),
      sb.from('email_items').select('id, sender, subject, kind, summary, next_step, due, status, created_at').neq('status', 'done').order('created_at'),
      sb.from('clients').select('id, name, handle, color, checklist, notes, archived, created_at').order('created_at'),
      sb.from('content_posts').select('id, client_id, day, time, platform, kind, caption, status, image_path, created_at').order('day'),
    ]);
    const err = a.error ?? b.error ?? c.error ?? p.error;
    if (err) {
      if (/fetch|network|load failed/i.test(err.message)) throw new Error(err.message);
      return { smm: [], emails: [], clients: [], posts: [], smmReady: false };
    }
    return { smm: a.data as SmmTask[], emails: b.data as EmailItem[], clients: c.data as Client[], posts: p.data as ContentPost[], smmReady: true };
  };
  const loadIncome = async (): Promise<{ income: IncomeSettings | null; payslips: Payslip[] }> => {
    const [inc, slips] = await Promise.all([
      sb.from('income_settings').select('*').maybeSingle(),
      sb.from('payslips').select('id, paid_on, gross, net').order('paid_on', { ascending: false }).limit(24),
    ]);
    if (inc.error || slips.error) {
      const msg = (inc.error ?? slips.error)!.message;
      if (/fetch|network|load failed/i.test(msg)) throw new Error(msg);
      return { income: null, payslips: [] }; // tables missing: Income tab will ask for the update
    }
    const i = inc.data as IncomeSettings | null;
    return {
      income: i ? { daily_rate: Number(i.daily_rate), work_days: i.work_days, daily_travel: Number(i.daily_travel ?? 0) } : null,
      payslips: (slips.data as Payslip[]).map((p) => ({ ...p, gross: Number(p.gross), net: Number(p.net) })),
    };
  };
  return {
    async load(now) {
      let domains = check<Domain[]>(await sb.from('domains').select('*').order('sort'));
      if (domains.length === 0) {
        // First sign-in: create the five domains plus Inbox.
        check(await sb.from('domains').upsert(DEFAULT_DOMAINS, { onConflict: 'user_id,name', ignoreDuplicates: true }));
        domains = check<Domain[]>(await sb.from('domains').select('*').order('sort'));
      }
      // Retire removed domains: move their items, then delete the domain. Nothing is lost.
      const retired = domains.filter((d) => REMOVED_DOMAINS.includes(d.name));
      const inbox = domains.find((d) => d.is_inbox);
      const home = domains.find((d) => d.name === 'Personal & home') ?? inbox;
      if (retired.length && inbox && home) {
        for (const d of retired) {
          check(await sb.from('tasks').update({ domain_id: inbox.id }).eq('domain_id', d.id));
          check(await sb.from('routines').update({ domain_id: home.id }).eq('domain_id', d.id));
          check(await sb.from('domains').delete().eq('id', d.id));
        }
        domains = domains.filter((d) => !REMOVED_DOMAINS.includes(d.name));
      }
      // Keep the built-in domains on the current colour palette.
      const stale = domains.filter((d) => {
        const def = DEFAULT_DOMAINS.find((x) => x.name === d.name);
        return def && def.color.toLowerCase() !== d.color.toLowerCase();
      });
      if (stale.length) {
        await Promise.all(stale.map((d) => sb.from('domains').update({ color: DEFAULT_DOMAINS.find((x) => x.name === d.name)!.color }).eq('id', d.id)));
        domains = domains.map((d) => ({ ...d, color: DEFAULT_DOMAINS.find((x) => x.name === d.name)?.color ?? d.color }));
      }
      const since = new Date(addDays(now, -RECENT_DAYS)).toISOString();
      const [open, closed, routines, ticks, subcategories, accounts, balances, weights] = await Promise.all([
        sb.from('tasks').select('*').eq('status', 'open'),
        sb.from('tasks').select('*').neq('status', 'open').gte('closed_at', since),
        sb.from('routines').select('*').eq('active', true).order('created_at'),
        sb.from('routine_ticks').select('*').gte('day', addDays(now, -TICK_HISTORY_DAYS)).limit(5000),
        sb.from('subcategories').select('id, domain_id, name, note, sort').order('sort'),
        sb.from('accounts').select('*').order('sort'),
        sb.from('balances').select('*').gte('month', addDays(now, -260)),
        sb.from('weights').select('day, lb').gte('day', addDays(now, -180)).order('day'),
      ]);
      const extras = await loadExtras();
      const loaded = [...check<Task[]>(open), ...check<Task[]>(closed)];
      const seen = new Set(loaded.map((t) => t.id));
      const tasks = [...loaded, ...extras.waiting.filter((t) => !seen.has(t.id))].map((t) => ({
        ...t,
        refund_amount: t.refund_amount === null || t.refund_amount === undefined ? null : Number(t.refund_amount),
      }));
      const snap: Snapshot = {
        domains,
        bills: extras.bills,
        tasks,
        db12: loaded.length === 0 ? false : 'repeat' in loaded[0],
        routines: check<Routine[]>(routines),
        ticks: check<(Tick & { user_id?: string; created_at?: string })[]>(ticks).map(({ user_id: _u, created_at: _c, ...t }) => t),
        subcategories: check<Subcategory[]>(subcategories),
        accounts: check<Account[]>(accounts).map((a) => ({ ...a, daily_growth: Number(a.daily_growth ?? 0) })),
        balances: check<(Balance & { user_id?: string })[]>(balances).map(({ user_id: _u, ...b }) => ({ ...b, amount: Number(b.amount) })),
        weights: check<Weight[]>(weights).map((w) => ({ ...w, lb: Number(w.lb) })),
        ...(await loadIncome()),
        ...(await loadHealthMoney(now)),
        ...(await loadAffirmations()),
        ...(await loadRewards()),
        ...(await loadBudget(now)),
        ...(await loadWater(now)),
        ...(await loadPeriods(now)),
        ...(await loadSmm()),
      };
      const x = await loadDb17(now);
      if (!x) return { ...snap, db17: false };
      const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
      return {
        ...snap,
        db17: true,
        stepCheckins: x.stepCheckins,
        photos: x.photos,
        weights: snap.weights.map((w) => { const b = x.body.get(w.day); return b ? { ...w, body_fat: num(b.body_fat), muscle: num(b.muscle) } : w; }),
        ticks: snap.ticks.map((t) => ({ ...t, minutes: x.minutes.get(t.routine_id + '|' + t.day) ?? null })),
        bills: (snap.bills ?? []).map((b) => ({ ...b, cancel_by: x.cancels.get(b.id) ?? null })),
      };
    },
    async insertTask(t) {
      check(await sb.from('tasks').insert(t));
    },
    async updateTask(id, changes) {
      check(await sb.from('tasks').update(changes).eq('id', id));
    },
    async insertRoutine(r) {
      check(await sb.from('routines').insert(r));
    },
    async updateRoutine(id, changes) {
      check(await sb.from('routines').update(changes).eq('id', id));
    },
    async setTick(routineId, day, count, session) {
      if (count <= 0) check(await sb.from('routine_ticks').delete().eq('routine_id', routineId).eq('day', day));
      else check(await sb.from('routine_ticks').upsert({ routine_id: routineId, day, count, ...(session !== undefined ? { session } : {}) }, { onConflict: 'routine_id,day' }));
    },
    async insertDomain(d) {
      check(await sb.from('domains').insert(d));
    },
    async insertSubcategory(x) {
      check(await sb.from('subcategories').insert(x));
    },
    async updateSubcategory(id, changes) {
      check(await sb.from('subcategories').update(changes).eq('id', id));
    },
    async deleteSubcategory(id) {
      check(await sb.from('subcategories').delete().eq('id', id));
    },
    async insertAccount(a) {
      check(await sb.from('accounts').insert(a));
    },
    async updateAccount(id, changes) {
      check(await sb.from('accounts').update(changes).eq('id', id));
    },
    async setBalance(b) {
      check(await sb.from('balances').upsert(b, { onConflict: 'account_id,month' }));
    },
    async setWeight(w) {
      check(await sb.from('weights').upsert(w, { onConflict: 'user_id,day' }));
    },
    async setIncome(i) {
      check(await sb.from('income_settings').upsert({ ...i, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }));
    },
    async addPayslip(p) {
      check(await sb.from('payslips').upsert(p, { onConflict: 'user_id,paid_on' }));
    },
    async deletePayslip(id) {
      check(await sb.from('payslips').delete().eq('id', id));
    },
    async insertBill(b) {
      check(await sb.from('bills').insert(b));
    },
    async updateBill(id, changes) {
      check(await sb.from('bills').update(changes).eq('id', id));
    },
    async deleteBill(id) {
      check(await sb.from('bills').delete().eq('id', id));
    },
    async setPeriodDay(day, on) {
      if (on) check(await sb.from('period_days').upsert({ day, source: 'manual' }, { onConflict: 'user_id,day', ignoreDuplicates: true }));
      else check(await sb.from('period_days').delete().eq('day', day));
    },
    async setCycleLog(l) {
      check(await sb.from('cycle_logs').upsert({ day: l.day, flow: l.flow, symptoms: l.symptoms, note: l.note, updated_at: new Date().toISOString() }, { onConflict: 'user_id,day' }));
    },
    async deleteCycleLog(day) {
      check(await sb.from('cycle_logs').delete().eq('day', day));
    },
    async importCycle(rows, replace) {
      if (replace) {
        // Undo the earlier Clue import: its period days, and flow-only logs (no symptoms or note).
        check(await sb.from('period_days').delete().eq('source', 'clue'));
        check(await sb.from('cycle_logs').delete().eq('note', '').eq('symptoms', '{}'));
      }
      for (let i = 0; i < rows.length; i += 500) {
        const part = rows.slice(i, i + 500);
        check(await sb.from('period_days').upsert(part.filter((r) => r.flow !== 'spotting').map((r) => ({ day: r.day, source: 'clue' })), { onConflict: 'user_id,day', ignoreDuplicates: true }));
        const flows = part.filter((r) => r.flow);
        if (flows.length) check(await sb.from('cycle_logs').upsert(flows.map((r) => ({ day: r.day, flow: r.flow })), { onConflict: 'user_id,day', ignoreDuplicates: true }));
      }
    },
    async setWater(w) {
      check(await sb.from('water').upsert({ day: w.day, ml: w.ml, updated_at: new Date().toISOString() }, { onConflict: 'user_id,day' }));
    },
    async setSteps(s) {
      check(await sb.from('steps').upsert({ day: s.day, count: s.count, source: 'manual', updated_at: new Date().toISOString() }, { onConflict: 'user_id,day' }));
    },
    async insertGoal(g) {
      check(await sb.from('savings_goals').insert(g));
    },
    async updateGoal(id, changes) {
      check(await sb.from('savings_goals').update(changes).eq('id', id));
    },
    async deleteGoal(id) {
      check(await sb.from('savings_goals').delete().eq('id', id));
    },
    async setNoSpend(day, on) {
      if (on) check(await sb.from('no_spend_days').upsert({ day }, { onConflict: 'user_id,day', ignoreDuplicates: true }));
      else check(await sb.from('no_spend_days').delete().eq('day', day));
    },
    async stepLink(fresh) {
      if (!fresh) {
        const res = await sb.from('step_links').select('token').maybeSingle();
        const row = check<{ token: string } | null>(res);
        if (row) return row.token;
      }
      return check<string>(await sb.rpc('new_step_link'));
    },
    async insertAffirmation(a) {
      check(await sb.from('affirmations').insert({ id: a.id, text: a.text }));
    },
    async deleteAffirmation(id) {
      check(await sb.from('affirmations').delete().eq('id', id));
    },
    async insertSpends(list) {
      check(await sb.from('spends').upsert(list, { onConflict: 'id', ignoreDuplicates: true }));
    },
    async updateSpend(id, changes) {
      check(await sb.from('spends').update(changes).eq('id', id));
    },
    async deleteSpend(id) {
      check(await sb.from('spends').delete().eq('id', id));
    },
    async upsertBudget(b) {
      check(await sb.from('budgets').upsert(b, { onConflict: 'id' }));
    },
    async deleteBudget(id) {
      check(await sb.from('budgets').delete().eq('id', id));
    },
    async insertReward(r) {
      check(await sb.from('weight_rewards').insert(r));
    },
    async updateReward(id, changes) {
      check(await sb.from('weight_rewards').update(changes).eq('id', id));
    },
    async deleteReward(id) {
      check(await sb.from('weight_rewards').delete().eq('id', id));
    },
    async insertLead(l) {
      check(await sb.from('leads').insert(l));
    },
    async updateLead(id, changes) {
      check(await sb.from('leads').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', id));
    },
    async deleteLead(id) {
      check(await sb.from('leads').delete().eq('id', id));
    },
    async uploadQr(taskId, file) {
      const { data } = await sb.auth.getUser();
      if (!data.user) throw new Error('Not signed in');
      const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
      const path = `${data.user.id}/${taskId}-${Date.now()}.${ext}`;
      check(await sb.storage.from('qr').upload(path, file, { contentType: file.type || 'image/png', upsert: false }));
      return path;
    },
    async qrUrl(path) {
      const res = await sb.storage.from('qr').createSignedUrl(path, 3600);
      return check<{ signedUrl: string }>(res).signedUrl;
    },
    async removeQr(path) {
      check(await sb.storage.from('qr').remove([path]));
    },
    async insertSmm(t) { const { created_at: _c, ...row } = t; check(await sb.from('smm_tasks').insert(row)); },
    async updateSmm(id, changes) { check(await sb.from('smm_tasks').update(changes).eq('id', id)); },
    async deleteSmm(id) { check(await sb.from('smm_tasks').delete().eq('id', id)); },
    async insertEmail(e) { check(await sb.from('email_items').insert(e)); },
    async updateEmail(id, changes) { check(await sb.from('email_items').update(changes).eq('id', id)); },
    async deleteEmail(id) { check(await sb.from('email_items').delete().eq('id', id)); },
    async insertClient(c) { const { created_at: _c, ...row } = c; check(await sb.from('clients').insert(row)); },
    async updateClient(id, changes) { check(await sb.from('clients').update(changes).eq('id', id)); },
    async deleteClient(id) {
      const pics = await sb.from('content_posts').select('image_path').eq('client_id', id).not('image_path', 'is', null);
      check(await sb.from('clients').delete().eq('id', id));
      const paths = ((pics.data ?? []) as { image_path: string }[]).map((r) => r.image_path);
      if (paths.length) await sb.storage.from('content').remove(paths);
    },
    async insertPost(p) { const { created_at: _c, ...row } = p; check(await sb.from('content_posts').insert(row)); },
    async updatePost(id, changes) { check(await sb.from('content_posts').update(changes).eq('id', id)); },
    async deletePost(p) {
      check(await sb.from('content_posts').delete().eq('id', p.id));
      if (p.image_path) await sb.storage.from('content').remove([p.image_path]);
    },
    async uploadContent(file) {
      const { data } = await sb.auth.getUser();
      if (!data.user) throw new Error('Not signed in');
      const path = `${data.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      check(await sb.storage.from('content').upload(path, file, { contentType: 'image/jpeg', upsert: false }));
      return path;
    },
    async removeContent(path) { await sb.storage.from('content').remove([path]); },
    async contentUrl(path) {
      const res = await sb.storage.from('content').createSignedUrl(path, 3600);
      return check<{ signedUrl: string }>(res).signedUrl;
    },
    async setTickMinutes(routineId, day, minutes) {
      check(await sb.from('routine_ticks').update({ minutes }).eq('routine_id', routineId).eq('day', day));
    },
    async uploadProgress(file) {
      const { data } = await sb.auth.getUser();
      if (!data.user) throw new Error('Not signed in');
      const path = `${data.user.id}/${today()}-${Date.now()}.jpg`;
      check(await sb.storage.from('progress').upload(path, file, { contentType: 'image/jpeg', upsert: false }));
      return path;
    },
    async insertPhoto(p) {
      check(await sb.from('progress_photos').insert(p));
    },
    async deletePhoto(p) {
      check(await sb.from('progress_photos').delete().eq('id', p.id));
      await sb.storage.from('progress').remove([p.path]);
    },
    async photoUrl(path) {
      const res = await sb.storage.from('progress').createSignedUrl(path, 3600);
      return check<{ signedUrl: string }>(res).signedUrl;
    },
  };
}

/** In-memory sample data that matches the design mock-ups. */
export function demoBackend(): Backend {
  const now = today();
  const domains: Domain[] = DEFAULT_DOMAINS.map((d, i) => ({ ...d, id: `d${i}` }));
  const id = (name: string) => domains.find((d) => d.short_name === name)!.id;
  const stamp = new Date().toISOString();
  const task = (title: string, dom: string, due: Day | null, extra: Partial<Task> = {}): Task => ({
    id: crypto.randomUUID(), title, domain_id: id(dom), kind: 'task', project_id: null, due, due_time: null, remind_at: null, minutes: null, energy: null, step: null, starred: false, drop_off: null, qr_path: null, subcategory_id: null, status: 'open',
    stage: null, notes: '', created_at: stamp, touched_at: stamp, closed_at: null, ...extra,
  });
  const tasks: Task[] = [
    task('Chase Bulletproof about the PM role', 'Job search', addDays(now, -1)),
    task('Send the wedding gallery to the client', 'Made in Heaven', now),
    task('Return the boots', 'Home', addDays(now, 2)),
    task('Schedule this week’s clinic posts', 'Made in Heaven', now),
    task('HMICFRS: check for an interview invite', 'Job search', addDays(now, 1)),
    task('Call the recruiter back', 'Job search', now, { due_time: '10:00' }),
    task('Edit Amira’s shoot', 'Made in Heaven', now, { due_time: '14:30', remind_at: new Date().toISOString() }),
    task('Interview prep: HMICFRS', 'Job search', addDays(now, 1), { due_time: '09:00' }),
    task('Trifid Media application', 'Job search', null, { kind: 'project', stage: 'Interview' }),
    task('HMICFRS application', 'Job search', null, { kind: 'project', stage: 'Applied' }),
    task('Amira wedding shoot', 'Made in Heaven', null, { kind: 'project', stage: 'Editing' }),
    task('Bedroom makeover', 'Home', null, { kind: 'project' }),
    task('Sort Oyster connector', 'Home', addDays(now, -5), { minutes: 10, energy: 'low', step: 'Find what you need and do just the first step.' }),
    task('Return glasses (£12.99)', 'Home', null, { status: 'done', closed_at: new Date(Date.now() - 16 * 86400000).toISOString(), refund_amount: 12.99, refund_status: 'waiting', dropped_off_on: addDays(now, -16) }),
    task('TK Maxx (£27)', 'Home', null, { refund_amount: 27, minutes: 10, energy: 'low', notes: 'Return window: check the order email for the last day.', step: 'Find the receipt. TK Maxx returns go back in store.' }),
    task('Return cracked iPad mini', 'Home', null, { minutes: 20, energy: 'mid', step: 'Take photos of the crack first, then start the return.' }),
    task('Edit Tisha’s wedding photos', 'Made in Heaven', null, { minutes: 90, energy: 'high', step: 'Open the folder and cull the first 50 photos. That’s it.', starred: true }),
    task('120lb', 'Home', null, { kind: 'goal' }),
    task('Pure Barre', 'Home', null, { kind: 'goal' }),
    task('Book the theory test', 'Home', null),
    task('Add new shoots to the portfolio site', 'Made in Heaven', null),
    task('Photo booth: price a starter kit', 'Side ideas', null, { kind: 'idea' }),
    task('Head spa: look into training courses', 'Side ideas', null, { kind: 'idea' }),
    task('Ask Sam about weekend cover', 'Inbox', null),
  ];
  const routine = (title: string, dom: string, days: number[], time_of_day: Routine['time_of_day']): Routine => ({
    id: crypto.randomUUID(), title, domain_id: id(dom), days, time_of_day, active: true, created_at: stamp, chunks: 1, chunk_label: null,
  });
  const longAgo = new Date(Date.now() - 60 * 86400000).toISOString();
  const routines = [
    { ...routine('Gym', 'Home', [0, 2, 4], 'day'), created_at: longAgo, session_types: ['Legs', 'Arms', 'Back', 'Core', 'Cardio', 'Full body'], session_plan: ['Legs', null, 'Arms', null, 'Cardio', null, null] },
    { ...routine('20k steps', 'Home', [0, 1, 2, 3, 4, 5, 6], 'commute'), created_at: longAgo, chunks: 2, chunk_label: '10k' },
    { ...routine('Evening reset', 'Home', [0, 1, 2, 3, 4, 5, 6], 'evening'), created_at: longAgo },
    { ...routine('Quiet moment (2 min)', 'Home', [0, 1, 2, 3, 4], 'day'), created_at: longAgo },
    { ...routine('Chase applications', 'Job search', [6], 'day'), created_at: longAgo },
  ];
  // Some made-up history so streaks show: each routine done on its last few due days.
  const ticks: Tick[] = [];
  const runs = [4, 2, 5, 3];
  routines.forEach((r, i) => {
    let left = runs[i];
    for (let d = addDays(now, -1); left > 0; d = addDays(d, -1)) {
      if (r.days.includes((new Date(d).getUTCDay() + 6) % 7)) {
        ticks.push({ routine_id: r.id, day: d, count: r.chunks });
        left--;
      }
    }
  });
  // Sub-categories, as set up by update 4
  const sub = (area: string, name: string, note = '', sort = 0): Subcategory => ({ id: crypto.randomUUID(), domain_id: id(area), name, note, sort });
  const subcategories = [
    sub('Home', 'Returns', 'Do first. Screenshot every QR code, then one post office trip.', 1),
    sub('Home', 'Quick admin', 'Lunch-break jobs.', 2),
    sub('Work', 'Day job', '', 1),
    sub('Work', 'Admin & HR', '', 2),
    sub('Made in Heaven', 'Client work', 'Edits and shoots. Give each one its own time slot.', 1),
    sub('Job search', 'Applications', '', 1),
    sub('Side ideas', 'Ideas', 'Parked until you pick one.', 1),
  ];
  const subId = (name: string) => subcategories.find((x) => x.name === name)!.id;
  for (const t of tasks) {
    if (/^return|tk maxx/i.test(t.title)) t.subcategory_id = subId('Returns');
    if (t.title === 'Sort Oyster connector' || t.title === 'Book the theory test') t.subcategory_id = subId('Quick admin');
    if (/Tisha|Amira/.test(t.title) && t.kind === 'task') t.subcategory_id = subId('Client work');
    if (t.kind === 'idea') t.subcategory_id = subId('Ideas');
  }
  // Brain Planner project with steps, and a paused one
  const site = task('Made in Heaven Visuals website', 'Made in Heaven', null, { kind: 'project', created_at: '2026-11-03T10:00:00Z' });
  tasks.push(site,
    task('Turn the Canva portfolio into the website', 'Made in Heaven', null, { project_id: site.id, created_at: '2026-11-03T10:01:00Z' }),
    task('Finish the client services pack (social media vs photography)', 'Made in Heaven', null, { project_id: site.id, created_at: '2026-11-03T10:02:00Z' }),
    task('Events and photo booth hire', 'Made in Heaven', null, { kind: 'project', paused: true, notes: 'Idea for later: candy stand, welded bracelets, popcorn, mocktails, photo booth.' }),
  );
  const ipad = tasks.find((t) => t.title === 'Return cracked iPad mini')!;
  Object.assign(ipad, { due: addDays(now, 2), drop_off: 'Post Office' });
  const boots = tasks.find((t) => t.title === 'Return the boots')!;
  boots.drop_off = 'InPost locker';
  // Example money and weight history
  const accounts: Account[] = [
    { id: 'a1', name: 'Current account', is_debt: false, active: true, sort: 1 },
    { id: 'a2', name: 'Cash ISA', is_debt: false, active: true, sort: 2, daily_growth: 2.02 },
    { id: 'a3', name: 'Credit card', is_debt: true, active: true, sort: 3 },
  ];
  const monthStart = (n: number) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; };
  const balances: Balance[] = [];
  [[900, 2400, 600], [1000, 2700, 550], [1100, 3000, 500], [1150, 3200, 480], [1200, 3400, 450]].forEach((row, i) => {
    row.forEach((amount, j) => balances.push({ account_id: accounts[j].id, month: monthStart(5 - i), amount }));
  });
  const weights: Weight[] = [134.2, 133.6, 133.9, 132.8, 132.4, 131.9].map((lb, i) => ({ day: addDays(now, -7 * (6 - i)), lb }));
  const qrFiles = new Map<string, string>();
  const noop = async () => {};
  return {
    load: async () => ({
      domains, tasks, routines, ticks, subcategories, accounts, balances, weights,
      income: { daily_rate: 144.72, work_days: [0, 1, 2, 3, 4], daily_travel: 9.75 },
      payslips: [{ id: 'p1', paid_on: '2026-11-05', gross: 3064.02, net: 2333.94 }],
      bills: [
        { id: 'b1', name: 'Rent', amount: 650, frequency: 'monthly', due_day: 1, due_month: null, kind: 'bill', active: true },
        { id: 'b2', name: 'Phone', amount: 25, frequency: 'monthly', due_day: 12, due_month: null, kind: 'bill', active: true },
        { id: 'b3', name: 'Spotify', amount: 11.99, frequency: 'monthly', due_day: 18, due_month: null, kind: 'subscription', active: true },
        { id: 'b4', name: 'Gym', amount: 8.5, frequency: 'weekly', due_day: 0, due_month: null, kind: 'subscription', active: true },
      ],
      steps: [9200, 21400, 17800, 22100, 12600, 20300].map((count, i) => ({ day: addDays(now, i - 6), count })),
      water: [1750, 2250, 1500, 2000, 2500, 1250].map((ml, i) => ({ day: addDays(now, i - 6), ml })).concat([{ day: now, ml: 750 }]),
      waterReady: true,
      periods: [-61, -60, -59, -58, -57, -33, -32, -31, -30, -29, -5, -4, -3, -2, -1].map((d) => ({ day: addDays(now, d), source: 'apple health' as const })),
      periodsReady: true,
      cycleLogs: [{ day: addDays(now, -5), flow: 'heavy', symptoms: ['cramps', 'tired'], note: '' }, { day: addDays(now, -4), flow: 'medium', symptoms: ['cramps'], note: '' }, { day: addDays(now, -3), flow: 'light', symptoms: [], note: '' }],
      cycleLogReady: true,
      db17: true,
      smmReady: true,
      smm: [
        { id: 's1', client: 'Glow Aesthetics', title: 'Lip filler before/after carousel', platform: 'Instagram', brief: 'Soft, natural results. Book via link in bio.', due: addDays(now, 1), agent: 'captions', status: 'todo', output: '' },
        { id: 's2', client: 'Bloom Bridal', title: 'Plan next week of posts', platform: 'Instagram', brief: 'Autumn brides, new veil collection', due: addDays(now, 3), agent: 'planner', status: 'todo', output: '' },
      ],
      emails: [
        { id: 'e1', sender: 'Glow Aesthetics', subject: 'Feedback on last week’s reels', kind: 'reply', summary: 'Loved the reels, want one more for Friday.', next_step: 'Confirm Friday reel and send draft', due: addDays(now, 1), status: 'open', created_at: new Date(Date.now() - 3 * 864e5).toISOString() },
        { id: 'e2', sender: 'HMICFRS recruiter', subject: 'Interview date', kind: 'waiting', summary: 'Said they would confirm the interview slot.', next_step: 'Chase if no reply by Monday', due: addDays(now, 2), status: 'open', created_at: new Date(Date.now() - 1 * 864e5).toISOString() },
      ],
      clients: <Client[]>[
        { id: 'c1', name: 'Glow Aesthetics', handle: '@glowaesthetics', color: '#FF4F8B', checklist: { call: true, proposal: true, contract: true, deposit: true, questionnaire: true, logins: false }, notes: 'Wants soft, clinical-but-warm look. No harsh filters.', archived: false },
        { id: 'c2', name: 'Bloom Bridal', handle: '@bloombridal', color: '#3FA34D', checklist: { call: true, proposal: true }, notes: '', archived: false },
      ],
      posts: [
        [-6, 'c1', 'post', 'posted', 'Before and after: natural lip filler'], [-3, 'c1', 'reel', 'posted', 'Day in the clinic'], [-1, 'c1', 'carousel', 'posted', '5 skin myths'],
        [1, 'c1', 'reel', 'approved', 'Friday reel: treatment walk-through'], [3, 'c1', 'post', 'draft', 'Meet the team'], [6, 'c1', 'story', 'idea', 'Q&A sticker'],
        [2, 'c2', 'post', 'idea', 'New veil collection'], [5, 'c2', 'reel', 'draft', 'Autumn bride try-on'],
      ].map(([d, c, kind, status, caption], i) => ({ id: `cp${i}`, client_id: c as string, day: addDays(now, d as number), time: i % 2 ? '18:30' : '12:00', platform: 'Instagram', kind: kind as ContentPost['kind'], caption: caption as string, status: status as ContentPost['status'], image_path: null })),
      photos: [],
      stepCheckins: [{ day: now, part: 'morning', count: 3800 }, { day: now, part: 'afternoon', count: 9100 }],
      goals: [{ id: 'g1', name: 'Emergency fund', target: null, months: 3, account_id: 'a2', sort: 1 }],
      noSpend: [addDays(now, -2), addDays(now, -4)],
      healthReady: true,
      leads: [
        { id: 'l1', domain_id: id('Made in Heaven'), name: 'Glow Aesthetics', biz: 'social media', channel: 'Instagram DM', stage: 'contacted', follow_up: addDays(now, -1), notes: '' },
        { id: 'l2', domain_id: id('Made in Heaven'), name: 'Bloom Bridal', biz: 'wedding photography', channel: 'Email', stage: 'todo', follow_up: null, notes: '' },
      ],
      affirmations: [],
      affirmReady: true,
      db12: true,
      rewardsReady: true,
      budgetReady: true,
      budgets: [
        { id: 'bg1', key: 'groceries', name: 'Groceries', emoji: '🛒', amount: 200, sort: 1 },
        { id: 'bg2', key: 'eating_out', name: 'Eating out', emoji: '🍔', amount: 100, sort: 2 },
        { id: 'bg3', key: 'transport', name: 'Transport', emoji: '🚆', amount: 211, sort: 3 },
      ],
      spends: [
        [-3, 42.3, 'groceries', 'Tesco'], [-2, 8.5, 'eating_out', 'Pret'], [-2, 18.9, 'groceries', 'Lidl'], [-1, 32, 'eating_out', 'Dinner with Sam'],
        [-1, 6.2, 'groceries', 'Co-op'], [0, 4.1, 'eating_out', 'Coffee'], [-20, 55.4, 'groceries', 'Tesco'], [-24, 22, 'eating_out', 'Nandos'],
        [-34, 61.2, 'groceries', 'Sainsbury’s'], [-40, 28, 'eating_out', 'Brunch'], [-55, 70.1, 'groceries', 'Tesco'], [-60, 45, 'eating_out', 'Birthday drinks'],
      ].map(([d, amount, category, note], i) => ({ id: `sp${i}`, day: addDays(now, d as number), amount: amount as number, category: category as string, note: note as string, source: 'manual' as const })),
      rewards: [{ id: 'wr1', kg: 2, target_lb: 129.8, title: 'Spa day', emoji: '💆', unlocked_on: null, claimed_on: null }, { id: 'wr2', kg: 4, target_lb: 125.4, title: 'Weekend in Lisbon', emoji: '✈️', unlocked_on: null, claimed_on: null }],
    }),
    insertTask: noop, updateTask: noop, insertRoutine: noop, updateRoutine: noop, setTick: noop,
    insertDomain: noop, insertSubcategory: noop, updateSubcategory: noop, deleteSubcategory: noop,
    insertAccount: noop, updateAccount: noop, setBalance: noop, setWeight: noop,
    setIncome: noop, addPayslip: noop, deletePayslip: noop, insertBill: noop, updateBill: noop, deleteBill: noop,
    insertAffirmation: noop, deleteAffirmation: noop, insertLead: noop, updateLead: noop, deleteLead: noop, insertReward: noop, updateReward: noop, deleteReward: noop, insertSpends: noop, updateSpend: noop, deleteSpend: noop, upsertBudget: noop, deleteBudget: noop,
    setSteps: noop, setWater: noop, setPeriodDay: noop, setCycleLog: noop, deleteCycleLog: noop, importCycle: noop, insertGoal: noop, updateGoal: noop, deleteGoal: noop, setNoSpend: noop,
    stepLink: async () => 'demo0000000000000000000000000000demo',
    uploadQr: async (taskId, file) => {
      const path = `demo/${taskId}-${Date.now()}`;
      qrFiles.set(path, URL.createObjectURL(file));
      return path;
    },
    qrUrl: async (path) => qrFiles.get(path) ?? '',
    removeQr: async (path) => { qrFiles.delete(path); },
    setTickMinutes: noop,
    insertSmm: noop, updateSmm: noop, deleteSmm: noop, insertEmail: noop, updateEmail: noop, deleteEmail: noop,
    insertClient: noop, updateClient: noop, deleteClient: noop, insertPost: noop, updatePost: noop, deletePost: noop,
    uploadContent: async (file) => { const path = `demo/c${Date.now()}${Math.random()}`; qrFiles.set(path, URL.createObjectURL(file)); return path; },
    contentUrl: async (path) => qrFiles.get(path) ?? '',
    removeContent: async (path) => { qrFiles.delete(path); },
    uploadProgress: async (file) => { const path = `demo/${Date.now()}`; qrFiles.set(path, URL.createObjectURL(file)); return path; },
    insertPhoto: noop,
    deletePhoto: noop,
    photoUrl: async (path) => qrFiles.get(path) ?? '',
  };
}

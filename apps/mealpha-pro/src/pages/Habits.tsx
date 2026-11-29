import { useMemo, useState } from 'react';
import { Activity, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Flame, Pencil, Plus, Target, Trash2, Trophy } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { useStore, Rec } from '../lib/store';
import { fmtNum, opt } from '../lib/i18n';
import { habitStats, isoOf, todayISO } from '../lib/analytics';
import EntityForm, { Field } from '../components/EntityForm';
import { PageHeader, Panel } from '../components/ui-bits';
import { cn } from '@project/components/lib/utils';

const FIELDS: Field[] = [
  { key: 'name', label: 'name', type: 'text', required: true, full: true },
  { key: 'frequency', label: 'frequency', type: 'select', options: ['Daily', 'Weekly'] },
  { key: 'targetPerPeriod', label: 'perPeriod', type: 'number' },
  { key: 'archived', label: 'completed', type: 'checkbox' },
];

export function useHabitToggle() {
  const { data, save, remove } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const toggle = async (h: Rec, date = todayISO()) => {
    if (date > todayISO()) return;
    setBusy(h.id);
    const log = data!.habitLogs.find((l) => l.habitId === h.id && l.date === date);
    if (log) await remove('habitLogs', log.id); else await save('habitLogs', { habitId: h.id, date });
    setBusy(null);
  };
  return { toggle, busy };
}

export default function Habits() {
  const { data, t, settings, remove } = useStore();
  const [edit, setEdit] = useState<Rec | null>(null);
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState<Rec | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [showArchived, setShowArchived] = useState(false);
  const { toggle, busy } = useHabitToggle();
  const L = settings.language;
  const fa = L === 'fa';
  const today = todayISO();
  const activeHabits = data!.habits.filter((h) => !h.archived);
  const visibleHabits = data!.habits.filter((h) => showArchived || !h.archived);
  const weekDays = useMemo(() => {
    const base = new Date(); base.setHours(0, 0, 0, 0);
    const offset = fa ? (base.getDay() + 1) % 7 : base.getDay();
    const start = new Date(base); start.setDate(base.getDate() - offset);
    return Array.from({ length: 7 }, (_, i) => { const date = new Date(start); date.setDate(start.getDate() + i); return date; });
  }, [today, fa]);
  const weekLabels = fa ? ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
  const calendarStart = new Date(monthStart); calendarStart.setDate(1 - (fa ? (calendarMonth.getDay() + 1) % 7 : calendarMonth.getDay()));
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(calendarStart); d.setDate(calendarStart.getDate() + i); return d; });
  const monthLabel = new Intl.DateTimeFormat(fa ? 'fa-IR-u-ca-persian' : 'en-US', { month: 'long', year: 'numeric' }).format(calendarMonth);
  const allStats = activeHabits.map((h) => habitStats(h, data!.habitLogs));
  const doneToday = allStats.filter((s) => s.doneToday).length;
  const avgWeek = allStats.length ? Math.round(allStats.reduce((sum, s) => sum + s.thisWeek, 0) / allStats.length * 100) : 0;
  const bestStreak = allStats.reduce((best, s) => Math.max(best, s.current), 0);

  return (
    <div className="space-y-5">
      <PageHeader title={t('habits')} action={<Button onClick={() => { setEdit(null); setOpen(true); }} className="shadow-lg shadow-primary/20"><Plus className="h-4 w-4 me-1" />{t('add')}</Button>} />
      <section className="relative overflow-hidden rounded-[26px] border border-sky-400/20 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-4 text-white shadow-xl shadow-slate-950/10 sm:p-6">
        <div className="pointer-events-none absolute -end-12 -top-20 h-56 w-56 rounded-full bg-sky-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 start-1/3 h-48 w-48 rounded-full bg-orange-500/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div><div className="mb-2 flex items-center gap-2 text-[11px] font-bold tracking-[.16em] text-sky-200"><Activity className="h-4 w-4" />{fa ? 'HABIT STUDIO · استودیو عادت‌ها' : 'HABIT STUDIO'}</div><h2 className="text-xl font-black sm:text-2xl">{fa ? 'استمرار، با قدم‌های کوچک ساخته می‌شود.' : 'Consistency is built one small win at a time.'}</h2><p className="mt-1 text-xs text-slate-300">{fa ? 'وضعیت امروز و ریتم هفتگی‌ات را یک‌جا ببین.' : 'Your daily progress and weekly rhythm, in one place.'}</p></div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3 text-end backdrop-blur-xl"><div className="text-[10px] text-slate-300">{fa ? 'امروز' : 'TODAY'}</div><div className="mt-1 text-2xl font-black tabular-nums">{fmtNum(L, doneToday)}<span className="mx-1 text-sm text-slate-400">/ {fmtNum(L, activeHabits.length)}</span></div></div>
        </div>
        <div className="relative mt-5 grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3"><div className="flex items-center gap-2 text-[10px] text-slate-300"><Target className="h-3.5 w-3.5 text-sky-300" />{fa ? 'پایبندی هفتگی' : 'Weekly consistency'}</div><div className="mt-2 text-xl font-black">{fmtNum(L, avgWeek)}٪</div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300" style={{ width: avgWeek + '%' }} /></div></div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3"><div className="flex items-center gap-2 text-[10px] text-slate-300"><Flame className="h-3.5 w-3.5 text-orange-300" />{fa ? 'بهترین استمرار فعلی' : 'Best current streak'}</div><div className="mt-2 text-xl font-black">{fmtNum(L, bestStreak)} <span className="text-[10px] font-medium text-slate-400">{fa ? 'روز' : 'days'}</span></div></div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3"><div className="flex items-center gap-2 text-[10px] text-slate-300"><Trophy className="h-3.5 w-3.5 text-amber-300" />{fa ? 'عادت‌های فعال' : 'Active habits'}</div><div className="mt-2 text-xl font-black">{fmtNum(L, activeHabits.length)}</div></div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="text-sm font-bold">{fa ? 'روتین‌های تو' : 'Your routines'}</h3><p className="mt-1 text-[11px] text-muted-foreground">{fa ? 'برای ثبت انجام هر روز، خانه همان روز را لمس کن.' : 'Tap a day to log or undo a habit.'}</p></div>
        <Button type="button" variant="outline" size="sm" onClick={() => setShowArchived((v) => !v)}>{showArchived ? (fa ? 'فقط فعال‌ها' : 'Active only') : (fa ? 'نمایش بایگانی' : 'Show archived')}</Button>
      </div>

      {visibleHabits.length === 0 ? <div className="rounded-2xl border border-dashed p-12 text-center text-sm text-muted-foreground">{t('empty')}</div> : <div className="grid min-w-0 gap-3 xl:grid-cols-2">
        {visibleHabits.map((h) => {
          const s = habitStats(h, data!.habitLogs);
          const weeklyDone = weekDays.filter((date) => s.dates.has(isoOf(date))).length;
          return (
            <article key={h.id} className={cn('min-w-0 overflow-hidden rounded-[22px] border bg-card/80 p-3 shadow-sm transition-all hover:border-primary/35 hover:shadow-lg sm:p-4', h.archived && 'opacity-60')}>
              <div className="flex items-center gap-3">
                <button type="button" disabled={busy === h.id} onClick={() => toggle(h)} aria-label={s.doneToday ? (fa ? 'لغو انجام امروز ' + h.name : 'Undo today for ' + h.name) : (fa ? 'ثبت انجام امروز ' + h.name : 'Mark done today for ' + h.name)} title={s.doneToday ? (fa ? 'انجام‌شده امروز' : 'Completed today') : (fa ? 'ثبت انجام امروز' : 'Mark done today')} className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-2xl border transition-all', s.doneToday ? 'border-emerald-400 bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'border-border bg-background hover:border-primary hover:bg-primary/5')}><Check className="h-5 w-5" /></button>
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{h.name}</div><div className="mt-1 text-[10px] text-muted-foreground">{opt(L, h.frequency)} · {t('last30')}: {s.hasHistory ? fmtNum(L, s.rate30 * 100) + '%' : t('noData')}</div></div>
                <div className="flex shrink-0 items-center gap-1"><Button size="icon" variant="ghost" aria-label={fa ? 'ویرایش عادت' : 'Edit habit'} onClick={() => { setEdit(h); setOpen(true); }}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label={fa ? 'حذف عادت' : 'Delete habit'} onClick={() => setDel(h)}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-[11px]"><span className="flex items-center gap-1 text-orange-500"><Flame className="h-3.5 w-3.5" /><b>{fmtNum(L, s.current)}</b><span className="text-muted-foreground">{t('streak')}</span></span><span className="text-muted-foreground">{t('best')}: <b className="text-foreground">{fmtNum(L, s.best)}</b></span></div>
                <span className="text-[10px] font-semibold text-muted-foreground">{fmtNum(L, weeklyDone)}/7 {fa ? 'این هفته' : 'this week'}</span>
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1.5">
                {weekDays.map((date, index) => {
                  const key = isoOf(date), done = s.dates.has(key), future = key > today;
                  const dayLabel = new Intl.DateTimeFormat(fa ? 'fa-IR-u-ca-persian' : 'en-US', { day: 'numeric' }).format(date);
                  return <button type="button" key={key} title={key} aria-label={key + ': ' + (done ? (fa ? 'انجام‌شده' : 'Completed') : (fa ? 'انجام‌نشده' : 'Not completed'))} aria-pressed={done} disabled={future || busy === h.id} onClick={() => toggle(h, key)} className={cn('flex min-w-0 flex-col items-center gap-1 rounded-xl border py-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed', done ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'border-border/70 bg-muted/35 text-muted-foreground hover:border-primary/40', key === today && 'ring-1 ring-primary/50')}><span className="text-[9px]">{weekLabels[index]}</span><span className="text-[11px] font-bold tabular-nums">{dayLabel}</span><span className={cn('h-1.5 w-1.5 rounded-full', done ? 'bg-emerald-500' : 'bg-muted-foreground/30')} /></button>;
                })}
              </div>
              <details className="group/month mt-3 border-t pt-2">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"><span className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5" />{fa ? 'مشاهده تاریخچه ماهانه' : 'Monthly history'}</span><ChevronDown className="h-3.5 w-3.5 transition-transform group-open/month:rotate-180" /></summary>
                <div className="mt-2 rounded-xl bg-muted/25 p-2">
                  <div className="mb-2 flex items-center justify-between gap-2"><button type="button" aria-label={fa ? 'ماه قبل' : 'Previous month'} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-background" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></button><span className="text-[11px] font-bold">{monthLabel}</span><button type="button" aria-label={fa ? 'ماه بعد' : 'Next month'} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-background" onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4 rtl:rotate-180" /></button></div>
                  <div className="grid grid-cols-7 gap-1 text-center text-[9px] text-muted-foreground">{weekLabels.map((x, i) => <span key={i}>{x}</span>)}</div>
                  <div className="mt-1 grid grid-cols-7 gap-1">{days.map((date) => { const key = isoOf(date), done = s.dates.has(key), inMonth = date.getMonth() === calendarMonth.getMonth(), future = key > today; const dayLabel = new Intl.DateTimeFormat(fa ? 'fa-IR-u-ca-persian' : 'en-US', { day: 'numeric' }).format(date); return <button type="button" key={key} title={key} aria-label={key + ': ' + (done ? (fa ? 'انجام‌شده' : 'Completed') : (fa ? 'انجام‌نشده' : 'Not completed'))} aria-pressed={done} disabled={future || busy === h.id} onClick={() => toggle(h, key)} className={cn('grid aspect-square min-w-0 place-items-center rounded-md text-[9px] transition-colors disabled:cursor-not-allowed', !inMonth && 'opacity-20', done ? 'bg-emerald-500 text-white' : 'bg-background text-muted-foreground hover:bg-primary/10', key === today && 'ring-1 ring-primary')}>{dayLabel}</button>; })}</div>
                </div>
              </details>
            </article>
          );
        })}
      </div>}
      <EntityForm open={open} onOpenChange={setOpen} entity="habits" fields={FIELDS} initial={edit} defaults={{ frequency: 'Daily', targetPerPeriod: 1 }} title={t('habits')} />
      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t('confirmDelete')}</AlertDialogTitle></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t('cancel')}</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => del && remove('habits', del.id)}>{t('delete')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  );
}

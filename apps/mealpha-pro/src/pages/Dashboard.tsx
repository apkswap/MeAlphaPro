import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar as RBar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownRight, ArrowUpRight, Minus, Check, Flame, Plus, Sparkles, Wallet, Target, CalendarDays, Clock3, ChevronLeft, ChevronRight, Eye, EyeOff, Trash2, NotebookPen, Activity, Trophy, TrendingUp } from 'lucide-react';
import { Checkbox } from '@project/components/ui/checkbox';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { useStore } from '../lib/store';
import { fmtMoney, fmtNum } from '../lib/i18n';
import { goalInfo, habitStats, monthFinance, netWorth, scores, taskStats, todayISO } from '../lib/analytics';
import { Bar, Kpi, Panel, PageHeader, StatusPill } from '../components/ui-bits';
import { statusKey } from './Goals';
import { completeTx } from './Tasks';
import { useHabitToggle } from './Habits';
import GrowthEngine from '../components/GrowthEngine';
import MoneyEquivalents from '../components/MoneyEquivalents';
import { cn } from '@project/components/lib/utils';

export default function Dashboard() {
  const { data, t, settings, save, remove, saveLocalNote, removeLocalNote } = useStore();
  const d = data!, L = settings.language, cur = settings.currency, fa = L === 'fa';
  const [showMoney, setShowMoney] = useState(false);
  const [selectedDay, setSelectedDay] = useState(() => todayISO());
  const [newDailyTask, setNewDailyTask] = useState('');
  const [journalText, setJournalText] = useState('');
  const dailyTasks = (d.tasks || []).filter((item) => item.dueDate === selectedDay && item.dailyEntryType === 'checklist');
  const dailyJournal = (d.localNotes || []).find((item) => item.date === selectedDay && item.kind === 'daily-journal');
  useEffect(() => { setJournalText(dailyJournal?.content || ''); }, [selectedDay, dailyJournal?.id, dailyJournal?.content]);
  const moneyText = (amount: number) => showMoney ? fmtMoney(L, amount, cur) : '••••••';
  const addDailyTask = async () => {
    const title = newDailyTask.trim();
    if (!title) return;
    const ok = await save('tasks', { id: crypto.randomUUID(), dailyEntryType: 'checklist', dueDate: selectedDay, title, status: 'Todo', priority: 'Medium', createdAt: new Date().toISOString() });
    if (ok) setNewDailyTask('');
  };
  const saveJournal = async () => {
    if (!journalText.trim()) { if (dailyJournal?.id) await removeLocalNote(dailyJournal.id); return; }
    const payload = { ...(dailyJournal || {}), id: dailyJournal?.id || crypto.randomUUID(), kind: 'daily-journal', date: selectedDay, content: journalText, title: fa ? 'یادداشت روزانه' : 'Daily journal' };
    await saveLocalNote(payload, dailyJournal?.id);
  };
  const sc = scores(d, settings), ts = taskStats(d.tasks), m = monthFinance(d.transactions, settings);
  const nw = netWorth(d.assets, d.liabilities, settings, d.transactions);
  const goals = d.goals.map((g) => ({ g, i: goalInfo(g) })).filter((x) => x.i.status !== 'Completed');
  const habits = d.habits.filter((h) => !h.archived);
  const doneHabits = habits.filter((h) => habitStats(h, d.habitLogs).doneToday).length;
  const atRisk = goals.filter(({ i }) => i.status === 'At Risk' || i.status === 'Delayed');
  const { toggle, busy } = useHabitToggle();
  const chart = [5, 4, 3, 2, 1, 0].map((o) => { const x = monthFinance(d.transactions, settings, o); return { name: x.label.slice(2), [t('income')]: x.income, [t('expense')]: x.expense, complete: x.complete }; });
  const moneyTooltip = ({ active, payload, label }: any) => showMoney && active && payload?.length ? (
    <div className="rounded-xl border bg-popover p-3 text-xs">
      <div className="font-semibold">{label}</div>
      {payload.map((item: any, index: number) => <div key={`${item.dataKey}-${index}`} className="mt-2"><div>{item.name}: {fmtMoney(L, Number(item.value), cur)}</div><MoneyEquivalents amount={Number(item.value)} settings={settings} /></div>)}
    </div>
  ) : null;
  const todayList = [...ts.todays, ...ts.overdue.filter((x) => !ts.todays.includes(x))].slice(0, 6);
  const greeting = fa ? 'خوش اومدی،' : 'Welcome back,';
  const displayName = settings.displayName || settings.username || (fa ? 'دوست من' : 'there');
  return (
    <div className="space-y-6">
      {[...new Set([...m.missing, ...nw.missing])].length > 0 && <div role="status" className="rounded-xl border border-[hsl(var(--warning)/.45)] bg-[hsl(var(--warning)/.08)] px-4 py-3 text-xs leading-6 text-[hsl(var(--warning))]">{t('missingRate')}: {[...new Set([...m.missing, ...nw.missing])].join(', ')} · {fa ? 'مبالغ این ارزها در جمع کل وارد نشده‌اند؛ نرخ تبدیل را در تنظیمات ثبت کنید.' : 'These amounts are excluded from totals until an exchange rate is configured.'}</div>}
      <section className="relative overflow-hidden rounded-[30px] border border-sky-400/20 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-5 text-white shadow-2xl shadow-slate-950/10 sm:p-7">
        <div className="pointer-events-none absolute -end-20 -top-24 h-72 w-72 rounded-full bg-sky-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 start-1/3 h-56 w-56 rounded-full bg-orange-500/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-2xl">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold text-sky-200"><Sparkles className="h-4 w-4" />{fa ? 'مرکز فرماندهی شخصی' : 'PERSONAL COMMAND CENTER'}</div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{greeting} {displayName}</h1>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">{fa ? 'یک نگاه به وضعیت مالی، اهداف و ریتم امروزت داشته باش.' : 'Your money, goals and daily rhythm — all in one clear view.'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowMoney((value) => !value)} aria-label={showMoney ? (fa ? 'مخفی‌کردن مبالغ' : 'Hide amounts') : (fa ? 'نمایش مبالغ' : 'Show amounts')}>
              {showMoney ? <EyeOff className="me-1 h-4 w-4" /> : <Eye className="me-1 h-4 w-4" />}{showMoney ? (fa ? 'مخفی‌کردن مبالغ' : 'Hide amounts') : (fa ? 'نمایش مبالغ' : 'Show amounts')}
            </Button>
            <Link to="/transactions" className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground shadow-lg shadow-primary/20"><Plus className="h-4 w-4" />{fa ? 'ثبت تراکنش' : 'Add transaction'}</Link>
            <Link to="/tasks" className="inline-flex h-10 items-center gap-2 rounded-xl border bg-background/70 px-4 text-xs font-semibold hover:bg-secondary"><CalendarDays className="h-4 w-4" />{fa ? 'برنامه امروز' : 'Today plan'}</Link>
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-4 backdrop-blur-xl"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>{t('netWorth')}</span><Wallet className="h-4 w-4 text-primary" /></div><div className="mt-2 break-words text-xl font-black tabular-nums sm:text-2xl">{nw.complete ? moneyText(nw.net) : '—'}</div>{showMoney && nw.complete && <MoneyEquivalents amount={nw.net} settings={settings} />}<div className="mt-1 text-[10px] text-muted-foreground">{fa ? 'دارایی خالص ثبت‌شده' : 'Recorded net worth'}</div></div>
          <div className="rounded-2xl border bg-background/65 p-4"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>{t('cashFlow')}</span>{!m.complete ? <Minus className="h-4 w-4 text-muted-foreground" /> : m.net >= 0 ? <ArrowUpRight className="h-4 w-4 text-emerald-500" /> : <ArrowDownRight className="h-4 w-4 text-rose-500" />}</div><div className={cn('mt-2 break-words text-xl font-black tabular-nums sm:text-2xl',!m.complete ? 'text-muted-foreground' : m.net >= 0 ? 'text-emerald-500' : 'text-rose-500')}>{m.complete ? moneyText(m.net) : '—'}</div>{showMoney && m.complete && <MoneyEquivalents amount={m.net} settings={settings} />}<div className="mt-1 text-[10px] text-muted-foreground">{fa ? 'خالص این ماه' : 'Net this month'}</div></div>
          <div className="col-span-2 rounded-2xl border bg-background/65 p-4 sm:col-span-1"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>{t('overallScore')}</span><Sparkles className="h-4 w-4 text-primary" /></div><div className="mt-2 text-xl font-black tabular-nums sm:text-2xl">{sc.overall == null ? '—' : fmtNum(L,sc.overall)}<span className="ms-1 text-xs font-medium text-muted-foreground">/100</span></div><div className="mt-1 text-[10px] text-muted-foreground">{fa ? `پوشش داده: ${fmtNum(L,sc.coverage)} از ۴ حوزه` : `Data coverage: ${sc.coverage} of 4 areas`}</div></div>
          
        </div>
      </section>
      <div className="grid min-w-0 gap-4 xl:grid-cols-[1.55fr_1fr]">
        <Panel title={fa ? 'جریان مالی' : 'Cash flow'} action={<Link to="/transactions" className="text-xs font-semibold text-primary">{fa ? 'همه تراکنش‌ها' : 'All transactions'} ↗</Link>}>
          <div className="mb-3 flex flex-wrap items-center gap-2"><span className="text-2xl font-black">{m.complete ? moneyText(m.net) : '—'}</span><span className={cn('rounded-full px-2 py-1 text-[10px] font-bold',!m.complete ? 'bg-muted text-muted-foreground' : m.net >= 0 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500')}>{!m.complete || m.savingsRate == null ? '—' : fmtNum(L,m.savingsRate*100)+'%'} {fa ? 'نرخ پس‌انداز' : 'savings rate'}</span></div>{showMoney && m.complete && <MoneyEquivalents amount={m.net} settings={settings} />}
          {showMoney && chart.every((item) => item.complete) ? <div className="h-40" dir="ltr"><ResponsiveContainer><BarChart data={chart} barGap={5}><CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} /><XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={10} axisLine={false} tickLine={false} /><YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} width={54} axisLine={false} tickLine={false} /><Tooltip content={moneyTooltip} /><RBar dataKey={t('income')} fill="hsl(var(--chart-3))" radius={[5,5,0,0]} /><RBar dataKey={t('expense')} fill="hsl(var(--chart-5))" radius={[5,5,0,0]} /></BarChart></ResponsiveContainer></div> : <div className={cn('grid place-items-center text-center text-sm text-muted-foreground', showMoney ? 'h-40' : 'h-24')}>{!showMoney ? (fa ? 'برای مشاهده نمودار، نمایش مبالغ را فعال کنید.' : 'Show amounts to view the financial chart.') : (fa ? 'به دلیل نبود نرخ تبدیل، نمودار کامل نیست.' : 'The chart is incomplete because exchange rates are missing.')}</div>}
        </Panel>
        <Panel title={fa ? 'نبض زندگی' : 'Life pulse'} action={<Link to="/insights" className="text-xs font-semibold text-primary">{fa ? 'تحلیل کامل' : 'Full insights'} ↗</Link>}>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border bg-background/60 p-3"><div className="flex items-center gap-2 text-[10px] text-muted-foreground"><Activity className="h-3.5 w-3.5 text-sky-500" />{t('overallScore')}</div><div className="mt-2 text-2xl font-black tabular-nums">{sc.overall == null ? '—' : fmtNum(L,sc.overall)}<span className="ms-1 text-[10px] font-medium text-muted-foreground">/100</span></div></div>
            <div className="rounded-2xl border bg-background/60 p-3"><div className="flex items-center gap-2 text-[10px] text-muted-foreground"><Trophy className="h-3.5 w-3.5 text-amber-500" />{fa ? 'اهداف فعال' : 'Active goals'}</div><div className="mt-2 text-2xl font-black tabular-nums">{fmtNum(L,goals.length)}</div></div>
            <div className="rounded-2xl border bg-background/60 p-3"><div className="flex items-center gap-2 text-[10px] text-muted-foreground"><Check className="h-3.5 w-3.5 text-emerald-500" />{t('completionRate')}</div><div className="mt-2 text-2xl font-black tabular-nums">{ts.completionRate == null ? '—' : fmtNum(L,ts.completionRate*100)+'%'}</div></div>
            <div className="rounded-2xl border bg-background/60 p-3"><div className="flex items-center gap-2 text-[10px] text-muted-foreground"><TrendingUp className="h-3.5 w-3.5 text-orange-500" />{fa ? 'عادت‌های امروز' : 'Habits today'}</div><div className="mt-2 text-2xl font-black tabular-nums">{fmtNum(L,doneHabits)}<span className="mx-1 text-muted-foreground">/</span>{fmtNum(L,habits.length)}</div></div>
          </div>
          <div className="mt-4 rounded-2xl border bg-background/60 p-3">
            <div className="mb-2 flex items-center justify-between text-xs"><span className="font-semibold">{fa ? 'اهداف در معرض ریسک' : 'Goals needing attention'}</span><span className="font-bold text-amber-500">{fmtNum(L,atRisk.length)}</span></div>
            {goals.length ? <div className="space-y-2">{goals.slice(0,3).map(({g,i})=><div key={g.id}><div className="mb-1 flex justify-between gap-2 text-[10px]"><span className="truncate">{g.title}</span><span className="text-muted-foreground">{i.progress == null ? (fa ? 'کیفی' : 'Qualitative') : fmtNum(L,i.progress*100)+'%'}</span></div>{i.progress == null ? <span className="text-[10px] text-muted-foreground">{fa ? 'هدف کیفی' : 'Qualitative goal'}</span> : <Bar value={i.progress} />}</div>)}</div> : <p className="text-xs text-muted-foreground">{t('empty')}</p>}
          </div>
        </Panel>
      </div>
      <GrowthEngine showMoney={showMoney} compact />
      <details open className="group rounded-2xl border bg-card/50 p-4">
        <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-semibold">
          <span>{fa ? 'یادداشت و چک‌لیست روزانه' : 'Daily notes & checklist'}</span>
          <span className="text-xs text-muted-foreground transition group-open:rotate-180">⌄</span>
        </summary>
        <div className="mt-4">
      <Panel title={fa ? 'کارهای روزانه و روزنوشت' : 'Daily checklist & journal'} action={<div className="flex items-center gap-2"><Input aria-label={fa ? 'انتخاب روز' : 'Select day'} type="date" className="h-8 w-auto" value={selectedDay} onChange={(event) => setSelectedDay(event.target.value)} /></div>}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex gap-2"><Input value={newDailyTask} onChange={(event) => setNewDailyTask(event.target.value)} placeholder={fa ? 'کار جدید برای امروز...' : 'Add a task for this day...'} onKeyDown={(event) => { if (event.key === 'Enter') void addDailyTask(); }} /><Button type="button" size="sm" onClick={() => void addDailyTask()} disabled={!newDailyTask.trim()}><Plus className="me-1 h-4 w-4" />{fa ? 'افزودن' : 'Add'}</Button></div>
            {dailyTasks.length ? <ul className="space-y-2">{dailyTasks.map((item) => <li key={item.id} className="flex items-center gap-2 rounded-xl border bg-background/50 p-2"><Checkbox checked={item.status === 'Done'} onCheckedChange={(checked) => void save('tasks', completeTx({ ...item, status: checked ? 'Done' : 'Todo' }, item), item.id)} /><span className={cn('min-w-0 flex-1 text-sm', item.status === 'Done' && 'text-muted-foreground line-through')}>{item.title}</span><Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={fa ? 'حذف مورد' : 'Delete item'} onClick={() => void remove('tasks', item.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button></li>)}</ul> : <div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">{fa ? 'برای این روز هنوز کاری ثبت نشده است.' : 'No checklist items for this day yet.'}</div>}
            <div className="text-[11px] text-muted-foreground">{fa ? 'انجام‌شده' : 'Completed'}: {dailyTasks.filter((item) => item.status === 'Done').length} / {dailyTasks.length}</div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold"><NotebookPen className="h-4 w-4 text-primary" />{fa ? 'روزنوشت' : 'Daily journal'}</div>
            <Textarea rows={5} value={journalText} onChange={(event) => setJournalText(event.target.value)} placeholder={fa ? 'اتفاقات، افکار یا نکات امروزت را اینجا بنویس...' : 'Write down your day, thoughts or notes...'} />
            <div className="flex justify-end"><Button type="button" size="sm" variant="outline" onClick={() => void saveJournal()}>{fa ? 'ذخیره یادداشت' : 'Save journal'}</Button></div>
          </div>
        </div>
      </Panel>
        </div>
      </details>
      <details className="group rounded-2xl border bg-card/50 p-4">
        <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-semibold">
          <span>{fa ? 'کارها، عادت‌ها و اهداف' : 'Tasks, habits & goals'}</span>
          <span className="text-xs text-muted-foreground transition group-open:rotate-180">⌄</span>
        </summary>
        <div className="mt-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title={t('todayTasks')} action={<Link to="/tasks" className="text-xs font-semibold text-primary">{fa ? 'مشاهده همه' : 'View all'} ↗</Link>}>
          {todayList.length === 0 ? <div className="grid min-h-28 place-items-center text-sm text-muted-foreground">{t('empty')}</div> : <ul className="space-y-3">{todayList.map(x => <li key={x.id} className="flex items-center gap-3 text-sm"><Checkbox checked={x.status === 'Done'} onCheckedChange={() => save('tasks',completeTx({ ...x, status: x.status === 'Done' ? 'Todo' : 'Done' },x),x.id)} /><span className={cn('min-w-0 flex-1 whitespace-normal break-words [overflow-wrap:anywhere]',x.status === 'Done' && 'line-through text-muted-foreground')}>{x.title}</span>{ts.overdue.includes(x) && <span className="text-[10px] text-destructive">{t('overdue')}</span>}</li>)}</ul>}
        </Panel>
        <Panel title={t('habitsToday')} action={<Link to="/habits" className="text-xs font-semibold text-primary">{fa ? 'تقویم عادت‌ها' : 'Habit calendar'} ↗</Link>}>
          {habits.length === 0 ? <div className="grid min-h-28 place-items-center text-sm text-muted-foreground">{t('empty')}</div> : <ul className="space-y-3">{habits.slice(0,6).map(h => { const s=habitStats(h,d.habitLogs); return <li key={h.id} className="flex items-center gap-3 text-sm"><button type="button" disabled={busy===h.id} onClick={()=>toggle(h)} aria-label={s.doneToday ? (fa ? 'لغو انجام امروز ' + h.name : 'Undo today for ' + h.name) : (fa ? 'ثبت انجام امروز ' + h.name : 'Mark done today for ' + h.name)} title={s.doneToday ? (fa ? 'انجام‌شده امروز' : 'Completed today') : (fa ? 'ثبت انجام امروز' : 'Mark done today')} className={cn('grid h-7 w-7 place-items-center rounded-lg border transition-colors',s.doneToday?'border-emerald-500 bg-emerald-500 text-white':'hover:border-primary')}><Check className="h-4 w-4" /></button><span className="min-w-0 flex-1 truncate">{h.name}</span><span className="flex items-center gap-1 text-xs text-muted-foreground"><Flame className="h-3.5 w-3.5 text-orange-500" />{fmtNum(L,s.current)}</span></li>})}</ul>}
        </Panel>
        <Panel title={t('goals')} action={<Link to="/goals" className="text-xs font-semibold text-primary">{fa ? 'همه اهداف' : 'All goals'} ↗</Link>}>
          {goals.length === 0 ? <div className="grid min-h-28 place-items-center text-sm text-muted-foreground">{t('empty')}</div> : <ul className="space-y-4">{goals.slice(0,5).map(({g,i})=><li key={g.id} className="space-y-2"><div className="flex items-center justify-between gap-2 text-xs"><span className="truncate font-semibold">{g.title}</span><StatusPill status={i.status} label={t(statusKey[i.status])} /></div>{i.progress == null ? <div className="text-[10px] text-muted-foreground">{fa ? 'هدف کیفی بدون درصد عددی' : 'Qualitative goal · no numeric target'}</div> : <Bar value={i.progress} />}</li>)}</ul>}
        </Panel>
      </div>

        </div>
      </details>
    </div>
  );
}

'use client';
import { useState } from 'react';
import { estimate, estimateReport, LEVELS, planOf, type Plan } from '@/lib/estimate';
import type { Project } from '@/lib/types';
import { CopyButton } from './ui';

function Num({ label, value, set, max = 100000 }: { label: string; value: number; set: (n: number) => void; max?: number }) {
  return <label className="block">{label}<input className="field" type="number" min={0} max={max} value={value} onChange={(e) => set(Number(e.target.value))} /></label>;
}
const List = ({ title, items }: { title: string; items: string[] }) => (
  <section className="card p-4"><h2 className="font-semibold">{title}</h2>
    {items.length ? <ul className="list-disc pl-5">{items.map((x, i) => <li key={i} className="break-words">{x}</li>)}</ul> : <p className="text-muted">None recorded.</p>}</section>
);

export function Estimator({ project, save }: { project: Project; save: (p: Project) => boolean }) {
  const plan = planOf(project);
  const e = estimate(project, plan);
  const [add, setAdd] = useState('');
  const [remove, setRemove] = useState('');
  const [devs, setDevs] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [target, setTarget] = useState('');
  const [level, setLevel] = useState<(typeof LEVELS)[number]>('Complex');
  const set = (patch: Partial<Plan>) => save({ ...project, estimate: { ...plan, ...patch } });
  const override = (id: string, o: Plan['overrides'][string]) => set({ overrides: { ...plan.overrides, [id]: { ...plan.overrides[id], ...o } } });

  // What-if works on a copy and is never saved.
  const more = (r: string) => Math.min(20, (plan.team[r] ?? 0) + devs);
  const sim: Plan = { ...plan, deadline: deadline || plan.deadline,
    added: add.trim().length > 2 ? [...plan.added, add.trim().slice(0, 300)] : plan.added,
    removed: remove && !remove.startsWith('A') ? [...plan.removed, remove] : plan.removed,
    team: { ...plan.team, 'Frontend Developer': more('Frontend Developer'), 'Backend Developer': more('Backend Developer') },
    overrides: target ? { ...plan.overrides, [target]: { level } } : plan.overrides };
  const w = estimate(project, sim);
  const delta = (a: number, b: number) => `${b} (${b - a >= 0 ? '+' : ''}${b - a})`;

  if (!e.features.length && !plan.removed.length) return <p className="card p-4">No confirmed requirements to estimate yet. Confirm some on the Requirements tab.</p>;
  return (
    <div className="space-y-4">
      <p className="note border-unclear">These are planning suggestions from fixed rules, not AI, and not a guaranteed delivery date or budget.</p>
      <p className="card p-4 text-lg"><strong>{e.complexity}</strong> project: {e.totalRange.join(' to ')} person-hours, {e.durationRange.join(' to ')} working days{e.cost && `, cost ${e.cost.join(' to ')}`}.</p>

      <section className="card p-4"><h2 className="font-semibold">Features</h2>
        {e.features.map((f) => (
          <div key={f.id} className="grid gap-2 border-t border-line py-2 sm:grid-cols-[1fr_10rem_7rem_auto]">
            <p className="break-words">{f.text}<br /><span className="text-muted">{f.why} {f.tags.join(', ')}</span></p>
            <select aria-label={`Complexity of ${f.text}`} className="field" value={f.level} onChange={(x) => override(f.id, { level: x.target.value as Plan['overrides'][string]['level'], hours: undefined })}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
            <input aria-label={`Hours for ${f.text}`} className="field" type="number" min={0} value={Math.round(f.hours)} onChange={(x) => override(f.id, { hours: Math.min(100000, Math.max(0, Number(x.target.value))) })} />
            <button className="btn-quiet" onClick={() => set(f.id.startsWith('A') ? { added: plan.added.filter((_, n) => `A${n}` !== f.id), overrides: {} } : { removed: [...plan.removed, f.id] })}>Remove</button>
          </div>
        ))}
        <button className="btn-quiet mt-2" onClick={() => set({ overrides: {}, added: [], removed: [] })}>Reset feature edits</button>
      </section>

      <section className="card p-4"><h2 className="font-semibold">Effort (person-hours)</h2>
        <dl>{Object.entries(e.effort).map(([k, v]) => <div key={k} className="flex justify-between border-t border-line"><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>

      <section className="card grid gap-3 p-4 sm:grid-cols-3"><h2 className="font-semibold sm:col-span-3">Team and settings</h2>
        {e.roles.map((r) => <Num key={r} label={r} max={20} value={plan.team[r] ?? 0} set={(n) => set({ team: { ...plan.team, [r]: Math.min(20, Math.max(0, Math.round(n))) } })} />)}
        <Num label="Hours per day" max={12} value={plan.hoursPerDay} set={(n) => set({ hoursPerDay: Math.min(12, Math.max(1, n)) })} />
        <Num label="Uncertainty %" max={100} value={plan.uncertainty} set={(n) => set({ uncertainty: Math.min(100, Math.max(0, n)) })} />
        <Num label="Your hourly rate (optional)" value={plan.rate} set={(n) => set({ rate: Math.min(100000, Math.max(0, n)) })} />
        <Num label="Deadline in working days" value={plan.deadline} set={(n) => set({ deadline: Math.min(100000, Math.max(0, n)) })} />
      </section>

      <section className="card p-4"><h2 className="font-semibold">Timeline: {e.duration} working days</h2>
        {e.phases.map((x) => (
          <div key={x.name} className="mt-2">
            <p>{x.name}: day {x.start + 1} to {x.start + x.days}{x.after.length > 0 && `, after ${x.after.join(', ')}`}{x.critical && <strong> (critical)</strong>}</p>
            <div className="h-3 bg-slate-100" aria-hidden><div className={`h-3 ${x.critical ? 'bg-slate-800' : 'bg-slate-400'}`} style={{ marginLeft: `${(x.start / e.duration) * 100}%`, width: `${(x.days / e.duration) * 100}%` }} /></div>
          </div>
        ))}
        <p className="mt-2 text-muted">Each bar’s end is that phase’s milestone.</p>
      </section>

      <section className="card grid gap-3 p-4 sm:grid-cols-2"><h2 className="font-semibold sm:col-span-2">What if?</h2>
        <label className="block">Add a feature or technical requirement<input className="field" value={add} maxLength={300} onChange={(x) => setAdd(x.target.value)} /></label>
        <label className="block">Remove a feature<select className="field" value={remove} onChange={(x) => setRemove(x.target.value)}><option value="">None</option>{e.features.filter((f) => !f.id.startsWith('A')).map((f) => <option key={f.id} value={f.id}>{f.text}</option>)}</select></label>
        <label className="block">Change complexity of<select className="field" value={target} onChange={(x) => setTarget(x.target.value)}><option value="">None</option>{e.features.map((f) => <option key={f.id} value={f.id}>{f.text}</option>)}</select></label>
        <label className="block">New complexity<select className="field" value={level} onChange={(x) => setLevel(x.target.value as typeof level)}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
        <Num label="Extra frontend and backend developers (each)" max={10} value={devs} set={(n) => setDevs(Math.min(10, Math.max(0, Math.round(n))))} />
        <Num label="Try a deadline (working days)" value={deadline} set={setDeadline} />
        <p className="sm:col-span-2" role="status">Effort {delta(e.total, w.total)} hours, timeline {delta(e.duration, w.duration)} days.{sim.deadline > 0 && (w.duration > sim.deadline ? ` Misses the ${sim.deadline}-day deadline.` : ` Fits ${sim.deadline} days before uncertainty.`)}</p>
      </section>

      <List title="Bottlenecks" items={e.bottlenecks} />
      <List title="Risks" items={e.risks} />
      <List title="Assumptions" items={e.assumptions} />
      <List title="Unresolved requirements" items={e.unresolved} />
      <CopyButton label="Copy estimation report" text={estimateReport(project, plan)} />
    </div>
  );
}

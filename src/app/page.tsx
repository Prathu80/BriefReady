'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/components/store';
import { Empty, Loading, PageHead, ProjectList } from '@/components/ui';
import { stats, usedDemo } from '@/lib/brief';
import { demoProject } from '@/lib/demo';

const STEPS = [
  ['Paste the message', 'Copy what your client wrote.'],
  ['Check the points', 'Each one is marked confirmed, unclear, missing or conflicting.'],
  ['Send questions, get a brief', 'Ask the client, then export the agreed plan.'],
];

export default function Dashboard() {
  const { projects, ready, save } = useStore();
  const router = useRouter();
  if (!ready) return <Loading />;
  const s = stats(projects);
  const cells = [
    ['Projects checked', s.analysed, 'text-ink'], ['Confirmed points', s.confirmed, 'text-confirmed'],
    ['Unclear points', s.unclear, 'text-unclear'], ['Missing points', s.missing, 'text-missing'], ['Conflicting points', s.conflicting, 'text-conflict'],
  ] as const;
  const sample = projects.find((p) => p.demo);
  const openSample = () => {
    const next = sample ?? demoProject();
    if (sample || save([next, ...projects])) router.push(`/projects/${next.id}`);
  };
  return (
    <>
      <PageHead title="Turn a client’s message into a clear plan">See what is agreed, what is unclear and what to ask next.</PageHead>
      <ol className="mb-4 grid gap-4 sm:grid-cols-3">
        {STEPS.map(([name, text], i) => (
          <li key={name} className="border-t-4 border-brand pt-2"><h2 className="text-lg font-semibold">{i + 1}. {name}</h2><p className="text-muted">{text}</p></li>
        ))}
      </ol>
      <div className="mb-6 flex flex-wrap gap-3">
        <Link href="/new" className="btn">Paste a client message</Link>
        <button className="btn-quiet" onClick={openSample}>See an example</button>
      </div>
      {projects.some((p) => p.demo) && (
        <p className="note mb-4 flex flex-wrap items-center justify-between gap-2 border-unclear">
          Figures include the sample project, not your own client work.
          <button className="btn-quiet" onClick={() => confirm('Remove the sample project and any changes made to it?') && save(projects.filter((p) => !p.demo))}>Remove sample</button>
        </p>
      )}
      {projects.some((p) => !p.demo && usedDemo(p)) && (
        <p className="note mb-4 border-unclear">Figures include demo-mode results, which come from keyword rules and not from AI.</p>
      )}
      {projects.length > 0 && <dl className="card mb-6 grid grid-cols-2 md:grid-cols-5">
        {cells.map(([label, n, tone]) => (
          <div key={label} className="flex flex-col-reverse justify-end p-4">
            <dt className="text-muted">{label}</dt><dd className={`text-4xl font-bold ${tone}`}>{n}</dd>
          </div>
        ))}
      </dl>}
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-semibold">Recent projects</h2>
        {projects.length > 0 && <Link href="/projects" className="text-brand underline">View all projects</Link>}
      </div>
      {projects.length ? <ProjectList projects={[...projects].sort((a, b) => (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt)).slice(0, 5)} /> : (
        <Empty title="No requests yet">Paste a client request to start your first project.</Empty>
      )}
    </>
  );
}

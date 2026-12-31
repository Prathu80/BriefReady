'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useStore } from '@/components/store';
import { Empty, Loading, PageHead, ProjectList } from '@/components/ui';
import { stats, usedDemo } from '@/lib/brief';
import { demoProject } from '@/lib/demo';

export default function Dashboard() {
  const { projects, ready, save } = useStore();
  const router = useRouter();
  if (!ready) return <Loading />;
  const s = stats(projects);
  const cells = [
    ['Analysed projects', s.analysed, 'text-ink'], ['Confirmed requirements', s.confirmed, 'text-confirmed'],
    ['Unclear requirements', s.unclear, 'text-unclear'], ['Missing requirements', s.missing, 'text-missing'], ['Conflicting statements', s.conflicting, 'text-conflict'],
  ] as const;
  const sample = projects.find((p) => p.demo);
  const openSample = () => {
    const next = sample ?? demoProject();
    if (sample || save([next, ...projects])) router.push(`/projects/${next.id}`);
  };
  return (
    <>
      <PageHead title="Dashboard">What your client requests settle, and what they still leave open.</PageHead>
      <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
        <p><strong>New here? Try the sample project.</strong><br />An invented, vague client request you can take through to a finished brief. No API key needed.</p>
        <button className="btn-quiet" onClick={openSample}>Open sample project</button>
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
      <dl className="card mb-6 grid grid-cols-2 md:grid-cols-5">
        {cells.map(([label, n, tone]) => (
          <div key={label} className="flex flex-col-reverse justify-end p-4">
            <dt className="text-muted">{label}</dt><dd className={`text-4xl font-bold ${tone}`}>{n}</dd>
          </div>
        ))}
      </dl>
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

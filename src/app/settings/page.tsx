'use client';
import { useStore } from '@/components/store';
import { CopyButton, Loading, PageHead } from '@/components/ui';
import { demoProject } from '@/lib/demo';

export default function Settings() {
  const { projects, ready, save, wipe } = useStore();
  if (!ready) return <Loading />;
  const hasDemo = projects.some((p) => p.demo);
  const json = JSON.stringify(projects, null, 2);
  return (
    <>
      <PageHead title="Settings">Projects are saved in this browser. Request text is sent to the server only when you analyse it.</PageHead>
      <div className="card divide-y divide-line">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p><strong>Sample project</strong><br />One invented request, analysed by keyword rules (not AI).</p>
          <button className="btn-quiet" onClick={() => save(hasDemo ? projects.filter((p) => !p.demo) : [demoProject(), ...projects])}>
            {hasDemo ? 'Remove sample project' : 'Load sample project'}
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p><strong>Back up projects</strong><br />Copy all {projects.length} saved projects as JSON.</p>
          <CopyButton text={json} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p><strong>Delete everything</strong><br />Removes projects, the unsent draft and any backup copy. This cannot be undone.</p>
          <button className="btn-quiet text-missing" onClick={() => confirm('Delete all saved projects, the unsent draft and the backup copy?') && wipe()}>Delete all projects</button>
        </div>
      </div>
    </>
  );
}

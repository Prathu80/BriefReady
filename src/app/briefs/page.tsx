'use client';
import Link from 'next/link';
import { useStore } from '@/components/store';
import { CopyButton, Empty, Loading, PageHead } from '@/components/ui';
import { approvalState, composeBrief } from '@/lib/brief';

const APPROVAL = { none: 'Not approved yet', current: 'Approval recorded', outdated: 'Changed since approval' };

export default function Briefs() {
  const { projects, ready } = useStore();
  if (!ready) return <Loading />;
  const analysed = projects.filter((p) => p.items.length);
  return (
    <>
      <PageHead title="Generated briefs">Open a brief to edit, preview, export or record approval.</PageHead>
      {!analysed.length ? <Empty title="No briefs yet">A brief needs an analysed request. Add one, or load the demo data.</Empty> : (
        <ul className="card divide-y divide-line">
          {analysed.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="mr-auto"><p className="font-semibold">{p.name}</p><p className="text-sm text-muted">{APPROVAL[approvalState(p)]}</p></div>
              <CopyButton text={composeBrief(p)} />
              <Link className="btn" href={`/projects/${p.id}/brief`}>Open brief</Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

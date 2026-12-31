'use client';
import { useRouter } from 'next/navigation';
import { RequestForm } from '@/components/RequestForm';
import { useStore } from '@/components/store';
import { Loading, PageHead } from '@/components/ui';

export default function NewAnalysis() {
  const { ready } = useStore();
  const router = useRouter();
  if (!ready) return <Loading />;
  return (
    <>
      <PageHead title="New analysis">Paste the client’s exact words. Only what they support can be marked Confirmed.</PageHead>
      <RequestForm onDone={(id) => router.push(`/projects/${id}`)} />
    </>
  );
}

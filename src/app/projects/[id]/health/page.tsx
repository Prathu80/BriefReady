'use client';
import { ProjectFrame } from '@/components/ProjectFrame';
import { Health } from '@/components/Health';

export default function ScopePage() {
  return <ProjectFrame>{(p, save) => <Health project={p} save={save} />}</ProjectFrame>;
}

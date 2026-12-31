'use client';
import { ProjectFrame } from '@/components/ProjectFrame';
import { ScopeGuard } from '@/components/ScopeGuard';

export default function ScopePage() {
  return <ProjectFrame>{(p, save) => <ScopeGuard project={p} save={save} />}</ProjectFrame>;
}

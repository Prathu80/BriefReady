'use client';
import { ProjectFrame } from '@/components/ProjectFrame';
import { Collab } from '@/components/Collab';

export default function ScopePage() {
  return <ProjectFrame>{(p, save) => <Collab project={p} save={save} />}</ProjectFrame>;
}

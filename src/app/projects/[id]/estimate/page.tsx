'use client';
import { ProjectFrame } from '@/components/ProjectFrame';
import { Estimator } from '@/components/Estimator';

export default function ScopePage() {
  return <ProjectFrame>{(p, save) => <Estimator project={p} save={save} />}</ProjectFrame>;
}

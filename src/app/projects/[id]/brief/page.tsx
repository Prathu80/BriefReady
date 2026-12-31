'use client';
import { Brief } from '@/components/Brief';
import { ProjectFrame } from '@/components/ProjectFrame';

export default function ProjectBrief() {
  return <ProjectFrame>{(p, save) => <Brief project={p} save={save} />}</ProjectFrame>;
}

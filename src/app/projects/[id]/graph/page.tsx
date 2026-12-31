'use client';
import { ProjectFrame } from '@/components/ProjectFrame';
import { RelationshipGraph } from '@/components/RelationshipGraph';

export default function ScopePage() {
  return <ProjectFrame>{(p, save) => <RelationshipGraph project={p} save={save} />}</ProjectFrame>;
}

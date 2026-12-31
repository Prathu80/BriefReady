'use client';
import { ProjectFrame } from '@/components/ProjectFrame';
import { Questions } from '@/components/Questions';

export default function ProjectQuestions() {
  return <ProjectFrame>{(p) => <Questions project={p} />}</ProjectFrame>;
}

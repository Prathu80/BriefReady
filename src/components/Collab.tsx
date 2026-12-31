'use client';
import Link from 'next/link';
import { alreadyApplied, answerDraft, answerKey } from '@/lib/answer';
import { useEffect, useState } from 'react';
import { composeBrief } from '@/lib/brief';
import { chunks, describeLanguage, LANGS, standardQuestion, STATUS, type Lang } from '@/lib/i18n';
import { managedQuestions } from '@/lib/questions';
import type { Share, Snapshot } from '@/lib/share';
import type { Project } from '@/lib/types';
import { CopyButton } from './ui';

export async function api(url: string, body: object) {
  const res = await fetch(url, { method: 'POST', body: JSON.stringify(body) }).catch(() => { throw new Error('Could not reach the server. Check your connection.'); });
  const data = await res.json().catch(() => ({ error: 'The server did not answer.' }));
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return data;
}
const snapshotOf = (p: Project): Snapshot => ({
  name: p.name, original: p.request,
  requirements: p.items.filter((i) => !i.superseded && i.status === 'confirmed').slice(0, 100).map((i) => i.text),
  questions: managedQuestions(p).open.slice(0, 60).map((q) => ({ id: q.id, text: q.text, hi: standardQuestion(q.id, q.text, q.base ?? q.text, 'hi'), mr: standardQuestion(q.id, q.text, q.base ?? q.text, 'mr') })),
});

export function Collab({ project, save }: { project: Project; save: (p: Project) => boolean }) {
  const [share, setShare] = useState<Omit<Share, 'id' | 'clientHash' | 'ownerHash'> | null>(null);
  const [msg, setMsg] = useState('');
  const [agree, setAgree] = useState(false);
  const [days, setDays] = useState(7);
  const [note, setNote] = useState('');
  const [lang, setLang] = useState<Lang>('hi');
  const [translated, setTranslated] = useState('');
  const [what, setWhat] = useState<'brief' | 'request' | 'questions'>('request');
  const [state, setState] = useState('Not translated yet.');
  const key = project.share?.key;
  const snapshot = snapshotOf(project);
  const run = async (body: object, quiet = false) => { try { if (!quiet) setMsg(''); setShare(await api('/api/share', body)); } catch (e) { setMsg((e as Error).message); } };
  // Refreshes every 30 seconds while this tab is open. What you have read is remembered in this browser only.
  const seenKey = `briefready-seen-${project.id}`;
  const [seen, setSeen] = useState('');
  useEffect(() => {
    if (!key) return;
    try { setSeen(localStorage.getItem(seenKey) ?? ''); } catch { /* storage blocked */ }
    run({ action: 'owner', key });
    const timer = setInterval(() => { if (!document.hidden) run({ action: 'owner', key }, true); }, 30000);
    return () => clearInterval(timer);
  }, [key]);
  const unread = share?.history.filter((h) => h.slice(0, 24) > seen) ?? [];
  const markRead = () => { const last = share?.history.at(-1)?.slice(0, 24) ?? ''; setSeen(last); try { localStorage.setItem(seenKey, last); } catch { /* storage blocked */ } };
  const create = async () => {
    try {
      const r = await api('/api/share', { action: 'create', snapshot, days });
      if (!save({ ...project, share: r })) setMsg('The link could not be saved in this browser.');
    } catch (e) { setMsg((e as Error).message); }
  };
  const brief = composeBrief(project);
  const source = what === 'brief' ? brief : what === 'request' ? project.request : snapshot.questions.map((q) => q.text).join('\n');
  const reset = () => { setTranslated(''); setState('Not translated yet.'); };
  const translate = async () => {
    reset(); setState('Translating…');
    try { const done: string[] = [];
      for (const part of chunks(source)) done.push((await api('/api/translate', { text: part, lang })).text);
      setTranslated(done.join('\n')); setState('AI translation ready. Check it against the original.'); }
    catch (e) { setState(`Not translated: ${(e as Error).message}`); }
  };
  const fresh = share?.responses.filter((r) => !r.decision) ?? [];
  const unanswered = share?.snapshot.questions.filter((q) => !share.responses.some((r) => r.question === q.id)) ?? [];

  return (
    <div className="space-y-4">
      {msg && <p className="note border-unclear" role="alert">{msg}</p>}
      <p className="card p-4">Original request language: <strong>{describeLanguage(project.request)}</strong></p>

      {!key ? (
        <section className="card space-y-2 p-4"><h2 className="font-semibold">Draft: nothing is shared</h2>
          <p>Anyone with the link will see the project name, your original request, {snapshot.requirements.length} confirmed requirements and {snapshot.questions.length} open questions.</p>
          <label className="block">Link expires after (days)<input className="field" type="number" min={1} max={30} value={days} onChange={(e) => setDays(Number(e.target.value))} /></label>
          <label className="block"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I want to share this with my client</label>
          <button className="btn" disabled={!agree} onClick={create}>Create client link</button>
        </section>
      ) : share && (
        <>
          <section className="card space-y-2 p-4"><h2 className="font-semibold">{share.revoked ? 'Access revoked' : STATUS[share.status]}</h2>
            <ul role="status" className="list-disc pl-5">
              {fresh.length > 0 && <li>{fresh.length} new client response(s)</li>}
              {unanswered.length > 0 && <li>{unanswered.length} question(s) still pending</li>}
              {JSON.stringify(snapshot) !== JSON.stringify(share.snapshot) && <li>Your requirements or questions changed since you shared them</li>}
              {unread.map((h, i) => <li key={i} className="break-words">New: {h.slice(26)}</li>)}
            </ul>
            {unread.length > 0 && <button className="btn-quiet" onClick={markRead}>Mark as read</button>}
            <p className="text-muted">Updates every 30 seconds while this page is open. There are no email or push notices.</p>
            <p>Expires {new Date(share.expires).toLocaleString()}</p>
            <div className="flex flex-wrap gap-2">
              {!share.revoked && <CopyButton label="Copy client link" text={`${location.origin}/client#${project.share!.token}`} />}
              <button className="btn-quiet" onClick={() => run({ action: 'owner', key })}>Refresh</button>
              <button className="btn-quiet" onClick={() => run({ action: 'update', key, snapshot })}>Send update</button>
              <button className="btn-quiet" onClick={() => run({ action: 'revoke', key })}>Revoke access</button>
              <button className="btn-quiet" onClick={() => save({ ...project, share: undefined })}>Forget link</button>
            </div>
            <label className="block">Note to client<input className="field" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
            <div className="flex flex-wrap gap-2">{([['changes', 'Request more information'], ['approved', 'Approve'], ['rejected', 'Reject']] as const).map(([status, l]) => <button key={status} className="btn-quiet" onClick={() => run({ action: 'status', key, status, note })}>{l}</button>)}</div>
          </section>
          <section className="card p-4"><h2 className="font-semibold">Client responses</h2>
            {share.responses.map((r) => (
              <div key={r.id} className="border-t border-line py-2">
                <p className="break-words"><strong>{r.kind}</strong> {share.snapshot.questions.find((q) => q.id === r.question)?.text}<br />{r.text}</p>
                {r.decision ? <p>{r.decision}</p> : <><button className="btn-quiet" onClick={() => run({ action: 'decide', key, response: r.id, decision: 'accepted' })}>Accept</button> <button className="btn-quiet" onClick={() => run({ action: 'decide', key, response: r.id, decision: 'rejected' })}>Reject</button></>}
                {r.decision === 'accepted' && (alreadyApplied(project, r.text) ? <p className="text-muted">Already saved to the project.</p>
                  : <Link className="btn-quiet" href={`/projects/${project.id}/reply`} onClick={(e) => { try { sessionStorage.setItem(answerKey(project.id), answerDraft(project, r)); } catch { e.preventDefault(); setMsg('This browser blocked storage. Copy the answer into the Client reply tab.'); } }}>Analyse this answer</Link>)}
                {r.decision === 'accepted' && <CopyButton label="Copy answer" text={r.text} />}
              </div>
            ))}
            <p className="text-muted">Accepted answers change nothing until you analyse them, review the proposed changes and save.</p>
          </section>
          <section className="card p-4"><h2 className="font-semibold">History</h2><ul>{share.history.map((h, i) => <li key={i} className="break-words">{h}</li>)}</ul></section>
        </>
      )}

      <section className="card space-y-2 p-4"><h2 className="font-semibold">Translate</h2>
        <label className="block">Text<select className="field" value={what} onChange={(e) => { setWhat(e.target.value as typeof what); reset(); }}><option value="request">Client request</option><option value="questions">Clarification questions</option><option value="brief">Project brief</option></select></label>
        <label className="block">Language<select className="field" value={lang} onChange={(e) => { setLang(e.target.value as Lang); reset(); }}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <button className="btn-quiet" disabled={!source || state === 'Translating…'} onClick={translate}>Translate with AI</button>
        <p role="status">{state}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><p className="text-muted">Original</p><pre className="whitespace-pre-wrap font-sans">{source}</pre></div>
          {translated && <div><p className="text-muted">Translation</p><pre lang={lang} className="whitespace-pre-wrap font-sans">{translated}</pre><CopyButton text={translated} /></div>}
        </div>
      </section>
    </div>
  );
}

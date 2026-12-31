'use client';
import { useEffect, useState } from 'react';
import { api } from '@/components/Collab';
import { LANGS, STATUS, UI, type Lang } from '@/lib/i18n';
import type { Response, Snapshot } from '@/lib/share';

export default function ClientPage() {
  const [data, setData] = useState<{ snapshot: Snapshot; note: string; status: keyof typeof STATUS; responses: Response[] } | null>(null);
  const [lang, setLang] = useState<Lang>('en');
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const token = () => location.hash.slice(1);
  // A revoked or expired link also clears what is already on screen.
  const failed = (e: Error & { status?: number }) => { if (e.status === 404) setData(null); setMsg(e.message); };
  const load = () => api('/api/share', { action: 'view', token: token() }).then(setData, failed);
  useEffect(() => { load(); const timer = setInterval(() => { if (!document.hidden) load(); }, 30000); return () => clearInterval(timer); }, []);
  const t = UI[lang];
  const send = async (kind: Response['kind'], text: string, id: string, question?: string) => {
    if (!text.trim()) return;
    try { setData(await api('/api/share', { action: 'submit', token: token(), response: { kind, text, question } })); setDraft((d) => ({ ...d, [id]: '' })); setMsg(t.sent); }
    catch (e) { failed(e as Error); }
  };
  const box = (id: string, label: string, kind: Response['kind'], question?: string) => (
    <div><label className="block">{label}<textarea className="field" maxLength={2000} value={draft[id] ?? ''} onChange={(e) => setDraft({ ...draft, [id]: e.target.value })} /></label>
      <button className="btn-quiet" onClick={() => send(kind, draft[id] ?? '', id, question)}>{t.send}</button></div>
  );
  return (
    <div lang={lang} className="space-y-4">
      <div className="flex gap-2">{Object.entries(LANGS).map(([k, v]) => <button key={k} className={k === lang ? 'btn' : 'btn-quiet'} onClick={() => setLang(k as Lang)}>{v}</button>)}</div>
      <p role="status">{msg}</p>
      {data && <>
        <h1 className="text-2xl font-bold">{t.title}: {data.snapshot.name}</h1>
        <p>{t.status}: <strong>{STATUS[data.status]}</strong></p>
        {data.note && <p className="note">{data.note}</p>}
        <section className="card p-4"><h2 className="font-semibold">{t.original}</h2><p className="whitespace-pre-wrap break-words">{data.snapshot.original}</p></section>
        <section className="card p-4"><h2 className="font-semibold">{t.known}</h2><ul className="list-disc pl-5">{data.snapshot.requirements.map((r, i) => <li key={i}>{r}</li>)}</ul>
          <button className="btn-quiet" onClick={() => send('confirm', t.confirm, 'ok')}>{t.confirm}</button></section>
        <section className="card space-y-4 p-4"><h2 className="font-semibold">{t.q}</h2>
          {data.snapshot.questions.map((q) => {
            const other = lang === 'en' ? undefined : q[lang];
            return <div key={q.id}><p>{other ?? q.text}</p>{other && <p lang="en" className="text-muted">{q.text}</p>}{box(q.id, t.answer, 'answer', q.id)}</div>;
          })}
        </section>
        <section className="card space-y-4 p-4">{box('more', t.more, 'requirement')}{box('fix', t.fix, 'correction')}{box('comment', t.comment, 'comment')}{box('yes', t.approve, 'approve')}{box('no', t.reject, 'reject')}</section>
        <section className="card p-4"><h2 className="font-semibold">{t.mine}</h2><ul>{data.responses.map((r) => <li key={r.id} className="break-words">{r.text}</li>)}</ul></section>
      </>}
    </div>
  );
}

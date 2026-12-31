import { PageHead } from '@/components/ui';

const FAQ = [
  ['What is BriefReady?', 'A workspace that turns a vague client request into a clear brief, without presenting guesses as facts.'],
  ['What do the labels mean?', 'Confirmed: clearly stated, with evidence. Unclear: mentioned but vague, tentative, conditional or optional. Missing: needed for planning but not provided. Conflicting: two statements that disagree.'],
  ['How does analysis work?', 'Your request goes to our server, which asks Google Gemini to extract requirements. The app then checks every quote against your text and downgrades doubtful points to Unclear.'],
  ['What is demo mode?', 'Simple keyword rules that run without AI, for when Gemini is not available. Results are always labelled and are much less capable.'],
  ['What does confidence mean?', 'The model’s own rating. It is not a measured probability, so check the quoted evidence.'],
  ['Where is my data?', 'Projects, the unsent draft request and, if saved data is ever unreadable, a backup copy are stored in this browser (Local Storage). Settings can delete all of it. When you analyse, the request text is sent to the server and, in live mode, to Google. On Google’s unpaid tier it may be used to improve products and seen by human reviewers, so do not paste personal or confidential details.'],
];

export default function Help() {
  return (
    <>
      <PageHead title="Help and about">Nothing assumed. Nothing lost.</PageHead>
      <div className="card divide-y divide-line">
        {FAQ.map(([q, a]) => <section key={q} className="p-4"><h2 className="font-semibold">{q}</h2><p className="text-muted">{a}</p></section>)}
      </div>
    </>
  );
}

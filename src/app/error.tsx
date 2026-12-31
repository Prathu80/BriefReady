'use client';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="card p-6">
      <h1 className="text-2xl font-bold">This page could not be shown</h1>
      <p className="my-2 text-muted">Your saved projects have not been changed. Try loading the page again.</p>
      <button className="btn" onClick={reset}>Try again</button>
    </div>
  );
}

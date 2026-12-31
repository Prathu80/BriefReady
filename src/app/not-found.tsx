import Link from 'next/link';
export default function NotFound() {
  return <div className="card p-6"><h1 className="mb-3 text-2xl font-bold">Page not found</h1><Link className="btn" href="/">Go to Dashboard</Link></div>;
}

'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ALL_KEYS, KEY, parseProjects } from '@/lib/storage';
import type { Project } from '@/lib/types';

interface Store {
  projects: Project[];
  ready: boolean;
  error: string;
  /** Returns false when the browser refuses to save. */
  save: (next: Project[]) => boolean;
  /** Removes every stored project, the unsent draft and the backup copy. */
  wipe: () => void;
}
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = () => {
      const raw = localStorage.getItem(KEY);
      try {
        const list = parseProjects(raw);
        setProjects(list);
        if (raw && JSON.parse(raw).length !== list.length) throw new Error('Some entries were unreadable');
      } catch {
        // Keep a copy first, so a later save cannot destroy what could not be read.
        try { localStorage.setItem(`${KEY}.backup`, raw ?? ''); } catch { /* storage full */ }
        setError(`Some saved projects could not be read. A copy was kept in browser storage as ${KEY}.backup.`);
      }
      setReady(true);
    };
    load();
    window.addEventListener('storage', load);
    return () => window.removeEventListener('storage', load);
  }, []);

  const save = (list: Project[]) => {
    const now = new Date().toISOString();
    const next = list.map((p) => (projects.includes(p) ? p : { ...p, updatedAt: now }));
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      setProjects(next);
      setError('');
      return true;
    } catch {
      setError('This browser would not save the change. Check that storage is allowed and not full.');
      return false;
    }
  };

  const wipe = () => {
    try {
      ALL_KEYS.forEach((k) => localStorage.removeItem(k));
      setProjects([]);
      setError('');
    } catch {
      setError('This browser would not delete the saved data. Clear site data in the browser settings.');
    }
  };

  return <Ctx.Provider value={{ projects, ready, error, save, wipe }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore needs StoreProvider');
  return s;
}

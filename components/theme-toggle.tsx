'use client';
import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';

type Choice = 'light' | 'dark' | 'system';
const OPTIONS: { value: Choice; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

const apply = (c: Choice) => {
  const dark = c === 'dark' || (c === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
};

/** Light, Dark, or follow the device. The choice is remembered in this browser only. */
export function ThemeToggle() {
  const [choice, setChoice] = useState<Choice>('system');

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    setChoice(saved === 'light' || saved === 'dark' ? saved : 'system');
  }, []);

  // While on System, follow the device when it switches (sunset, or a Control Centre toggle).
  useEffect(() => {
    if (choice !== 'system') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => apply('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [choice]);

  const pick = (c: Choice) => {
    setChoice(c);
    if (c === 'system') localStorage.removeItem('theme'); else localStorage.setItem('theme', c);
    apply(c);
  };

  return (
    <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-2">
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={choice === value}
          onClick={() => pick(value)}
          className={cn(
            'flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            choice === value ? 'border-primary bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted',
          )}
        >
          <Icon className="size-4" aria-hidden />{label}
        </button>
      ))}
    </div>
  );
}

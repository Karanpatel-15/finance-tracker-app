/** Full-width crimson band with a centred title. Content that follows should sit inside <Body> so it overlaps the band. */
export function PageHeader({ title, subtitle, actions, leading, children }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; leading?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="rm-header text-white">
      <div className="mx-auto max-w-3xl px-4 pb-14 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="grid min-h-10 grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="flex justify-start">{leading}</div>
          <div className="text-center">
            <h1 className="text-lg font-semibold leading-tight">{title}</h1>
            {subtitle && <p className="text-xs text-white/90">{subtitle}</p>}
          </div>
          <div />
        </div>
        {actions && <div className="mt-3 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
        {children}
      </div>
    </header>
  );
}

/** `flat` for pages whose first element is a heading rather than a card: it starts below the band instead of overlapping it. */
export function Body({ children, className = '', flat = false }: { children: React.ReactNode; className?: string; flat?: boolean }) {
  return <div className={`relative mx-auto w-full max-w-3xl space-y-4 px-4 ${flat ? 'pt-2' : '-mt-10'} ${className}`}>{children}</div>;
}

export function SectionLabel({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1 pt-3">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground/80">{children}</h2>
      {action && <div className="text-xs">{action}</div>}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed bg-card p-8 text-center">
      <div className="font-medium">{title}</div>
      {children && <div className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

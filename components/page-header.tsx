/** Full-width indigo band with a centred title. Content that follows should sit inside <Body> so it overlaps the band. */
export function PageHeader({ title, subtitle, actions, leading, children, narrow = false }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; leading?: React.ReactNode; children?: React.ReactNode; narrow?: boolean }) {
  return (
    <header className="rm-header text-white">
      <div className={`mx-auto px-4 pb-14 pt-[max(1rem,env(safe-area-inset-top))] lg:px-8 lg:pt-6 ${narrow ? 'max-w-3xl' : 'max-w-3xl lg:max-w-6xl'}`}>
        {/* Phones: centred title, actions underneath. Desktop: title on the left, actions on the right of the same row. */}
        <div className="lg:flex lg:items-center lg:justify-between lg:gap-6">
          <div className="grid min-h-10 grid-cols-[1fr_auto_1fr] items-center gap-2 lg:flex lg:gap-3">
            <div className="flex justify-start">{leading}</div>
            <div className="text-center lg:text-left">
              <h1 className="text-lg font-semibold leading-tight lg:text-2xl">{title}</h1>
              {subtitle && <p className="text-xs text-white/90 lg:text-sm">{subtitle}</p>}
            </div>
            <div className="lg:hidden" />
          </div>
          {actions && <div className="mt-3 flex flex-wrap items-center justify-center gap-2 lg:mt-0 lg:justify-end">{actions}</div>}
        </div>
        {children}
      </div>
    </header>
  );
}

/** `flat` for pages whose first element is a heading rather than a card: it starts below the band instead of overlapping it. */
export function Body({ children, className = '', flat = false, narrow = false }: { children: React.ReactNode; className?: string; flat?: boolean; narrow?: boolean }) {
  return <div className={`relative mx-auto w-full space-y-4 px-4 lg:px-8 ${narrow ? 'max-w-3xl' : 'max-w-3xl lg:max-w-6xl'} ${flat ? 'pt-2' : '-mt-10'} ${className}`}>{children}</div>;
}

export function SectionLabel({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1 pt-3">
      <h2 className="text-sm font-semibold text-foreground">{children}</h2>
      {action && <div className="text-sm">{action}</div>}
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

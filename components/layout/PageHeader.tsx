type PageHeaderProps = { title: string; subtitle?: string };

export function PageHeader({ title, subtitle }: PageHeaderProps) {
  return (
    <header className="animate-enter mb-8 md:mb-10">
      <h1 className="font-serif text-4xl leading-tight font-medium tracking-tight md:text-5xl">
        {title}
      </h1>
      {subtitle ? <p className="text-muted-foreground mt-2 text-base">{subtitle}</p> : null}
    </header>
  );
}

import Link from "next/link";
import { Code2 } from "lucide-react";

const NAV_LINKS = [
  { label: "Log in", href: "/login" },
  { label: "Sign up", href: "/register" },
  { label: "Dashboard", href: "/dashboard" },
] as const;

export function HomeFooter() {
  return (
    <footer className="relative z-10 border-t border-border bg-background" aria-label="Site footer">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 py-8 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-1 sm:items-start">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
              <Code2 size={13} strokeWidth={2.4} />
            </span>
            <span className="text-sm font-semibold text-foreground">CodeCollab</span>
          </div>
          <p className="text-xs text-muted-foreground">Real-time collaboration for engineering teams.</p>
        </div>

        <nav aria-label="Footer navigation">
          <ul className="flex items-center gap-6">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <Link href={link.href} className="text-xs font-medium text-muted-foreground transition hover:text-foreground">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="text-xs text-muted-foreground/70">© {new Date().getFullYear()} CodeCollab</p>
      </div>
    </footer>
  );
}

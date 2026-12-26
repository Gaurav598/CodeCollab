import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";

const NAV_LINKS = [
  { label: "Log in", href: "/login" },
  { label: "Sign up", href: "/register" },
  { label: "Dashboard", href: "/dashboard" },
] as const;

export function HomeFooter() {
  return (
    <footer className="relative z-10 border-t border-border/70 bg-background/70 backdrop-blur-xl" aria-label="Site footer">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 py-10 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-2 sm:items-start">
          <Link href="/" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <BrandLogo size="sm" />
          </Link>
          <p className="text-xs text-muted-foreground">
            Real-time collaboration for modern engineering teams.
          </p>
        </div>

        <nav aria-label="Footer navigation">
          <ul className="flex items-center gap-6">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <Link href={link.href} className="text-sm font-medium text-muted-foreground transition hover:text-primary">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="text-xs text-muted-foreground/80">© {new Date().getFullYear()} CollabCode</p>
      </div>
    </footer>
  );
}

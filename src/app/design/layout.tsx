import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

const links = [
  { href: "/design", label: "Foundations" },
  { href: "/design/voice", label: "Sakhi voice" },
  { href: "/design/worker", label: "Worker screens" },
  { href: "/design/supervisor", label: "Supervisor screens" },
  { href: "/design/explore", label: "Explorations" },
];

export default function DesignLayout({ children }: LayoutProps<"/design">) {
  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 md:px-8">
          <Logo size={28} />
          <nav aria-label="Styleguide" className="-mx-2 flex flex-1 gap-1 overflow-x-auto">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-sm px-2.5 py-2 text-sm font-semibold text-ink-soft hover:bg-neel-wash hover:text-neel">
                {l.label}
              </Link>
            ))}
          </nav>
          <p className="rounded-xs bg-haldi-wash px-2 py-1 text-xs font-semibold text-warning">Synthetic demo data</p>
        </div>
      </header>
      <div className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-8 md:px-8">{children}</div>
    </div>
  );
}

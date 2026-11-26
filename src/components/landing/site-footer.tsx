import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Brand } from "./brand";

const productLinks = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#integrations", label: "Integrations" },
  { href: "#analytics", label: "Analytics" },
  { href: "#pricing", label: "Pricing" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Brand />
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-500">
              Connector is the AI sales workspace for finding the right people, starting better conversations and turning replies into meetings.
            </p>
            <Link href="/signup" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-700">
              Start your workspace <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Explore</p>
            <ul className="mt-4 space-y-2.5">
              {productLinks.map((link) => (
                <li key={link.href}><a href={link.href} className="text-sm text-slate-600 hover:text-ink-700">{link.label}</a></li>
              ))}
              <li><a href="#faq" className="text-sm text-slate-600 hover:text-ink-700">FAQ</a></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Get started</p>
            <ul className="mt-4 space-y-2.5">
              <li><Link href="/signup" className="text-sm text-slate-600 hover:text-ink-700">Create an account</Link></li>
              <li><Link href="/login" className="text-sm text-slate-600 hover:text-ink-700">Sign in</Link></li>
              <li><a href="#pricing" className="text-sm text-slate-600 hover:text-ink-700">Compare plans</a></li>
              <li><a href="#how-it-works" className="text-sm text-slate-600 hover:text-ink-700">See the workflow</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Connector. All rights reserved.</p>
          <p>Built for modern revenue teams.</p>
        </div>
      </div>
    </footer>
  );
}

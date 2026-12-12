import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { getSettings } from "@/lib/settings";
import { getShowcase } from "@/lib/academy/showcase";
import { currentStudent } from "@/lib/academy/auth";
import { logout } from "./actions";

export async function generateMetadata() {
  const { brand } = await getShowcase();
  return { title: { default: `${brand.name}${brand.tagline ? ` · ${brand.tagline}` : ""}`, template: `%s · ${brand.name}` } };
}

export default async function AcademyLayout({ children }: { children: React.ReactNode }) {
  const [s, me, { brand }] = await Promise.all([getSettings(), currentStudent(), getShowcase()]);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-white/5 bg-bg/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/academy" className="flex items-center gap-2 font-black text-white">
            {brand.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.logoUrl} alt="" className="h-8 w-auto" />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand"><GraduationCap className="h-4 w-4" /></span>
            )}
            <span className="leading-tight">
              {brand.name}
              {brand.tagline && <span className="block text-[10px] font-medium uppercase tracking-wider text-muted">{brand.tagline}</span>}
            </span>
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            {me ? (
              <>
                <Link href="/academy/community" className="text-muted hover:text-white">Community</Link>
                <Link href="/academy/my-courses" className="btn-secondary !px-3 !py-2">My courses</Link>
                <Link href="/academy/account" className="hidden text-muted hover:text-white sm:inline">Account</Link>
                <form action={logout}><button className="text-muted hover:text-white">Log out</button></form>
              </>
            ) : (
              <>
                <Link href="/academy/login" className="text-muted hover:text-white">Log in</Link>
                <Link href="/academy/signup" className="btn-primary !px-3 !py-2">Sign up</Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-white/5 py-8 text-center text-xs text-muted">
        <p>© {new Date().getFullYear()} {brand.name}. All course videos, notes and files are copyrighted.</p>
        <p className="mt-1">Recording, downloading, sharing or reselling course content is prohibited and traceable (every video carries the buyer&apos;s ID). · <Link href="/terms" className="underline">Terms</Link>{s.store.supportEmail && <> · <a href={`mailto:${s.store.supportEmail}`} className="underline">Support</a></>}</p>
      </footer>
    </div>
  );
}

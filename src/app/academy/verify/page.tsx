import Link from "next/link";
import { AuthCard } from "@/components/academy/AuthForm";
import { verifyEmailToken } from "../actions";

export const metadata = { title: "Confirm email", robots: { index: false } };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const ok = t ? await verifyEmailToken(t) : false;
  return (
    <AuthCard title={ok ? "Email confirmed ✅" : "Link invalid or expired"}>
      <p className="text-muted">{ok ? "Your courses are unlocked." : "Log in and use “Resend email” on My courses to get a new link."}</p>
      <Link href="/academy/my-courses" className="btn-primary mt-6 w-full !py-3">Open my courses</Link>
    </AuthCard>
  );
}

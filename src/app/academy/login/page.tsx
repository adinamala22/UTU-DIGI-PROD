import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard, AuthForm } from "@/components/academy/AuthForm";
import { currentStudent, safeNext } from "@/lib/academy/auth";
import { login } from "../actions";

export const metadata = { title: "Log in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await currentStudent()) redirect(safeNext(next));
  return (
    <AuthCard title="Log in" subtitle="Max 2 devices per account. Logging in on a 3rd device signs out the oldest one.">
      <AuthForm
        action={login}
        hidden={{ next: next ?? "" }}
        submit="Log in"
        fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
        ]}
        footer={
          <div className="flex justify-between text-sm text-muted">
            <Link className="underline" href="/academy/forgot">Forgot password?</Link>
            <Link className="underline" href={`/academy/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create account</Link>
          </div>
        }
      />
    </AuthCard>
  );
}

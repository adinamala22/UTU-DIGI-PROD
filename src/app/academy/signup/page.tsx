import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard, AuthForm } from "@/components/academy/AuthForm";
import { currentStudent, safeNext } from "@/lib/academy/auth";
import { signup } from "../actions";

export const metadata = { title: "Create your account", robots: { index: false } };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await currentStudent()) redirect(safeNext(next));
  return (
    <AuthCard title="Create your account" subtitle="Your course opens in this account after payment. Use an email you can access.">
      <AuthForm
        action={signup}
        hidden={{ next: next ?? "" }}
        submit="Create account & continue"
        fields={[
          { name: "name", label: "Full name", autoComplete: "name" },
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "phone", label: "WhatsApp number", type: "tel", autoComplete: "tel", placeholder: "98765 43210" },
          { name: "password", label: "Password (min 10 characters)", type: "password", autoComplete: "new-password" },
        ]}
        footer={<p className="text-center text-sm text-muted">Already have an account? <Link className="underline" href={`/academy/login${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Log in</Link></p>}
      />
    </AuthCard>
  );
}

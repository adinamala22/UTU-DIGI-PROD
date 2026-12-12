import { AuthCard, AuthForm } from "@/components/academy/AuthForm";
import { resetPassword } from "../actions";

export const metadata = { title: "Set a new password", robots: { index: false } };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = "" } = await searchParams;
  return (
    <AuthCard title="Set a new password" subtitle="All your devices will be signed out.">
      <AuthForm action={resetPassword} hidden={{ t }} submit="Save password" fields={[{ name: "password", label: "New password (min 10 characters)", type: "password", autoComplete: "new-password" }]} />
    </AuthCard>
  );
}

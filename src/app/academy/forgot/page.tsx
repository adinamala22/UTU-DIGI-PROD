import { AuthCard, AuthForm } from "@/components/academy/AuthForm";
import { forgotPassword } from "../actions";

export const metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthCard title="Forgot password" subtitle="We'll email you a link that works once, for 30 minutes.">
      <AuthForm action={forgotPassword} submit="Send reset link" fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]} />
    </AuthCard>
  );
}

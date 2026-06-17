import Link from "next/link";
import { redirect } from "next/navigation";

import { assertServerActionCsrfToken, getCurrentCsrfToken } from "@/lib/auth";
import { CSRF_FIELD_NAME } from "@/lib/constants";
import { adminForgotPasswordSchema } from "@/lib/validation";
import { requestAdminPasswordReset } from "@/lib/services/admin-password-resets";

type ForgotPasswordPageProps = {
  searchParams?: Promise<{
    status?: string;
    error?: string;
  }>;
};

export default async function ForgotPasswordPage({ searchParams }: ForgotPasswordPageProps) {
  const params = (await searchParams) ?? {};
  const status = params.status;
  const error = params.error;
  const csrfToken = await getCurrentCsrfToken();

  async function requestResetAction(formData: FormData) {
    "use server";

    try {
      await assertServerActionCsrfToken(formData);
      const body = adminForgotPasswordSchema.parse({
        email: String(formData.get("email") ?? ""),
      });
      await requestAdminPasswordReset(body.email);
      redirect("/admin/forgot-password?status=sent");
    } catch {
      redirect("/admin/forgot-password?error=Enter%20a%20valid%20email%20address.");
    }
  }

  return (
    <main className="hero-card surface">
      <div className="page-header">
        <div>
          <h2>Forgot password</h2>
          <p>Enter your admin email address and the system will send a password reset link.</p>
        </div>
      </div>
      <form className="stack" action={requestResetAction}>
        <input type="hidden" name={CSRF_FIELD_NAME} value={csrfToken} />
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        {error ? (
          <div className="alert" role="alert">
            {error}
          </div>
        ) : null}
        {status === "sent" ? (
          <div className="success-note">
            If an active admin account exists for that email address, a reset link has been sent.
          </div>
        ) : null}
        <button className="button" type="submit">
          Send reset link
        </button>
        <div className="muted" style={{ textAlign: "center" }}>
          <Link href="/admin/login">Back to admin login</Link>
        </div>
      </form>
    </main>
  );
}

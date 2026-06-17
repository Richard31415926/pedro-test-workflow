import Link from "next/link";
import { redirect } from "next/navigation";

import { assertServerActionCsrfToken, getAdminPasswordResetTokenRecord, getCurrentCsrfToken } from "@/lib/auth";
import { CSRF_FIELD_NAME } from "@/lib/constants";
import { resetAdminPassword } from "@/lib/services/admin-password-resets";
import { adminResetPasswordSchema } from "@/lib/validation";

type ResetPasswordPageProps = {
  searchParams?: Promise<{
    token?: string;
    error?: string;
    status?: string;
  }>;
};

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = (await searchParams) ?? {};
  const token = typeof params.token === "string" ? params.token : "";
  const error = params.error;
  const status = params.status;
  const csrfToken = await getCurrentCsrfToken();

  const record = token ? await getAdminPasswordResetTokenRecord(token) : null;
  const isValidToken =
    !!record && !record.usedAt && record.expiresAt > new Date() && record.admin.isActive;

  async function resetPasswordAction(formData: FormData) {
    "use server";

    try {
      await assertServerActionCsrfToken(formData);
      const body = adminResetPasswordSchema.parse({
        token: String(formData.get("token") ?? ""),
        password: String(formData.get("password") ?? ""),
        confirmPassword: String(formData.get("confirmPassword") ?? ""),
      });
      await resetAdminPassword(body.token, body.password);
      redirect("/admin/reset-password?status=done");
    } catch (actionError) {
      const message =
        actionError instanceof Error ? encodeURIComponent(actionError.message) : "Unable%20to%20reset%20password.";
      redirect(`/admin/reset-password?token=${encodeURIComponent(String(formData.get("token") ?? ""))}&error=${message}`);
    }
  }

  if (status === "done") {
    return (
      <main className="hero-card surface">
        <div className="page-header">
          <div>
            <h2>Password updated</h2>
            <p>Your admin password has been reset successfully.</p>
          </div>
        </div>
        <Link className="button" href="/admin/login">
          Return to admin login
        </Link>
      </main>
    );
  }

  return (
    <main className="hero-card surface">
      <div className="page-header">
        <div>
          <h2>Reset password</h2>
          <p>Choose a new password for your PEDro administrator account.</p>
        </div>
      </div>
      {!isValidToken ? (
        <div className="stack">
          <div className="alert">This password reset link is invalid or has expired.</div>
          <Link className="button-secondary" href="/admin/forgot-password">
            Request a new reset link
          </Link>
        </div>
      ) : (
        <form className="stack" action={resetPasswordAction}>
          <input type="hidden" name={CSRF_FIELD_NAME} value={csrfToken} />
          <input name="token" type="hidden" value={token} />
          <div className="field">
            <label htmlFor="password">New password</label>
            <input id="password" name="password" type="password" autoComplete="new-password" required />
          </div>
          <div className="field">
            <label htmlFor="confirmPassword">Confirm new password</label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
            />
          </div>
          {error ? (
            <div className="alert" role="alert">
              {decodeURIComponent(error)}
            </div>
          ) : null}
          <button className="button" type="submit">
            Save new password
          </button>
        </form>
      )}
    </main>
  );
}

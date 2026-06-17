import { redirect } from "next/navigation";
import { headers } from "next/headers";
import Link from "next/link";

import {
  assertAdminLoginAllowed,
  assertServerActionCsrfToken,
  authenticateAdmin,
  clearAdminLoginThrottle,
  getClientIpAddress,
  getCurrentAdmin,
  getCurrentCsrfToken,
  getRequestUserAgent,
  issueAdminSession,
  registerFailedAdminLogin,
} from "@/lib/auth";
import { CSRF_FIELD_NAME } from "@/lib/constants";
import { logWorkflowEvent } from "@/lib/services/workflow";

type AdminLoginPageProps = {
  searchParams?: Promise<{
    error?: string;
  }>;
};

export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  const admin = await getCurrentAdmin();

  if (admin) {
    redirect("/admin");
  }

  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const error = resolvedSearchParams?.error;
  const csrfToken = await getCurrentCsrfToken();

  async function loginAction(formData: FormData) {
    "use server";

    const requestHeaders = await headers();
    const ipAddress = getClientIpAddress(requestHeaders);
    const userAgent = getRequestUserAgent(requestHeaders);
    const email = String(formData.get("email") ?? "");

    try {
      await assertServerActionCsrfToken(formData);
      await assertAdminLoginAllowed(email, ipAddress);
      const admin = await authenticateAdmin(
        email,
        String(formData.get("password") ?? ""),
      );
      await clearAdminLoginThrottle(email, ipAddress);
      await issueAdminSession({
        admin,
        ipAddress,
        userAgent,
      });
      await logWorkflowEvent({
        eventType: "auth.login",
        actorType: "ADMIN",
        actorId: admin.id,
        eventPayload: {
          email: admin.email,
          ipAddress,
        },
      });
    } catch {
      await registerFailedAdminLogin(email, ipAddress);
      redirect("/admin/login?error=Invalid%20email%20or%20password.");
    }

    redirect("/admin");
  }

  return (
    <main className="hero-card surface">
      <div className="page-header">
        <div>
          <h2>Admin login</h2>
          <p>
            Secure PEDro staff access for invitation management, scoring review, certificates, and
            email approval.
          </p>
        </div>
      </div>
      <form className="stack" action={loginAction}>
        <input type="hidden" name={CSRF_FIELD_NAME} value={csrfToken} />
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue="admin@example.com"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            defaultValue="ChangeMe123!"
            required
          />
        </div>
        {error ? (
          <div className="alert" role="alert">
            {error}
          </div>
        ) : null}
        <button className="button" type="submit">
          Sign in
        </button>
        <div className="muted" style={{ textAlign: "center" }}>
          <Link href="/admin/forgot-password">Forgot password?</Link>
        </div>
      </form>
    </main>
  );
}

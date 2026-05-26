import { redirect } from "next/navigation";

import { authenticateAdmin, createSessionToken, getCurrentAdmin, setSessionCookie } from "@/lib/auth";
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

  async function loginAction(formData: FormData) {
    "use server";

    try {
      const admin = await authenticateAdmin(
        String(formData.get("email") ?? ""),
        String(formData.get("password") ?? ""),
      );
      const token = await createSessionToken(admin);
      await setSessionCookie(token);
      await logWorkflowEvent({
        eventType: "auth.login",
        actorType: "ADMIN",
        actorId: admin.id,
        eventPayload: {
          email: admin.email,
        },
      });
    } catch {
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
      </form>
    </main>
  );
}

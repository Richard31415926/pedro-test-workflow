import Link from "next/link";

import { Admin, AdminRole } from "@prisma/client";

import { getBrandingSettings } from "@/lib/app-settings";
import { getCurrentCsrfToken } from "@/lib/auth";
import { CSRF_FIELD_NAME } from "@/lib/constants";
import { isAdminTestingEnabled } from "@/lib/testing-tools";

type NavItem = {
  href: string;
  label: string;
};

const PRIMARY_NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/candidates", label: "Candidates" },
  { href: "/admin/invitations/new", label: "Test links" },
  { href: "/admin/emails", label: "Email status" },
  { href: "/admin/certificates", label: "Certificates" },
  { href: "/admin/volunteers", label: "Raters" },
];

const ADMIN_CONSOLE_ITEMS: NavItem[] = [
  { href: "/admin/test-versions", label: "Test Versions" },
  { href: "/admin/email-templates", label: "Email Templates" },
  ...(isAdminTestingEnabled() ? [{ href: "/admin/testing", label: "Testing" }] : []),
  { href: "/admin/audit-logs", label: "Audit Logs" },
];

export async function AdminShell({
  admin,
  currentPath,
  children,
}: {
  admin: Pick<Admin, "fullName" | "email" | "role">;
  currentPath: string;
  children: React.ReactNode;
}) {
  const branding = await getBrandingSettings();
  const csrfToken = await getCurrentCsrfToken();
  const adminConsoleItems =
    admin.role === AdminRole.SUPER_ADMIN
      ? [
          ...ADMIN_CONSOLE_ITEMS.slice(0, 2),
          { href: "/admin/admins", label: "Admins" },
          { href: "/admin/settings", label: "Settings" },
          ...ADMIN_CONSOLE_ITEMS.slice(2),
        ]
      : ADMIN_CONSOLE_ITEMS;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h1>{branding.systemName}</h1>
        <nav>
          {PRIMARY_NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={
                item.href === "/admin"
                  ? currentPath === item.href
                    ? "active"
                    : ""
                  : currentPath === item.href || currentPath.startsWith(`${item.href}/`)
                    ? "active"
                    : ""
              }
            >
              {item.label}
            </Link>
          ))}
          <div
            className="muted"
            style={{ color: "rgba(247,244,236,0.64)", fontSize: "0.82rem", margin: "18px 0 8px" }}
          >
            Admin console
          </div>
          {adminConsoleItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={
                item.href === "/admin"
                  ? currentPath === item.href
                    ? "active"
                    : ""
                  : currentPath === item.href || currentPath.startsWith(`${item.href}/`)
                    ? "active"
                    : ""
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div style={{ marginTop: 28, paddingTop: 18, borderTop: "1px solid rgba(255,255,255,0.12)" }}>
          <div className="muted" style={{ color: "rgba(247,244,236,0.64)", fontSize: "0.9rem" }}>
            Signed in as
          </div>
          <div style={{ marginTop: 8, fontWeight: 600 }}>{admin.fullName}</div>
          <div style={{ marginTop: 4, color: "rgba(247,244,236,0.76)", fontSize: "0.92rem" }}>
            {admin.email}
          </div>
          <form action="/api/admin/auth/logout" method="post" style={{ marginTop: 14 }}>
            <input type="hidden" name={CSRF_FIELD_NAME} value={csrfToken} />
            <button className="button-secondary" style={{ width: "100%" }} type="submit">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}

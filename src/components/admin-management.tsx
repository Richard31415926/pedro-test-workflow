"use client";

import { AdminRole } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type AdminRecord = {
  id: string;
  fullName: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
  sessionCount: number;
};

export function AdminManagement({
  currentAdminId,
  admins,
}: {
  currentAdminId: string;
  admins: AdminRecord[];
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminRole>(AdminRole.STAFF);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggleStatus(adminId: string, isActive: boolean) {
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const response = await fetch(`/api/admin/admins/${adminId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(payload?.error ?? "Unable to update admin status.");
        return;
      }
      setSuccess("Admin status updated.");
      router.refresh();
    });
  }

  function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const response = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password, role }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(payload?.error ?? "Unable to create admin.");
        return;
      }
      setFullName("");
      setEmail("");
      setPassword("");
      setRole(AdminRole.STAFF);
      setSuccess("Admin created.");
      router.refresh();
    });
  }

  return (
    <div className="stack">
      <section className="surface section">
        <h3 className="panel-title">Create admin</h3>
        <form className="grid cols-2" onSubmit={handleCreate}>
          <div className="field">
            <label>Full name</label>
            <input value={fullName} onChange={(event) => setFullName(event.target.value)} required />
          </div>
          <div className="field">
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>Role</label>
            <select value={role} onChange={(event) => setRole(event.target.value as AdminRole)}>
              <option value={AdminRole.STAFF}>Staff</option>
              <option value={AdminRole.SUPER_ADMIN}>Super admin</option>
            </select>
          </div>
          <div className="actions" style={{ gridColumn: "1 / -1" }}>
            <button className="button" disabled={isPending} type="submit">
              {isPending ? "Creating..." : "Create admin"}
            </button>
          </div>
        </form>
        {error ? <div className="alert" style={{ marginTop: 12 }}>{error}</div> : null}
        {success ? <div className="success-note" style={{ marginTop: 12 }}>{success}</div> : null}
      </section>

      <section className="surface section">
        <h3 className="panel-title">Existing admins</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Active sessions</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {admins.map((admin) => (
                <tr key={admin.id}>
                  <td>{admin.fullName}</td>
                  <td>{admin.email}</td>
                  <td>{admin.role === AdminRole.SUPER_ADMIN ? "Super admin" : "Staff"}</td>
                  <td>{admin.isActive ? "Active" : "Inactive"}</td>
                  <td>{admin.sessionCount}</td>
                  <td>{new Date(admin.createdAt).toLocaleString()}</td>
                  <td>
                    {admin.id === currentAdminId ? (
                      <span className="muted">Current account</span>
                    ) : admin.isActive ? (
                      <button
                        className="button-secondary"
                        disabled={isPending}
                        type="button"
                        onClick={() => toggleStatus(admin.id, false)}
                      >
                        Deactivate
                      </button>
                    ) : (
                      <button
                        className="button-secondary"
                        disabled={isPending}
                        type="button"
                        onClick={() => toggleStatus(admin.id, true)}
                      >
                        Reactivate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

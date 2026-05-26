import Link from "next/link";

export default async function VolunteerApplicationSuccessPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  return (
    <div className="hero-card surface">
      <div className="page-header">
        <div>
          <h2>Volunteer application submitted</h2>
          <p>
            PEDro has recorded your rater-network application. Staff will review it, and if the
            FileMaker integration is configured the submission will also be synced automatically.
          </p>
        </div>
      </div>

      <div className="success-note" style={{ marginBottom: 16 }}>
        Submission received successfully.
      </div>

      <div className="actions">
        <Link className="button-secondary" href={`/volunteer/${token}`}>
          Review submitted form
        </Link>
      </div>
    </div>
  );
}

export default async function VolunteerOptOutSuccessPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await params;

  return (
    <main className="page-shell">
      <div className="hero-card surface">
        <div className="page-header">
          <div>
            <h2>Opt-out recorded</h2>
            <p>
              PEDro has recorded that you do not want to join the rater network through this
              invitation. Future reminder emails for this invitation will stop.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

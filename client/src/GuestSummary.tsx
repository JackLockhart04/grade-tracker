import { useEffect, useState } from "react";

type SharedCourse = {
  name: string;
  term: string;
  creditHours: number;
  currentAveragePercentage: number | null;
  letterGrade: string | null;
};

type SharedSummary = {
  student: string;
  courses: SharedCourse[];
  cumulativeGpa: number | null;
  gradedCreditHours: number;
};

// read-only page for a guest who opened a sharing link (#/share/<token>)
export function GuestSummary({ token }: { token: string }) {
  const [summary, setSummary] = useState<SharedSummary>();
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadSummary() {
      setSummary(undefined);
      setError("");
      try {
        const response = await fetch(`/api/shared/${encodeURIComponent(token)}`);
        if (cancelled) return;
        if (response.ok) {
          setSummary((await response.json()) as SharedSummary);
        } else if (response.status === 404) {
          setError("This sharing link is invalid or has been revoked.");
        } else {
          setError("Unable to load this summary. Please try again later.");
        }
      } catch {
        if (!cancelled) setError("Unable to reach the server. Please try again.");
      }
    }

    void loadSummary();
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">Grade Tracker</p>
          <h1>Shared grade summary</h1>
          {summary && <p className="muted">Shared by {summary.student} (read-only)</p>}
        </div>
      </header>

      {error && <p className="error" role="alert">{error}</p>}
      {!summary && !error && <p className="muted">Loading summary...</p>}

      {summary && (
        <>
          <section className="gpa-summary" aria-label="Cumulative GPA">
            <div>
              <p className="eyebrow">Cumulative GPA</p>
              <p className="gpa-value">
                {summary.cumulativeGpa === null ? "No GPA yet" : summary.cumulativeGpa.toFixed(2)}
              </p>
            </div>
            <p className="muted">
              {summary.gradedCreditHours > 0
                ? `Based on ${summary.gradedCreditHours} graded credit hours.`
                : "Courses without grades are not included."}
            </p>
          </section>

          <section className="dashboard-panel">
            <h2>Courses</h2>
            {summary.courses.length === 0 ? (
              <p className="muted">No courses have been added yet.</p>
            ) : (
              <div className="grade-table-wrapper">
                <table className="grade-table">
                  <thead>
                    <tr>
                      <th scope="col">Course</th>
                      <th scope="col">Term</th>
                      <th scope="col">Credit hours</th>
                      <th scope="col">Current average</th>
                      <th scope="col">Letter grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.courses.map((course, index) => (
                      <tr key={index}>
                        <th scope="row">{course.name}</th>
                        <td>{course.term}</td>
                        <td>{course.creditHours}</td>
                        <td>
                          {course.currentAveragePercentage === null
                            ? "No grade"
                            : `${course.currentAveragePercentage.toFixed(2)}%`}
                        </td>
                        <td>{course.letterGrade ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

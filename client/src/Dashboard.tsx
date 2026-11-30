import { useEffect, useRef, useState, type FormEvent } from "react";

type User = {
  email: string;
};

type Assignment = {
  id: string;
  name: string;
  earnedPoints: number;
  possiblePoints: number;
};

type Category = {
  id: string;
  name: string;
  weightPercentage: number;
  assignments: Assignment[];
  earnedPointsTotal: number;
  possiblePointsTotal: number;
  averagePercentage: number | null;
  effectiveWeightPercentage: number | null;
  currentGradeContribution: number | null;
};

type Course = {
  id: string;
  name: string;
  term: string;
  creditHours: number;
  categories: Category[];
  totalWeight: number;
  configurationComplete: boolean;
  currentAveragePercentage: number | null;
  gradedWeightPercentage: number;
  letterGrade: "A" | "B" | "C" | "D" | "F" | null;
  gradePoints: number | null;
  updatedAt: string;
};

type WhatIfProjection = {
  courseAveragePercentage: number;
  letterGrade: "A" | "B" | "C" | "D" | "F";
  gradePoints: number;
  cumulativeGpa: number;
  gradedCreditHours: number;
};

type ApiResponse = {
  course?: Course;
  courses?: Course[];
  category?: Category;
  assignment?: Assignment;
  cumulativeGpa?: number | null;
  gradedCreditHours?: number;
  projection?: WhatIfProjection;
  active?: boolean;
  createdAt?: string | null;
  token?: string;
  error?: string;
};

function formatPercentage(value: number): string {
  return `${value.toFixed(2)}%`;
}

async function apiRequest(path: string, options?: RequestInit): Promise<ApiResponse> {
  const response = await fetch(path, options);
  const body = response.status === 204 ? {} : ((await response.json()) as ApiResponse);

  if (!response.ok) {
    throw new Error(body.error ?? "The request failed.");
  }

  return body;
}

function AssignmentRow({
  assignment,
  onChanged,
}: {
  assignment: Assignment;
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(assignment.name);
  const [earnedPoints, setEarnedPoints] = useState(String(assignment.earnedPoints));
  const [possiblePoints, setPossiblePoints] = useState(String(assignment.possiblePoints));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setName(assignment.name);
    setEarnedPoints(String(assignment.earnedPoints));
    setPossiblePoints(String(assignment.possiblePoints));
  }, [assignment.name, assignment.earnedPoints, assignment.possiblePoints]);

  function cancelEditing() {
    setName(assignment.name);
    setEarnedPoints(String(assignment.earnedPoints));
    setPossiblePoints(String(assignment.possiblePoints));
    setError("");
    setEditing(false);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setError("");
      setSaving(true);
      await apiRequest(`/api/assignments/${assignment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          earnedPoints: Number(earnedPoints),
          possiblePoints: Number(possiblePoints),
        }),
      });
      await onChanged();
      setEditing(false);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save assignment.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete “${assignment.name}”? This cannot be undone.`)) {
      return;
    }

    try {
      setError("");
      setDeleting(true);
      await apiRequest(`/api/assignments/${assignment.id}`, { method: "DELETE" });
      await onChanged();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to delete assignment.");
      setDeleting(false);
    }
  }

  if (editing) {
    return (
      <article className="assignment-card">
        <form className="assignment-edit-form" onSubmit={save}>
          <label>
            Assignment name
            <input
              value={name}
              maxLength={150}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </label>
          <label>
            Points earned
            <input
              type="number"
              min="0"
              max="99999999.99"
              step="0.01"
              value={earnedPoints}
              onChange={(event) => setEarnedPoints(event.target.value)}
              required
            />
          </label>
          <label>
            Points possible
            <input
              type="number"
              min="0.01"
              max="99999999.99"
              step="0.01"
              value={possiblePoints}
              onChange={(event) => setPossiblePoints(event.target.value)}
              required
            />
          </label>
          <div className="row-actions">
            <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
            <button type="button" className="secondary-button" onClick={cancelEditing} disabled={saving}>
              Cancel
            </button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
      </article>
    );
  }

  return (
    <article className="assignment-card">
      <div className="assignment-card-main">
        <span>{assignment.name}</span>
        <strong>{assignment.earnedPoints} / {assignment.possiblePoints} points</strong>
      </div>
      <div className="row-actions assignment-actions">
        <button type="button" onClick={() => setEditing(true)}>Edit</button>
        <button type="button" className="danger-button" onClick={remove} disabled={deleting}>
          {deleting ? "Deleting..." : "Delete"}
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </article>
  );
}

function CategoryRow({
  category,
  onChanged,
}: {
  category: Category;
  onChanged: () => Promise<void>;
}) {
  const [name, setName] = useState(category.name);
  const [weight, setWeight] = useState(String(category.weightPercentage));
  const [error, setError] = useState("");
  const [assignmentError, setAssignmentError] = useState("");
  const [addingAssignment, setAddingAssignment] = useState(false);

  async function save() {
    try {
      setError("");
      await apiRequest(`/api/categories/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, weightPercentage: Number(weight) }),
      });
      await onChanged();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save category.");
    }
  }

  async function remove() {
    if (!window.confirm(`Delete the ${category.name} category and all of its assignments?`)) {
      return;
    }

    try {
      await apiRequest(`/api/categories/${category.id}`, { method: "DELETE" });
      await onChanged();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to delete category.");
    }
  }

  async function addAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    try {
      setAssignmentError("");
      setAddingAssignment(true);
      await apiRequest(`/api/categories/${category.id}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("assignmentName"),
          earnedPoints: Number(data.get("earnedPoints")),
          possiblePoints: Number(data.get("possiblePoints")),
        }),
      });
      form.reset();
      await onChanged();
    } catch (requestError) {
      setAssignmentError(
        requestError instanceof Error ? requestError.message : "Unable to add assignment.",
      );
    } finally {
      setAddingAssignment(false);
    }
  }

  return (
    <div className="category-row">
      <div className="category-editor">
        <label>
          Category name
          <input value={name} maxLength={100} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          Weight (%)
          <input
            type="number"
            min="0.01"
            max="100"
            step="0.01"
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
          />
        </label>
        <div className="row-actions">
          <button type="button" onClick={save}>Save</button>
          <button type="button" className="danger-button" onClick={remove}>Delete</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </div>

      <div className="category-grade-summary">
        {category.averagePercentage === null ? (
          <strong>No grade yet</strong>
        ) : (
          <>
            <strong>Current average: {formatPercentage(category.averagePercentage)}</strong>
            <span>
              {category.earnedPointsTotal} / {category.possiblePointsTotal} points
            </span>
          </>
        )}
      </div>

      <section className="assignment-section" aria-labelledby={`assignments-${category.id}`}>
        <h3 id={`assignments-${category.id}`}>Assignments</h3>
        {category.assignments.length === 0 ? (
          <p className="muted">No assignments in this category yet.</p>
        ) : (
          <div className="assignment-list">
            {category.assignments.map((assignment) => (
              <AssignmentRow key={assignment.id} assignment={assignment} onChanged={onChanged} />
            ))}
          </div>
        )}

        <form
          className="assignment-form"
          aria-describedby={`assignment-help-${category.id}`}
          onSubmit={addAssignment}
        >
          <label>
            Assignment name
            <input name="assignmentName" maxLength={150} required />
          </label>
          <label>
            Points earned
            <input
              name="earnedPoints"
              type="number"
              min="0"
              max="99999999.99"
              step="0.01"
              required
            />
          </label>
          <label>
            Points possible
            <input
              name="possiblePoints"
              type="number"
              min="0.01"
              max="99999999.99"
              step="0.01"
              required
            />
          </label>
          <button type="submit" disabled={addingAssignment}>
            {addingAssignment ? "Adding..." : "Add assignment"}
          </button>
        </form>
        <p className="field-help" id={`assignment-help-${category.id}`}>
          Use up to two decimal places. Earned points may exceed possible points for extra credit.
        </p>
        {assignmentError && <p className="error" role="alert">{assignmentError}</p>}
      </section>
    </div>
  );
}

function CourseDetail({
  course,
  onBack,
  onChanged,
}: {
  course: Course;
  onBack: () => void;
  onChanged: () => Promise<void>;
}) {
  const [name, setName] = useState(course.name);
  const [term, setTerm] = useState(course.term);
  const [creditHours, setCreditHours] = useState(String(course.creditHours));
  const [error, setError] = useState("");
  const [whatIfCategoryId, setWhatIfCategoryId] = useState(course.categories[0]?.id ?? "");
  const [whatIfEarnedPoints, setWhatIfEarnedPoints] = useState("");
  const [whatIfPossiblePoints, setWhatIfPossiblePoints] = useState("");
  const [whatIfProjection, setWhatIfProjection] = useState<WhatIfProjection>();
  const [whatIfError, setWhatIfError] = useState("");
  const [projecting, setProjecting] = useState(false);
  const whatIfRequestId = useRef(0);

  useEffect(() => {
    if (!course.categories.some((category) => category.id === whatIfCategoryId)) {
      invalidateWhatIfRequest();
      setWhatIfCategoryId(course.categories[0]?.id ?? "");
    }
  }, [course.categories, whatIfCategoryId]);

  useEffect(
    () => () => {
      whatIfRequestId.current += 1;
    },
    [],
  );

  function invalidateWhatIfRequest() {
    whatIfRequestId.current += 1;
    setWhatIfProjection(undefined);
    setWhatIfError("");
    setProjecting(false);
  }

  function clearWhatIf() {
    invalidateWhatIfRequest();
    setWhatIfCategoryId(course.categories[0]?.id ?? "");
    setWhatIfEarnedPoints("");
    setWhatIfPossiblePoints("");
  }

  async function handleRealDataChanged() {
    clearWhatIf();
    await onChanged();
  }

  async function projectGrade(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requestId = whatIfRequestId.current + 1;
    whatIfRequestId.current = requestId;
    try {
      setWhatIfError("");
      setWhatIfProjection(undefined);
      setProjecting(true);
      const body = await apiRequest(`/api/courses/${course.id}/what-if`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: whatIfCategoryId,
          earnedPoints: Number(whatIfEarnedPoints),
          possiblePoints: Number(whatIfPossiblePoints),
        }),
      });
      if (!body.projection) {
        throw new Error("The server did not return a projection.");
      }
      if (requestId !== whatIfRequestId.current) {
        return;
      }
      setWhatIfProjection(body.projection);
    } catch (requestError) {
      if (requestId !== whatIfRequestId.current) {
        return;
      }
      setWhatIfProjection(undefined);
      setWhatIfError(
        requestError instanceof Error ? requestError.message : "Unable to calculate projection.",
      );
    } finally {
      if (requestId === whatIfRequestId.current) {
        setProjecting(false);
      }
    }
  }

  async function updateCourse(event: FormEvent) {
    event.preventDefault();
    try {
      setError("");
      await apiRequest(`/api/courses/${course.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, term, creditHours: Number(creditHours) }),
      });
      await handleRealDataChanged();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update course.");
    }
  }

  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      setError("");
      await apiRequest(`/api/courses/${course.id}/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("categoryName"),
          weightPercentage: Number(data.get("weightPercentage")),
        }),
      });
      form.reset();
      await handleRealDataChanged();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to add category.");
    }
  }

  return (
    <section className="dashboard-panel">
      <button type="button" className="link-button" onClick={onBack}>← Back to courses</button>
      <h2>Manage course</h2>
      <form className="form-grid" onSubmit={updateCourse}>
        <label>
          Course name
          <input value={name} maxLength={150} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label>
          Term
          <input value={term} maxLength={100} onChange={(event) => setTerm(event.target.value)} required />
        </label>
        <label>
          Credit hours
          <input
            type="number"
            min="0.5"
            max="30"
            step="0.5"
            value={creditHours}
            onChange={(event) => setCreditHours(event.target.value)}
            required
          />
        </label>
        <button type="submit">Save course</button>
      </form>

      <div className={`weight-summary ${course.configurationComplete ? "complete" : "incomplete"}`}>
        Category weight total: <strong>{course.totalWeight}%</strong>
        {!course.configurationComplete && " — configuration is incomplete"}
      </div>

      <div className="course-grade-summary">
        {course.currentAveragePercentage === null ? (
          <>
            <span className="grade-value">No grade yet</span>
            <p className="muted">Add an assignment grade to calculate the current average.</p>
          </>
        ) : (
          <>
            <div>
              <span className="grade-value">{formatPercentage(course.currentAveragePercentage)}</span>
              <span className="letter-grade" aria-label={`Letter grade ${course.letterGrade}`}>
                {course.letterGrade}
              </span>
            </div>
            <p className="muted">
              Based on categories representing {formatPercentage(course.gradedWeightPercentage)} of
              the course weight. Categories without graded assignments are not included.
            </p>
          </>
        )}
      </div>

      <section className="what-if-calculator" aria-labelledby="what-if-heading">
        <h3 id="what-if-heading">What-If calculator</h3>
        <p className="muted">
          Preview one hypothetical assignment. This projection is temporary and nothing will be
          saved.
        </p>
        {course.categories.length === 0 ? (
          <p className="field-help">Add a category before calculating a projection.</p>
        ) : (
          <form className="what-if-form" onSubmit={projectGrade}>
            <label>
              Category
              <select
                value={whatIfCategoryId}
                onChange={(event) => {
                  invalidateWhatIfRequest();
                  setWhatIfCategoryId(event.target.value);
                }}
                required
              >
                {course.categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
            <label>
              Hypothetical points earned
              <input
                type="number"
                min="0"
                max="99999999.99"
                step="0.01"
                value={whatIfEarnedPoints}
                onChange={(event) => {
                  invalidateWhatIfRequest();
                  setWhatIfEarnedPoints(event.target.value);
                }}
                required
              />
            </label>
            <label>
              Hypothetical points possible
              <input
                type="number"
                min="0.01"
                max="99999999.99"
                step="0.01"
                value={whatIfPossiblePoints}
                onChange={(event) => {
                  invalidateWhatIfRequest();
                  setWhatIfPossiblePoints(event.target.value);
                }}
                required
              />
            </label>
            <div className="row-actions">
              <button type="submit" disabled={projecting}>
                {projecting ? "Calculating..." : "Calculate projection"}
              </button>
              <button type="button" className="secondary-button" onClick={clearWhatIf}>
                Clear
              </button>
            </div>
          </form>
        )}
        <p className="field-help">
          Use up to two decimal places. Earned points may exceed possible points for extra credit.
        </p>
        {whatIfProjection && (
          <div className="what-if-results" aria-live="polite">
            <p><span>Projected course grade</span><strong>{formatPercentage(whatIfProjection.courseAveragePercentage)}</strong></p>
            <p><span>Projected letter grade</span><strong>{whatIfProjection.letterGrade}</strong></p>
            <p><span>Projected cumulative GPA</span><strong>{whatIfProjection.cumulativeGpa.toFixed(2)}</strong></p>
          </div>
        )}
        {whatIfError && <p className="error" role="alert">{whatIfError}</p>}
      </section>

      {course.categories.length > 0 && (
        <section className="grade-breakdown" aria-labelledby="grade-breakdown-heading">
          <h3 id="grade-breakdown-heading">Current grade breakdown</h3>
          <p className="muted">
            This is a current grade, not a final grade. Categories without assignments are excluded,
            and graded category weights are normalized to 100%.
          </p>
          {!course.configurationComplete && (
            <p className="calculation-warning">
              Category weights currently total {formatPercentage(course.totalWeight)}. Configure
              100% before treating this as a complete course setup.
            </p>
          )}
          <div className="grade-table-wrapper">
            <table className="grade-table">
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Average</th>
                  <th scope="col">Course weight</th>
                  <th scope="col">Current-grade share</th>
                  <th scope="col">Contribution</th>
                </tr>
              </thead>
              <tbody>
                {course.categories.map((category) => (
                  <tr key={category.id}>
                    <th scope="row">{category.name}</th>
                    <td>
                      {category.averagePercentage === null
                        ? "No grade"
                        : formatPercentage(category.averagePercentage)}
                    </td>
                    <td>{formatPercentage(category.weightPercentage)}</td>
                    <td>
                      {category.effectiveWeightPercentage === null
                        ? "—"
                        : formatPercentage(category.effectiveWeightPercentage)}
                    </td>
                    <td>
                      {category.currentGradeContribution === null
                        ? "—"
                        : `${category.currentGradeContribution.toFixed(2)} points`}
                    </td>
                  </tr>
                ))}
              </tbody>
              {course.currentAveragePercentage !== null && (
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={4}>Current course average</th>
                    <td>{formatPercentage(course.currentAveragePercentage)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>
      )}

      <h2>Categories</h2>
      {course.categories.length === 0 ? (
        <p className="muted">No categories yet. Add the first one below.</p>
      ) : (
        <div className="category-list">
          {course.categories.map((category) => (
            <CategoryRow key={category.id} category={category} onChanged={handleRealDataChanged} />
          ))}
        </div>
      )}

      <form className="form-grid add-category" onSubmit={addCategory}>
        <h3>Add category</h3>
        <label>
          Category name
          <input name="categoryName" maxLength={100} required />
        </label>
        <label>
          Weight (%)
          <input name="weightPercentage" type="number" min="0.01" max="100" step="0.01" required />
        </label>
        <button type="submit">Add category</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

export function Dashboard({ user, onLogout }: { user: User; onLogout: () => Promise<void> }) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<Course>();
  const [cumulativeGpa, setCumulativeGpa] = useState<number | null>(null);
  const [gradedCreditHours, setGradedCreditHours] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showSharing, setShowSharing] = useState(false);
  const [sharingActive, setSharingActive] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [sharingLoading, setSharingLoading] = useState(false);
  const [sharingError, setSharingError] = useState("");

  async function loadCourses() {
    const body = await apiRequest("/api/courses");
    setCourses(body.courses ?? []);
    setCumulativeGpa(body.cumulativeGpa ?? null);
    setGradedCreditHours(body.gradedCreditHours ?? 0);
  }

  async function refreshSelectedCourse() {
    if (!selectedCourse) {
      await loadCourses();
      return;
    }

    const body = await apiRequest(`/api/courses/${selectedCourse.id}`);
    setSelectedCourse(body.course);
    await loadCourses();
  }

  useEffect(() => {
    loadCourses()
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : "Unable to load courses.");
      })
      .finally(() => setLoading(false));
  }, []);

  async function addCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      setError("");
      await apiRequest("/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("courseName"),
          term: data.get("term"),
          creditHours: Number(data.get("creditHours")),
        }),
      });
      form.reset();
      await loadCourses();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to add course.");
    }
  }

  async function openCourse(courseId: string) {
    try {
      const body = await apiRequest(`/api/courses/${courseId}`);
      setSelectedCourse(body.course);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load course.");
    }
  }

  async function deleteCourse(course: Course) {
    if (!window.confirm(`Delete ${course.name}, its categories, and all assignments?`)) {
      return;
    }

    try {
      await apiRequest(`/api/courses/${course.id}`, { method: "DELETE" });
      await loadCourses();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to delete course.");
    }
  }

  async function openSharing() {
    if (showSharing) {
      setShowSharing(false);
      return;
    }

    setShowSharing(true);
    setSharingLoading(true);
    setSharingError("");
    try {
      const body = await apiRequest("/api/shares");
      setSharingActive(Boolean(body.active));
    } catch (requestError) {
      setSharingError(
        requestError instanceof Error ? requestError.message : "Unable to load sharing status.",
      );
    } finally {
      setSharingLoading(false);
    }
  }

  async function generateShareLink() {
    setSharingLoading(true);
    setSharingError("");
    try {
      const body = await apiRequest("/api/shares", { method: "POST" });
      if (!body.token) {
        throw new Error("The server did not return a sharing link.");
      }
      setSharingActive(true);
      setShareUrl(`${window.location.origin}/#/share/${body.token}`);
    } catch (requestError) {
      setSharingError(
        requestError instanceof Error ? requestError.message : "Unable to create sharing link.",
      );
    } finally {
      setSharingLoading(false);
    }
  }

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      setSharingError("Unable to copy automatically. Select and copy the link instead.");
    }
  }

  async function revokeShareLink() {
    setSharingLoading(true);
    setSharingError("");
    try {
      await apiRequest("/api/shares", { method: "DELETE" });
      setSharingActive(false);
      setShareUrl("");
    } catch (requestError) {
      setSharingError(
        requestError instanceof Error ? requestError.message : "Unable to revoke sharing link.",
      );
    } finally {
      setSharingLoading(false);
    }
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">Grade Tracker</p>
          <h1>Courses</h1>
          <p className="muted">Signed in as {user.email}</p>
        </div>
        <div className="row-actions">
          <button type="button" className="secondary-button" onClick={openSharing}>
            {showSharing ? "Close sharing" : "Share access"}
          </button>
          <button type="button" onClick={onLogout}>Log out</button>
        </div>
      </header>

      {showSharing && (
        <section className="dashboard-panel sharing-panel" aria-labelledby="sharing-heading">
          <h2 id="sharing-heading">Share read-only access</h2>
          {sharingLoading ? (
            <p className="muted">Updating sharing...</p>
          ) : (
            <>
              <p>
                {sharingActive
                  ? "Sharing is active. Creating a new link invalidates the previous link."
                  : "Create a secret link for an advisor or parent. Anyone with the link can use it."}
              </p>
              {sharingActive && !shareUrl && (
                <p className="muted">
                  The current secret cannot be displayed again. Replace the link to get a new copy.
                </p>
              )}
              {shareUrl && (
                <label>
                  Sharing link
                  <input value={shareUrl} readOnly onFocus={(event) => event.currentTarget.select()} />
                </label>
              )}
              <div className="row-actions">
                <button type="button" onClick={generateShareLink}>
                  {sharingActive ? "Replace sharing link" : "Create sharing link"}
                </button>
                {shareUrl && (
                  <button type="button" className="secondary-button" onClick={copyShareLink}>
                    Copy link
                  </button>
                )}
                {sharingActive && (
                  <button type="button" className="danger-button" onClick={revokeShareLink}>
                    Revoke sharing
                  </button>
                )}
              </div>
            </>
          )}
          {sharingError && <p className="error" role="alert">{sharingError}</p>}
        </section>
      )}

      {selectedCourse ? (
        <CourseDetail
          key={`${selectedCourse.id}-${selectedCourse.updatedAt}`}
          course={selectedCourse}
          onBack={() => setSelectedCourse(undefined)}
          onChanged={refreshSelectedCourse}
        />
      ) : (
        <>
          <section className="gpa-summary" aria-label="Cumulative GPA">
            <div>
              <p className="eyebrow">Cumulative GPA</p>
              <p className="gpa-value">
                {loading ? "—" : cumulativeGpa === null ? "No GPA yet" : cumulativeGpa.toFixed(2)}
              </p>
            </div>
            <p className="muted">
              {gradedCreditHours > 0
                ? `Based on ${gradedCreditHours} graded credit hours.`
                : "Courses without grades are not included."}
            </p>
          </section>

          {loading ? (
            <p className="muted">Loading courses...</p>
          ) : (
            <div className="dashboard-grid">
              <section className="dashboard-panel">
                <h2>Your courses</h2>
                {courses.length === 0 ? (
                  <p className="muted">You have not added any courses yet.</p>
                ) : (
                  <div className="course-list">
                    {courses.map((course) => (
                      <article className="course-card" key={course.id}>
                        <div className="course-card-heading">
                          <h3>{course.name}</h3>
                          {course.currentAveragePercentage === null ? (
                            <span className="grade-badge empty">No grade yet</span>
                          ) : (
                            <span className="grade-badge">
                              {formatPercentage(course.currentAveragePercentage)} · {course.letterGrade}
                            </span>
                          )}
                        </div>
                        <p>{course.term} · {course.creditHours} credit hours</p>
                        <p>{course.totalWeight}% configured</p>
                        {course.currentAveragePercentage !== null && (
                          <p className="field-help">
                            Based on categories representing{" "}
                            {formatPercentage(course.gradedWeightPercentage)} of course weight.
                          </p>
                        )}
                        <div className="row-actions">
                          <button type="button" onClick={() => openCourse(course.id)}>Manage</button>
                          <button type="button" className="danger-button" onClick={() => deleteCourse(course)}>Delete</button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="dashboard-panel">
                <h2>Add course</h2>
                <form className="form-grid" onSubmit={addCourse}>
                  <label>
                    Course name
                    <input name="courseName" maxLength={150} required />
                  </label>
                  <label>
                    Term
                    <input name="term" maxLength={100} placeholder="Fall 2026" required />
                  </label>
                  <label>
                    Credit hours
                    <input name="creditHours" type="number" min="0.5" max="30" step="0.5" required />
                  </label>
                  <button type="submit">Add course</button>
                </form>
              </section>
            </div>
          )}
        </>
      )}

      {error && <p className="error" role="alert">{error}</p>}
    </main>
  );
}

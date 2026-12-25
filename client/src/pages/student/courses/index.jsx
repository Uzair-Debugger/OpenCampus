import { useState, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, X, BookOpen } from "lucide-react";
import { filterOptions, sortOptions } from "@/config";
import { fetchStudentViewCourseListService } from "@/services";
import { cover, label, price } from "./course-info";
import "./discovery.css";

const filters = {
  category: "Subject",
  level: "Level",
  primaryLanguage: "Language",
};
function Filters({ params, update }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState([]);
  const selected = Object.keys(filters).flatMap((key) =>
    (params.get(key) || "")
      .split(",")
      .filter(Boolean)
      .map((id) => ({ key, id })),
  );
  function apply(list) {
    const values = {};
    for (const key of Object.keys(filters))
      values[key] = list
        .filter((f) => f.key === key)
        .map((f) => f.id)
        .join(",");
    update(values);
    dialog.current.close();
  }
  return (
    <>
      <button
        className="filter-button"
        onClick={() => {
          setDraft(selected);
          dialog.current.showModal();
        }}
      >
        <SlidersHorizontal />
        Filters{selected.length > 0 && " (" + selected.length + ")"}
      </button>
      <dialog ref={dialog} aria-labelledby="filter-title">
        <div className="spread">
          <h2 id="filter-title">Filter courses</h2>
          <button
            aria-label="Close filters"
            onClick={() => dialog.current.close()}
          >
            <X />
          </button>
        </div>
        <div className="filter-body">
          {Object.entries(filters).map(([key, title]) => (
            <fieldset key={key}>
              <legend>{title}</legend>
              {filterOptions[key].map(({ id, label }) => (
                <label key={id}>
                  <input
                    type="checkbox"
                    checked={draft.some((f) => f.key === key && f.id === id)}
                    onChange={(e) =>
                      setDraft(
                        e.target.checked
                          ? [...draft, { key, id }]
                          : draft.filter((f) => f.key !== key || f.id !== id),
                      )
                    }
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        <div className="spread">
          <button onClick={() => setDraft([])}>Clear all</button>
          <button className="pine-action" onClick={() => apply(draft)}>
            Apply filters
          </button>
        </div>
      </dialog>
      {selected.length > 0 && (
        <div className="chips">
          {selected.map((f) => (
            <button
              key={f.key + f.id}
              aria-label={"Remove " + label(f.key, f.id)}
              onClick={() => apply(selected.filter((item) => item !== f))}
            >
              {label(f.key, f.id)} <X />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export default function StudentViewCoursesPage() {
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const query = params.toString();
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const search = params.get("search") || "";
  const [term, setTerm] = useState(search);
  useEffect(() => setTerm(search), [search]);
  const sort = params.get("sortBy") || sortOptions[0].id;
  function update(values) {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [k, v] of Object.entries(values))
      if (v) next.set(k, v);
      else next.delete(k);
    setParams(next);
  }
  useEffect(() => {
    let live = true;
    setResult(null);
    const request = new URLSearchParams(query);
    request.set("limit", "9");
    request.set("page", String(page));
    request.set("sortBy", sort);
    fetchStudentViewCourseListService(request.toString())
      .then((r) => {
        if (!r.success) throw new Error();
        if (live) setResult(r);
      })
      .catch(() => {
        if (live) setResult({ failed: true });
      });
    return () => {
      live = false;
    };
  }, [query, page, sort, retry]);
  const total = result?.meta?.total ?? result?.data?.length;
  function changePage(n) {
    update({ page: String(n) });
    window.scrollTo(0, 0);
  }
  return (
    <main className="campus discovery">
      <div className="campus-wrap">
        <section className="explore-banner">
          <h1>Explore courses</h1>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              update({ search: e.currentTarget.term.value.trim() });
            }}
          >
            <Search />
            <input
              name="term"
              type="search"
              value={term}
              aria-label="Search catalog"
              placeholder="Search by course or topic"
              onChange={(e) => {
                setTerm(e.target.value);
                if (search && !e.target.value) update({ search: "" });
              }}
            />
            <button>Search</button>
          </form>
        </section>
        <div className="catalog-tools">
          <Filters params={params} update={update} />
          <span role="status">
            {total != null
              ? total + (total === 1 ? " course" : " courses")
              : ""}
          </span>
          <select
            aria-label="Sort courses"
            value={sort}
            onChange={(e) => update({ sortBy: e.target.value })}
          >
            {sortOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        {!result ? (
          <p role="status">Finding courses…</p>
        ) : result.failed ? (
          <div role="alert">
            We couldn’t load the catalog.{" "}
            <button onClick={() => setRetry((i) => i + 1)}>Try again</button>
          </div>
        ) : !result.data.length ? (
          <section className="no-results">
            <h2>No courses found</h2>
            <p>Try another topic or clear your filters.</p>
            <button className="pine-action" onClick={() => setParams({})}>
              Show all courses
            </button>
          </section>
        ) : (
          <div className="shelf">
            {result.data.map((c) => (
              <Link
                key={c._id}
                className="tile"
                to={"/course/details/" + c._id}
                state={{ catalog: "/courses" + (query ? "?" + query : "") }}
              >
                <img
                  alt=""
                  src={c.image || cover(c)}
                  onError={(e) => {
                    if (e.target.getAttribute("src") !== cover(c))
                      e.target.src = cover(c);
                  }}
                />
                <div>
                  <small>{label("category", c.category)}</small>
                  <h3>{c.title}</h3>
                  <p>{c.instructorName}</p>
                  <footer>
                    <span>
                      <BookOpen />
                      {c.curriculum?.length || 0} lessons{" "}
                      {c.level && " · " + label("level", c.level)}
                    </span>
                    <strong>{price(c.pricing)}</strong>
                  </footer>
                </div>
              </Link>
            ))}
          </div>
        )}
        {result?.meta?.pages > 1 && (
          <nav aria-label="Catalog pages">
            <button disabled={page <= 1} onClick={() => changePage(page - 1)}>
              Previous
            </button>
            Page {page} of {result.meta.pages}
            <button
              disabled={page >= result.meta.pages}
              onClick={() => changePage(page + 1)}
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </main>
  );
}

import { useEffect, useState } from "react";
import { fetchStudentViewCourseListService } from "@/services";

export function useCatalog(query, enabled = true) {
  const [state, setState] = useState({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    setState({ loading: true });
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetchStudentViewCourseListService(
            new URLSearchParams({ search: query, limit: 6 }).toString(),
          );
          if (!response.success) throw new Error();
          if (current) setState({ items: response.data });
        } catch {
          if (current) setState({ failed: true });
        }
      },
      query ? 250 : 0,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, enabled, attempt]);
  return { ...state, retry: () => retry((n) => n + 1) };
}

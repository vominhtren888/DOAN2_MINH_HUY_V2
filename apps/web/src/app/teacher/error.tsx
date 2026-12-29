"use client";

import { ErrorFallback } from "@/components/portal/error-fallback";

export default function TeacherError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorFallback error={error} reset={reset} homeHref="/teacher/dashboard" homeLabel="Về Tổng quan Giáo viên" />;
}

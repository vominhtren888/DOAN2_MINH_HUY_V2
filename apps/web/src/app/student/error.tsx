"use client";

import { ErrorFallback } from "@/components/portal/error-fallback";

export default function StudentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorFallback error={error} reset={reset} homeHref="/student/dashboard" homeLabel="Về Tổng quan Học viên" />;
}

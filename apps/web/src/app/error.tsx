"use client";

import { ErrorFallback } from "@/components/portal/error-fallback";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorFallback error={error} reset={reset} homeHref="/" homeLabel="Về trang chủ" />;
}

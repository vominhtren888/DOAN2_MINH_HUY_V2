"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button } from "@/components/portal/form";
import { send } from "@/lib/send";

export function NutHoanThanh({ lessonId, enrollmentId }: { lessonId: number; enrollmentId: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <>
      <button
        type="button"
        disabled={pending}
        className={`${button} w-full py-3 sm:w-auto`}
        onClick={async () => {
          setPending(true);
          const err = await send(`student/lessons/${lessonId}/complete`, { enrollmentId });
          setError(err);
          setPending(false);
          if (!err) router.refresh();
        }}
      >
        Đã học xong
      </button>
      <p role="alert" className="mt-2 text-stop empty:hidden">{error}</p>
    </>
  );
}

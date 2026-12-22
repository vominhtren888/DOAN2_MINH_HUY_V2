import { Download, ExternalLink, FileText } from "lucide-react";
import { yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";

export default async function TaiLieuHocTap() {
  await yeuCauDangNhap("STUDENT");
  const sb = await supabaseServer();
  const [modulesRes, lessonsRes, resourcesRes] = await Promise.all([
    sb.from("learning_modules").select("id,title,order").eq("isPublished", true).order("order"),
    sb.from("lessons").select("id,moduleId,title,order").eq("isPublished", true).order("order"),
    sb.from("learning_resources").select("id,lessonId,title,type,url,order").order("order"),
  ]);

  const lessonsByModule = new Map<number, { id: number; title: string }[]>();
  for (const l of lessonsRes.data ?? []) {
    const arr = lessonsByModule.get(l.moduleId) ?? [];
    arr.push(l);
    lessonsByModule.set(l.moduleId, arr);
  }

  const resByLesson = new Map<number, { id: number; title: string; type: string; url: string }[]>();
  for (const r of resourcesRes.data ?? []) {
    const arr = resByLesson.get(r.lessonId) ?? [];
    arr.push(r);
    resByLesson.set(r.lessonId, arr);
  }

  const groups = (modulesRes.data ?? [])
    .map((m) => {
      const items = (lessonsByModule.get(m.id) ?? []).flatMap((l) => resByLesson.get(l.id) ?? []);
      return { id: m.id, title: m.title, items };
    })
    .filter((g) => g.items.length > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Tài liệu học tập</h1>
        <p className="mt-1 text-sm text-slate-500">
          Xem trực tiếp hoặc tải về các tài liệu PDF và học liệu do trung tâm cung cấp.
        </p>
      </div>

      {groups.length ? (
        <div className="space-y-5">
          {groups.map((g) => (
            <section
              key={g.id}
              className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm"
            >
              <div className="border-b border-slate-100 bg-slate-50 px-5 py-3">
                <h2 className="text-base font-bold text-slate-900">{g.title}</h2>
              </div>
              <ul className="divide-y divide-slate-100">
                {g.items.map((item) => {
                  const isPdf = item.type === "PDF" || item.url.toLowerCase().includes(".pdf");
                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${
                            isPdf ? "bg-rose-50 text-rose-600" : "bg-sky-50 text-sky-600"
                          }`}
                        >
                          <FileText className="size-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{item.title}</p>
                          <p className="text-xs text-slate-500">{isPdf ? "Tài liệu PDF" : item.type}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                        >
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                          Xem trực tiếp
                        </a>
                        <a
                          href={item.url}
                          download
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0279b8] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                        >
                          <Download className="size-3.5" aria-hidden="true" />
                          Tải về
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileText className="mx-auto size-10 text-slate-300" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Trung tâm chưa đăng tải tài liệu PDF nào. Bạn quay lại sau nhé!
          </p>
        </div>
      )}
    </div>
  );
}

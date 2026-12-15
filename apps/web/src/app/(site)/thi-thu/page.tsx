import type { Metadata } from "next";
import Link from "next/link";
import { DanhSachHoiDap, TheKhoaHoc } from "@/components/blocks";
import { Section, wrap } from "@/components/ui";
import { getClasses, getSiteInfo } from "@/lib/api";

export const metadata: Metadata = { title: "Thi thử lý thuyết hạng B và C1" };

// Cấu trúc đề khớp cấu hình seed (BR20); đổi cấu hình trong Admin thì sửa ở đây
const DE = {
  B: { cau: 30, phut: 20, dat: 27, bo: 20, xe: "Ô tô số sàn và số tự động" },
  C1: { cau: 35, phut: 22, dat: 32, bo: 18, xe: "Ô tô tải hạng C1" },
} as const;
type Hang = keyof typeof DE;
const HANG = Object.keys(DE) as Hang[];

// Ô chọn hạng là radio thuần; phần dưới ẩn/hiện bằng :has, không cần JavaScript
const HIEN: Record<Hang, string> = {
  B: "hidden group-has-[input[value=B]:checked]/thi:block",
  C1: "hidden group-has-[input[value=C1]:checked]/thi:block",
};

const HOI = [
  ["Thi lý thuyết hạng B gồm bao nhiêu câu?", "Đề thi thử gồm 30 câu, làm trong 20 phút, đạt từ 27 câu và không sai câu điểm liệt."],
  ["Thi lý thuyết hạng C1 gồm bao nhiêu câu?", "Đề thi thử gồm 35 câu, làm trong 22 phút, đạt từ 32 câu và không sai câu điểm liệt."],
  ["Câu điểm liệt là gì?", "Là câu về tình huống mất an toàn nghiêm trọng. Trả lời sai một câu điểm liệt thì bài thi không đạt, dù đủ số câu đúng."],
  ["Kết quả thi thử có phải kết quả chính thức không?", "Không. Đây là kết quả luyện tập, không thay cho kỳ sát hạch."],
  ["Không có tài khoản có thi thử được không?", "Được. Khách làm đề ngẫu nhiên hoặc bộ đề và xem đáp án ngay, nhưng kết quả không được lưu. Học viên đăng nhập thì có lộ trình, câu hay làm sai và lịch sử thi."],
].map(([question, answer], id) => ({ id, question, answer }));

function SoBuoc({ n, children }: { n: number; children: string }) {
  return (
    <h2 className="flex items-center gap-3 text-xl font-extrabold">
      <span className="flex size-10 items-center justify-center rounded-full bg-marking text-navy">{n}</span>
      {children}
    </h2>
  );
}

const O = "block rounded-2xl border p-5";
// Nút vào phòng thi: viền dày, đổi màu khi trỏ vào, lún khi bấm (nhấc lên lấy từ globals.css)
const NUT_THI = "mt-3 block rounded-2xl border-4 border-sign p-5 active:border-navy";

export default async function Page() {
  const [classes, info] = await Promise.all([getClasses(), getSiteInfo()]);
  return (
    <>
      <div className="bg-mist pt-12 pb-16">
        <div className={`${wrap} group/thi max-w-5xl`}>
          <h1 className="text-center text-3xl font-extrabold text-sign sm:text-5xl">
            Thi thử lý thuyết bằng lái xe hạng B và C1
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-center">
            Bộ 600 câu hỏi, 60 câu điểm liệt, chấm điểm ngay sau khi nộp. Dùng được trên điện thoại và máy tính.
          </p>

          <fieldset className="mt-10 rounded-2xl border-2 border-sign bg-white p-5 sm:p-8">
            <legend className="sr-only">Chọn hạng bằng muốn thi</legend>
            <SoBuoc n={1}>Chọn hạng bằng bạn muốn thi</SoBuoc>
            <div className="mt-5 grid grid-cols-2 gap-4">
              {HANG.map((h) => (
                <label
                  key={h}
                  className="cursor-pointer rounded-xl border-2 border-slate-200 bg-mist p-4 text-center text-navy has-checked:border-sign has-checked:bg-sign has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-marking"
                >
                  <input type="radio" name="hang" value={h} defaultChecked={h === "B"} className="sr-only" />
                  <span className="block text-2xl font-extrabold">{h}</span>
                  <span className="text-sm">{DE[h].xe}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-10">
            <SoBuoc n={2}>Chọn cách ôn luyện</SoBuoc>
          </div>
          <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <h3 className="font-extrabold">Thi thử ngay, không cần đăng nhập</h3>
              {HANG.map((h) => (
                <div key={h} className={HIEN[h]}>
                  <Link href={`/thi-thu/lam-bai?hang=${h}`} className={`${NUT_THI} bg-sign text-white hover:border-marking hover:bg-navy`}>
                    <span className="block text-lg font-extrabold">Thi thử đề ngẫu nhiên</span>
                    {DE[h].cau} câu, {DE[h].phut} phút, chấm điểm ngay
                  </Link>
                  <Link href={`/thi-thu/lam-bai?hang=${h}&bo=1`} className={`${NUT_THI} bg-white text-navy hover:border-marking hover:bg-sign hover:text-white`}>
                    <span className="block text-lg font-extrabold">Thi theo {DE[h].bo} bộ đề</span>
                    Chọn một bộ đề bất kỳ
                  </Link>
                </div>
              ))}
              <p className="mt-3 text-sm">Khách làm bài không được lưu kết quả.</p>
            </div>
            <div>
              <h3 className="font-extrabold">Thêm cho học viên (cần đăng nhập)</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {[
                  ["/student/exams", "Thi theo lộ trình", "Đi hết từng bộ đề, biết đề nào đã đạt", "border-blue-200 bg-blue-50"],
                  ["/student/practice-questions?tab=wrong", "Câu hay làm sai", "Ôn lại những câu bạn từng sai", "border-amber-200 bg-amber-50"],
                  ["/student/exams", "Lịch sử thi thử", "Xem lại từng bài đã nộp", "border-violet-200 bg-violet-50"],
                  ["/student/practice-questions", "Ôn theo chương", "600 câu, có đáp án và câu điểm liệt", "border-emerald-200 bg-emerald-50"],
                ].map(([href, ten, mo, mau]) => (
                  <Link key={ten} href={href} className={`${O} ${mau} text-navy`}>
                    <span className="block text-lg font-extrabold">{ten}</span>
                    {mo}
                  </Link>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-6 text-center text-sm">
            Chưa có tài khoản học viên? <Link href="/dang-ky" className="font-semibold text-sign underline">Đăng ký học</Link>
          </p>
        </div>
      </div>

      <Section title="Khóa học đang mở đăng ký">
        <TheKhoaHoc classes={classes} info={info} />
      </Section>

      <Section title="Câu hỏi về thi lý thuyết" tone="mist">
        <DanhSachHoiDap faqs={HOI} />
        <p className="mt-6 text-center text-sm">
          Cấu trúc đề theo <Link href="/quy-dinh-moi" className="text-sign underline">Quy định mới</Link>
        </p>
      </Section>
    </>
  );
}

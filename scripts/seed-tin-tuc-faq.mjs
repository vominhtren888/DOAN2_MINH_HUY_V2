// Nạp idempotent chuyên mục, 5 bài Tin tức và 10 câu Hỏi đáp lên Supabase trong apps/web/.env.local.
// Chạy từ thư mục export-supabase:  node scripts/seed-tin-tuc-faq.mjs
// Chạy lại được: bài viết khớp theo slug, FAQ khớp theo câu hỏi; nội dung được cập nhật, không tạo trùng.
// Số liệu lấy từ docs/Minh_Huy_File_Chot_Trien_Khai_v2.md và database (courses, fee_installments, dat_requirements, exam_configs).
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(new URL("../apps/web/.env.local", import.meta.url));
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
assert(url?.includes(".supabase.co"), "NEXT_PUBLIC_SUPABASE_URL phải trỏ tới Supabase Cloud");
assert(/^[\x21-\x7e]+$/.test(key ?? ""), "Thiếu hoặc sai định dạng SUPABASE_SERVICE_ROLE_KEY");

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const ok = async (q, label) => {
  const { data, error } = await q;
  if (error) throw new Error(`[${label}] ${error.message}`);
  return data;
};
console.log("Ghi vào", url);

const CHUYEN_MUC = [
  { slug: "huong-dan", name: "Hướng dẫn học viên" },
  { slug: "thong-bao", name: "Thông báo trung tâm" },
];

const BAI_VIET = [
  {
    slug: "hoc-phi-hang-b-hang-c1-chia-hai-dot",
    category: "thong-bao",
    title: "Học phí hạng B và C1 tại Minh Huy: trọn gói, đóng hai đợt",
    summary: "Hạng B 16.500.000đ, hạng C1 18.500.000đ, chia hai đợt bằng nhau, đã gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình.",
    daysAgo: 2,
    content: `Trung tâm Minh Huy đào tạo hai hạng giấy phép lái xe: hạng B (số sàn và số tự động) và hạng C1 (số sàn).

Học phí trọn gói:
- Hạng B: 16.500.000đ, chia hai đợt, mỗi đợt 8.250.000đ.
- Hạng C1: 18.500.000đ, chia hai đợt, mỗi đợt 9.250.000đ.

Học phí đã gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình.

Đợt 1 đóng ngay khi đăng ký. Đợt 2 đóng trước khi thi. Học viên có thể đóng online qua PayOS hoặc đóng trực tiếp tại quầy.

Mỗi giờ tập sa hình thêm ngoài gói là 500.000đ.

Muốn biết chi tiết, bạn gọi hotline 0813 005 590 hoặc đăng ký ngay trên trang web.`,
  },
  {
    slug: "cach-dang-ky-khoa-hoc-va-kich-hoat-tai-khoan",
    category: "huong-dan",
    title: "Đăng ký khóa học và kích hoạt tài khoản học viên",
    summary: "Điền form đăng ký, nhận mã hồ sơ, đóng Đợt 1 để mở toàn bộ chức năng học tập trên web.",
    daysAgo: 5,
    content: `Các bước đăng ký tại Minh Huy:
1. Vào trang Đăng ký, chọn hạng B hoặc C1, điền thông tin và đồng ý xử lý dữ liệu cá nhân.
2. Nhận mã hồ sơ sau khi gửi. Bạn có thể tra cứu lại tiến độ hồ sơ bằng mã này ở trang Tra cứu hồ sơ.
3. Tư vấn viên liên hệ, hướng dẫn hồ sơ và xác nhận.
4. Đóng Đợt 1 (qua PayOS hoặc tại quầy).

Sau khi đóng đủ Đợt 1, tài khoản được kích hoạt. Khi đó bạn mới học được lý thuyết, thi thử, xem lịch tập và theo dõi tiến độ DAT. Chưa đóng đủ Đợt 1 thì các mục này tạm khóa.

Nếu quên mật khẩu, hãy liên hệ trung tâm để quản trị viên đặt lại mật khẩu.`,
  },
  {
    slug: "bo-600-cau-hoi-ly-thuyet-va-thi-thu-online",
    category: "huong-dan",
    title: "Ôn bộ 600 câu hỏi lý thuyết và thi thử online",
    summary: "Một bộ 600 câu dùng chung cho hạng B và C1. Thi thử theo cấu trúc đề của từng hạng, sai câu điểm liệt là không đạt.",
    daysAgo: 8,
    content: `Web Minh Huy có bộ 600 câu hỏi lý thuyết dùng chung cho hạng B và C1, kèm các bộ đề thi thử để bạn làm quen với cấu trúc đề.

Cấu trúc đề thi thử:
- Hạng B: 30 câu, 20 phút, đạt từ 27 câu.
- Hạng C1: 35 câu, 22 phút, đạt từ 32 câu.
- Sai câu điểm liệt là không đạt, dù tổng điểm đủ.

Khách chưa đăng ký vẫn thi thử được trên trang Thi thử online. Học viên đã kích hoạt tài khoản còn xem được lịch sử làm bài và danh sách câu hay sai để ôn lại.

Điều kiện bàn giao hồ sơ sang bước thi: hoàn thành từ 70% bài học và thi thử đạt.`,
  },
  {
    slug: "moc-dat-toi-thieu-hang-b-va-c1",
    category: "huong-dan",
    title: "Mốc quãng đường và thời gian DAT tối thiểu của từng hạng",
    summary: "B số tự động 710 km, B số sàn 810 km, C1 825 km; đều phải có giờ chạy ban đêm.",
    daysAgo: 11,
    content: `DAT là dữ liệu quãng đường và thời gian tập lái thực tế của học viên. Trung tâm Minh Huy theo dõi tiến độ DAT của bạn ngay trên web.

Mốc tối thiểu theo từng khóa:
- Hạng B số tự động: 710 km, 12 giờ.
- Hạng B số sàn: 810 km, 20 giờ.
- Hạng C1 số sàn: 825 km, 24 giờ.

Cả ba đều bắt buộc có giờ chạy ban đêm.

Dữ liệu DAT được ghi rõ nguồn: nhập từ file hoặc do giáo viên nhập tay cho học viên mình phụ trách. Bạn xem được số km, số giờ và phần trăm hoàn thành trong mục DAT của tài khoản học viên.`,
  },
  {
    slug: "lich-khai-giang-va-thoi-gian-hoc",
    category: "thong-bao",
    title: "Lịch khai giảng và thời gian học dự kiến",
    summary: "Khai giảng thường kỳ vào ngày 1–15 hằng tháng; thời gian học khoảng 2,5–3 tháng.",
    daysAgo: 14,
    content: `Trung tâm Minh Huy khai giảng thường kỳ vào ngày 1–15 hằng tháng. Thời gian học khoảng 2,5–3 tháng.

Lịch các khóa sắp khai giảng được cập nhật ở trang Lịch khai giảng. Bạn có thể đăng ký trước để giữ chỗ.

Địa chỉ: 20B/8 Khóm 21, Phường Bạc Liêu, Tỉnh Cà Mau.
Giờ làm việc: linh hoạt, vui lòng gọi trước khi đến. Hotline: 0813 005 590.`,
  },
];

const FAQ = [
  ["Về khóa học", "Trung tâm đào tạo những hạng giấy phép lái xe nào?", "Trung tâm Minh Huy chỉ đào tạo hạng B (số sàn và số tự động) và hạng C1 (số sàn)."],
  ["Về khóa học", "Bao lâu thì khai giảng và học trong bao lâu?", "Trung tâm khai giảng thường kỳ vào ngày 1–15 hằng tháng. Thời gian học khoảng 2,5–3 tháng."],
  ["Học phí", "Học phí hạng B và hạng C1 là bao nhiêu?", "Hạng B là 16.500.000đ, hạng C1 là 18.500.000đ. Học phí trọn gói, đã gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình."],
  ["Học phí", "Học phí đóng một lần hay chia đợt?", "Học phí chia hai đợt bằng nhau. Hạng B mỗi đợt 8.250.000đ, hạng C1 mỗi đợt 9.250.000đ. Đợt 1 đóng ngay khi đăng ký, Đợt 2 đóng trước khi thi."],
  ["Học phí", "Tập thêm giờ sa hình thì tính phí thế nào?", "Giờ tập sa hình thêm ngoài gói tính 500.000đ mỗi giờ."],
  ["Tài khoản học viên", "Khi nào tài khoản học viên được kích hoạt?", "Khi bạn đóng đủ Đợt 1, qua PayOS hoặc trực tiếp tại quầy. Sau đó bạn mới học được lý thuyết, thi thử, xem lịch tập và theo dõi DAT. Chưa đóng đủ Đợt 1 thì các mục này tạm khóa."],
  ["Tài khoản học viên", "Tôi quên mật khẩu thì làm sao?", "Hãy liên hệ trung tâm (hotline 0813 005 590) để quản trị viên đặt lại mật khẩu cho bạn."],
  ["Thi lý thuyết", "Thi thử lý thuyết trên web có cấu trúc thế nào?", "Hạng B gồm 30 câu, 20 phút, đạt từ 27 câu. Hạng C1 gồm 35 câu, 22 phút, đạt từ 32 câu. Sai câu điểm liệt là không đạt. Bộ câu hỏi gồm 600 câu dùng chung cho cả hai hạng."],
  ["Thực hành và DAT", "Mốc quãng đường DAT tối thiểu là bao nhiêu?", "Hạng B số tự động: 710 km, 12 giờ. Hạng B số sàn: 810 km, 20 giờ. Hạng C1 số sàn: 825 km, 24 giờ. Cả ba đều bắt buộc có giờ chạy ban đêm."],
  ["Thi sát hạch", "Trung tâm có tự tổ chức thi sát hạch không?", "Không. Khi học viên đủ điều kiện, trung tâm bàn giao hồ sơ sang Trường để tổ chức thi sát hạch."],
];

// 1. Chuyên mục
const catId = {};
for (const c of CHUYEN_MUC) {
  const [da] = await ok(db.from("categories").select("id").eq("slug", c.slug), `select category ${c.slug}`);
  if (da) {
    await ok(db.from("categories").update({ name: c.name, updatedAt: new Date().toISOString() }).eq("id", da.id), `update category ${c.slug}`);
    catId[c.slug] = da.id;
  } else {
    const moi = await ok(db.from("categories").insert({ slug: c.slug, name: c.name, updatedAt: new Date().toISOString() }).select("id").single(), `insert category ${c.slug}`);
    catId[c.slug] = moi.id;
  }
}

// 2. Bài viết (đã xuất bản)
for (const p of BAI_VIET) {
  const publishedAt = new Date(Date.now() - p.daysAgo * 86400000).toISOString();
  const row = { slug: p.slug, title: p.title, summary: p.summary, content: p.content, categoryId: catId[p.category], publishedAt, updatedAt: new Date().toISOString() };
  const [da] = await ok(db.from("posts").select("id").eq("slug", p.slug), `select post ${p.slug}`);
  if (da) await ok(db.from("posts").update(row).eq("id", da.id), `update post ${p.slug}`);
  else await ok(db.from("posts").insert(row), `insert post ${p.slug}`);
}

// 3. Hỏi đáp
for (const [i, [group, question, answer]] of FAQ.entries()) {
  const row = { group, question, answer, order: i + 1, updatedAt: new Date().toISOString() };
  const [da] = await ok(db.from("faqs").select("id").eq("question", question), `select faq ${i + 1}`);
  if (da) await ok(db.from("faqs").update(row).eq("id", da.id), `update faq ${i + 1}`);
  else await ok(db.from("faqs").insert(row), `insert faq ${i + 1}`);
}

const [{ count: soBai }, { count: soFaq }, { count: soMuc }] = await Promise.all([
  db.from("posts").select("id", { count: "exact", head: true }).not("publishedAt", "is", null).lte("publishedAt", new Date().toISOString()),
  db.from("faqs").select("id", { count: "exact", head: true }),
  db.from("categories").select("id", { count: "exact", head: true }),
]);
console.log(`Xong: ${soMuc} chuyên mục, ${soBai} bài đã xuất bản, ${soFaq} câu hỏi đáp.`);

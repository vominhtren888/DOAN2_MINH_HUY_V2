// Thêm dữ liệu mẫu [TEST] cho intakes, classes, vehicles. Chỉ INSERT, chạy lại không trùng (ON CONFLICT DO NOTHING).
// Chạy từ thư mục gốc:
//   Cloud (cần `npx supabase login`):  SUPABASE_PROJECT_REF=<ref> node scripts/seed-du-lieu-demo-cloud.mjs
//   Cục bộ (cần `npx supabase start`): node scripts/seed-du-lieu-demo-cloud.mjs
// Lưu ý: đợt khai giảng OPEN hiện trên trang công khai.
import { execFileSync } from "node:child_process";

const ref = process.env.SUPABASE_PROJECT_REF;
if (ref !== undefined && !/^[a-z]{20}$/.test(ref)) throw new Error("SUPABASE_PROJECT_REF phải là 20 chữ cái thường, không kèm https://");

// shortcut: ngày cố định để chạy lại không sinh thêm đợt; đổi ngày khi các đợt này đã qua.
const SQL = `do $do$ begin
  insert into public.intakes ("licenseClassCode", "startDate", capacity) values
    ('B', '2027-01-05', 30), ('B', '2027-02-05', 30), ('C1', '2027-01-10', 20)
    on conflict ("licenseClassCode", "startDate") do nothing;

  insert into public.classes (code, name, "licenseClassCode", "intakeId", "startDate")
    select v.code, v.name, v.hang, i.id, i."startDate"
    from (values ('TEST-B-2701', '[TEST] Lớp B tháng 01/2027', 'B', date '2027-01-05'),
                 ('TEST-B-2702', '[TEST] Lớp B tháng 02/2027', 'B', date '2027-02-05'),
                 ('TEST-C1-2701', '[TEST] Lớp C1 tháng 01/2027', 'C1', date '2027-01-10')) v(code, name, hang, ngay)
    join public.intakes i on i."licenseClassCode" = v.hang and i."startDate" = v.ngay
    on conflict (code) do nothing;

  insert into public.vehicles (plate, "licenseClassCode", transmission, note) values
    ('TEST-B-01', 'B', 'AUTO', '[TEST] Xe mẫu'), ('TEST-B-02', 'B', 'MANUAL', '[TEST] Xe mẫu'),
    ('TEST-C1-01', 'C1', 'MANUAL', '[TEST] Xe mẫu')
    on conflict (plate) do nothing;
end $do$`;

const query = (sql, ...them) =>
  execFileSync("npx", ["supabase", "db", "query", "--agent", "no", ...(ref ? [`--remote=${ref}`, "--yes"] : []), ...them, sql], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

query(SQL);
console.log(query("select (select count(*) from intakes) as intakes, (select count(*) from classes) as classes, (select count(*) from vehicles) as vehicles"));

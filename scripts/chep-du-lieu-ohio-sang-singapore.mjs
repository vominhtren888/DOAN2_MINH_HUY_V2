// Chép toàn bộ dữ liệu từ DB cũ (OLD_DATABASE_URL, chỉ đọc) sang DB mới (DATABASE_URL), DB mới phải trống, đã migrate, chưa seed.
// Chạy: node --env-file=apps/api/.env scripts/chep-du-lieu-ohio-sang-singapore.mjs
import assert from 'node:assert';
import { Prisma, PrismaClient } from '@prisma/client';

const { OLD_DATABASE_URL: cu, DATABASE_URL: moi } = process.env;
assert(cu && moi && cu !== moi, 'Cần OLD_DATABASE_URL và DATABASE_URL khác nhau');
const nguon = new PrismaClient({ datasources: { db: { url: cu } } });
const dich = new PrismaClient({ datasources: { db: { url: moi } } });

const models = Prisma.dmmf.datamodel.models;
const ten = new Set(models.map((m) => m.name));
// Sắp thứ tự: bảng được tham chiếu trước, bảng giữ khóa ngoại sau
const xong = new Set(), thuTu = [];
while (thuTu.length < models.length) {
  const truoc = thuTu.length;
  for (const m of models) {
    if (xong.has(m.name)) continue;
    const phuThuoc = m.fields.filter((f) => f.relationFromFields?.length && ten.has(f.type) && f.type !== m.name).map((f) => f.type);
    if (phuThuoc.every((d) => xong.has(d))) { xong.add(m.name); thuTu.push(m); }
  }
  assert(thuTu.length > truoc, 'Vòng phụ thuộc giữa các bảng, cần xử lý tay');
}
const bang = (m) => m.dbName ?? m.name;
const dg = (m) => m.name[0].toLowerCase() + m.name.slice(1);

try {
  // DB đích phải trống (schema vừa tạo lại bằng migrate deploy, chưa seed): bảng audit_logs chặn xóa/TRUNCATE.
  const kq = [];
  for (const m of thuTu) {
    const rows = await nguon[dg(m)].findMany();
    for (let i = 0; i < rows.length; i += 500) await dich[dg(m)].createMany({ data: rows.slice(i, i + 500) });
    for (const f of m.fields.filter((f) => f.isId && f.type === 'Int' && f.default?.name === 'autoincrement')) {
      await dich.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('"${bang(m)}"','${f.name}'), COALESCE((SELECT MAX("${f.name}") FROM "${bang(m)}"),0)+1, false)`);
    }
    const d = await dich[dg(m)].count();
    kq.push([m.name, rows.length, d]);
  }
  console.table(kq.map(([bang, cu, moi]) => ({ bang, ohio: cu, singapore: moi, khop: cu === moi })));
  assert(kq.every(([, a, b]) => a === b), 'Có bảng lệch số dòng');
  console.log('Chép xong, mọi bảng khớp số dòng');
} finally { await nguon.$disconnect(); await dich.$disconnect(); }

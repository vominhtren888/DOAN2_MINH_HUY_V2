// Thử ràng buộc viết tay. Chỉ chạy trên database TẠM: CHECK_DATABASE_URL=... node prisma/check-constraints.mjs
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';

const url = process.env.CHECK_DATABASE_URL;
assert(url && url !== process.env.DATABASE_URL, 'Cần CHECK_DATABASE_URL trỏ tới database tạm');
const db = new PrismaClient({ datasourceUrl: url });
const run = (sql) => db.$executeRawUnsafe(sql);
const rejects = async (sql, pattern) => {
  await assert.rejects(run(sql), pattern, sql);
};

try {
  await run(`INSERT INTO license_classes (code,name,vehicles,"minAge","validityYears","trainingHoursManual","trainingHoursAuto","trainingKm") VALUES ('T','test','test',18,10,1,1,1)`);
  await run(`INSERT INTO courses (id,"licenseClassCode",transmission,tuition,description) VALUES (901,'T','MANUAL',1,'test')`);
  const reg = (id, status) => `INSERT INTO registrations (id,code,"fullName","birthDate",phone,"nationalId","nationalIdHash",address,"consentAt","feeSchedule","courseId",status) VALUES (${id},'TEST${id}','test','2000-01-01','0','x','same','test',now(),'{1}',901,'${status}')`;
  await run(reg(901, 'REJECTED'));
  await run(reg(902, 'NEW')); // hồ sơ bị từ chối không chặn đăng ký lại
  await rejects(reg(903, 'APPROVED'), /23505/);
  await rejects(reg(904, 'STUDYING'), /23514/);

  await run(`INSERT INTO users (id,email,"passwordHash",name,role) VALUES (901,'t@test.invalid','x','test','TEACHER'),(902,'s@test.invalid','x','test','STUDENT')`);
  await run(`INSERT INTO teacher_profiles (id,"userId") VALUES (901,901)`);
  await run(`INSERT INTO student_profiles (id,"userId") VALUES (901,902)`);
  await run(`INSERT INTO enrollments (id,"studentId","registrationId") VALUES (901,901,902)`);

  const assign = `INSERT INTO teacher_assignments ("enrollmentId","teacherId","assignedById") VALUES (901,901,901)`;
  await run(assign);
  await rejects(assign, /23505/);

  const schedule = (from, to, status = 'SCHEDULED') => `INSERT INTO practice_schedules ("enrollmentId","teacherId","startsAt","endsAt",status,"createdById") VALUES (901,901,'${from}','${to}','${status}',901)`;
  await run(schedule('2030-01-01 08:00', '2030-01-01 10:00'));
  await run(schedule('2030-01-01 10:00', '2030-01-01 11:00')); // nối tiếp không phải trùng
  await run(schedule('2030-01-01 09:00', '2030-01-01 10:00', 'CANCELLED'));
  await rejects(schedule('2030-01-01 09:00', '2030-01-01 10:00'), /23P01/);
  await rejects(schedule('2030-01-02 10:00', '2030-01-02 09:00'), /23514|22000/);

  await run(`INSERT INTO classes (id,code,name,"licenseClassCode","startDate") VALUES (901,'TEST901','test','T','2030-01-01')`);
  const theory = (from, to, room = "'P1'") => `INSERT INTO theory_schedules ("classId","teacherId","startsAt","endsAt",room,"createdById") VALUES (901,901,'${from}','${to}',${room},901)`;
  await run(theory('2030-01-03 08:00', '2030-01-03 10:00'));
  await rejects(theory('2030-01-03 09:00', '2030-01-03 11:00'), /23P01/);
  await rejects(theory('2030-01-04 08:00', '2030-01-04 10:00', 'NULL'), /23514/);

  await run(`INSERT INTO dat_import_jobs (id,source) VALUES (901,'MANUAL')`);
  await run(`INSERT INTO dat_raw_records (id,"importJobId","dedupKey",payload) VALUES (901,901,'a','{}'),(902,901,'b','{}')`);
  await rejects(`UPDATE dat_raw_records SET payload='{"x":1}' WHERE id=901`, /chỉ được ghi thêm/);
  await rejects(`DELETE FROM dat_raw_records WHERE id=901`, /chỉ được ghi thêm/);
  const dat = (id, night) => `INSERT INTO dat_sessions ("rawRecordId",source,"enrollmentId","startedAt","endedAt","distanceMeters","durationSeconds","nightSeconds",verification) VALUES (${id},'MANUAL',901,'2030-01-01 08:00','2030-01-01 09:00',1000,3600,${night},'VERIFIED')`;
  await rejects(dat(901, 3601), /23514/);
  await run(dat(901, 'NULL'));
  await rejects(dat(902, 0), /23P01/);

  await run(`INSERT INTO audit_logs (action,entity,"entityId") VALUES ('test','test','1')`);
  await rejects(`DELETE FROM audit_logs`, /chỉ được ghi thêm/);
  console.log('OK: các ràng buộc hoạt động');
} finally {
  await db.$disconnect();
}

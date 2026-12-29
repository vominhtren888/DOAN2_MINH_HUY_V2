import dynamic from "next/dynamic";
import { gearbox } from "@/lib/api";
import { yeuCauDangNhap } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase";
import type { CourseRevenueGroup, FinancialStudentRow } from "./financial-report-client";

const BaoCaoTaiChinhClient = dynamic(
  () => import("./financial-report-client").then((m) => m.BaoCaoTaiChinhClient),
  {
    loading: () => (
      <div className="h-[460px] animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
    ),
  },
);

export default async function TrangHocPhiHoaDon() {
  const [, sb] = await Promise.all([yeuCauDangNhap("ADMIN"), supabaseServer()]);
  const [classesRes, enrollRes, regsRes, coursesRes, paysRes] = await Promise.all([
    sb.from("lop_hoc").select("id, code, name, licenseClassCode, startDate").order("startDate", { ascending: false }),
    sb.from("ghi_danh").select("id, registrationId, classId, status"),
    sb
      .from("ho_so_dang_ky")
      .select("id, code, fullName, phone, courseId, feeSchedule, status")
      .not("status", "in", "(CANCELLED,REJECTED)")
      .order("id", { ascending: false }),
    sb.from("khoa_hoc").select("id, licenseClassCode, transmission, tuition"),
    sb
      .from("giao_dich_thanh_toan")
      .select("id, registrationId, amount, channel, status, paidAt, createdAt")
      .eq("status", "PAID")
      .order("paidAt", { ascending: false }),
  ]);

  const classById = new Map((classesRes.data ?? []).map((c) => [c.id, c]));
  const enrollByRegId = new Map((enrollRes.data ?? []).map((e) => [e.registrationId, e]));
  const courseById = new Map((coursesRes.data ?? []).map((c) => [c.id, c]));

  const paysByRegId = new Map<
    number,
    { id: number; amount: number; channel: "PAYOS" | "CASH" | "BANK_TRANSFER"; paidAt: string }[]
  >();
  for (const p of paysRes.data ?? []) {
    const list = paysByRegId.get(p.registrationId) ?? [];
    list.push({
      id: p.id,
      amount: Number(p.amount ?? 0),
      channel: p.channel as "PAYOS" | "CASH" | "BANK_TRANSFER",
      paidAt: p.paidAt ? `${p.paidAt}Z` : `${p.createdAt}Z`,
    });
    paysByRegId.set(p.registrationId, list);
  }

  const groupMap = new Map<string, CourseRevenueGroup>();

  for (const c of classesRes.data ?? []) {
    const key = `class-${c.id}`;
    groupMap.set(key, {
      courseKey: key,
      classId: c.id,
      code: c.code,
      name: c.name,
      licenseClassCode: c.licenseClassCode,
      students: [],
      paidCount: 0,
      unpaidCount: 0,
      payosRevenue: 0,
      cashRevenue: 0,
      totalRevenue: 0,
    });
  }

  for (const reg of regsRes.data ?? []) {
    const enroll = enrollByRegId.get(reg.id);
    const cls = enroll?.classId ? classById.get(enroll.classId) : undefined;
    const course = courseById.get(reg.courseId);
    const key = cls ? `class-${cls.id}` : "unassigned";

    if (!groupMap.has(key)) {
      groupMap.set(key, {
        courseKey: key,
        classId: null,
        code: "CHUA-XEP-KHOA",
        name: "Hồ sơ chưa xếp khóa học",
        licenseClassCode: "",
        students: [],
        paidCount: 0,
        unpaidCount: 0,
        payosRevenue: 0,
        cashRevenue: 0,
        totalRevenue: 0,
      });
    }
    const group = groupMap.get(key)!;
    const regPays = paysByRegId.get(reg.id) ?? [];
    const paidAmount = regPays.reduce((s, p) => s + p.amount, 0);
    const totalFee =
      Array.isArray(reg.feeSchedule) && reg.feeSchedule.length
        ? reg.feeSchedule.reduce((s: number, n: number) => s + Number(n || 0), 0)
        : Number(course?.tuition ?? 2000);
    const debt = Math.max(0, totalFee - paidAmount);
    const paid = totalFee > 0 && paidAmount >= totalFee;

    for (const p of regPays) {
      if (p.channel === "PAYOS") group.payosRevenue += p.amount;
      else group.cashRevenue += p.amount;
      group.totalRevenue += p.amount;
    }
    if (paid) group.paidCount += 1;
    else group.unpaidCount += 1;

    const row: FinancialStudentRow = {
      registrationId: reg.id,
      enrollmentId: enroll?.id ?? null,
      code: reg.code,
      fullName: reg.fullName,
      phone: reg.phone ?? "",
      licenseClassCode: course?.licenseClassCode ?? cls?.licenseClassCode ?? "",
      transmissionLabel: course ? gearbox[course.transmission as "MANUAL" | "AUTO"] : "",
      totalFee,
      paidAmount,
      debt,
      paid,
      latestPayment: regPays[0] ?? null,
    };
    group.students.push(row);
  }

  const groups = [...groupMap.values()].filter((g) => g.students.length > 0 || g.classId !== null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Học phí &amp; Hóa đơn</h1>
        <p className="mt-1 text-sm text-slate-500">
          Quản lý học phí, xác nhận đóng tiền mặt tại trung tâm và cấp quyền đã thanh toán để mở khóa chức năng học tập cho tài khoản học viên, xem biên nhận và in hóa đơn PDF khổ A4.
        </p>
      </div>

      <BaoCaoTaiChinhClient groups={groups} />
    </div>
  );
}

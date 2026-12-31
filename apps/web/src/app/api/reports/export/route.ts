import { createDecipheriv } from "node:crypto";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { type AppRole, xacThucPhienServer } from "../../dat/_auth";
import { buildCsv, buildXlsx, type SheetInput } from "../../dat/_spreadsheet";

function giaiMaCccd(stored: string | null | undefined): string | null {
  if (!stored) return null;
  const trimmed = stored.trim();
  if (/^\d{9,12}$/.test(trimmed)) return trimmed;

  const rawKey = process.env.NATIONAL_ID_ENC_KEY ?? "";
  const keyBuf = Buffer.from(rawKey, "base64");
  if (keyBuf.length !== 32) return null;

  try {
    const raw = Buffer.from(trimmed, "base64");
    if (raw.length <= 28) return null;
    const decipher = createDecipheriv("aes-256-gcm", keyBuf, raw.subarray(0, 12), {
      authTagLength: 16,
    });
    decipher.setAuthTag(raw.subarray(12, 28));
    const plain = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString(
      "utf8",
    );
    return plain || null;
  } catch {
    return null;
  }
}

// BR24: chỉ ADMIN được xuất CCCD đầy đủ; mọi vai trò khác bắt buộc che dạng 079200******
function dinhDangCccdTheoVaiTro(stored: string | null | undefined, role: AppRole): string {
  const plain = giaiMaCccd(stored);
  if (role === "ADMIN") return plain ?? "";
  if (plain && plain.length >= 6) return `${plain.slice(0, 6)}******`;
  return "******";
}

function thangGioVN(isoOrNull: string | null | undefined): string | null {
  if (!isoOrNull) return null;
  const normalized =
    isoOrNull.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(isoOrNull) ? isoOrNull : `${isoOrNull}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).slice(0, 7);
}

function dauThangGioVN(monthsBack: number): string {
  const nowVn = new Date(Date.now() + 7 * 3600_000);
  const startUtc = new Date(
    Date.UTC(nowVn.getUTCFullYear(), nowVn.getUTCMonth() - monthsBack + 1, 1) - 7 * 3600_000,
  );
  return startUtc.toISOString();
}

// PostgREST trả tối đa max_rows (1000) dòng mỗi lần và không báo khi cắt: đọc tới khi hết. Truy vấn phải có thứ tự ổn định.
// shortcut: phân trang theo offset, dòng thêm vào giữa lúc xuất có thể lặp; chuyển sang keyset nếu dữ liệu lớn
async function docHet<T>(
  taoTruyVan: () => {
    range(from: number, to: number): PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
  },
): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await taoTruyVan().range(out.length, out.length + 999);
    if (error) throw new Error(error.message);
    if (!data?.length) return out;
    for (const row of data) out.push(row);
  }
}

// Danh sách id dài làm URL của .in() quá cỡ: chia lô
async function docTheoId<T>(ids: number[], doc: (lo: number[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    for (const row of await doc(ids.slice(i, i + 200))) out.push(row);
  }
  return out;
}

export async function GET(req: Request) {
  try {
    return await xuatBaoCao(req);
  } catch (err) {
    unstable_rethrow(err); // tín hiệu prerender của Next không phải lỗi xuất
    console.error("Xuất báo cáo lỗi:", err instanceof Error ? err.message : err);
    return NextResponse.json({ message: "Không đọc đủ dữ liệu để xuất báo cáo." }, { status: 500 });
  }
}

async function xuatBaoCao(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN", "TEACHER"]);
  if (!auth.ok) return auth.response;
  const { actor, adminDb } = auth;

  const url = new URL(req.url);
  const rawMonths = Number(url.searchParams.get("months") ?? 12);
  const months = [6, 12, 24].includes(rawMonths) ? rawMonths : 12;
  const format = (url.searchParams.get("format") ?? "xlsx").toLowerCase() === "csv" ? "csv" : "xlsx";
  const requestedType = (url.searchParams.get("type") ?? "").toLowerCase();

  if (requestedType) {
    const allowedByRole: Record<AppRole, string[]> = {
      ADMIN: ["all", "admissions", "finance", "training"],
      CONSULTANT: [],
      ACCOUNTANT: [],
      TEACHER: ["training"],
      STUDENT: [],
    };
    if (!allowedByRole[actor.role].includes(requestedType)) {
      return NextResponse.json(
        { message: "Vai trò hiện tại không được xuất loại báo cáo này." },
        { status: 403 },
      );
    }
  }

  const fromIso = dauThangGioVN(months);
  const sheets: SheetInput[] = [];
  let exportedNationalIdCount = 0;

  // Tải danh mục gói học và đợt đóng chuẩn để tính công nợ & trạng thái kích hoạt BR27
  const [{ data: coursesData }, { data: installmentsData }, { data: datReqData }] = await Promise.all([
    adminDb.from("khoa_hoc").select("id, licenseClassCode, transmission, tuition"),
    adminDb
      .from("dot_dong_hoc_phi")
      .select("courseId, order, amount")
      .order("order", { ascending: true }),
    adminDb.from("dinh_muc_dat").select("licenseClassCode, transmission, minKm, minHours, requiresNight"),
  ]);

  const courseById = new Map((coursesData ?? []).map((c) => [c.id, c]));
  const firstInstallmentByCourse = new Map<number, number>();
  for (const fi of installmentsData ?? []) {
    if (!firstInstallmentByCourse.has(fi.courseId)) {
      firstInstallmentByCourse.set(fi.courseId, fi.amount);
    }
  }
  const datReqByKey = new Map(
    (datReqData ?? []).map((r) => [`${r.licenseClassCode}:${r.transmission}`, r]),
  );

  if (actor.role === "ADMIN" || actor.role === "CONSULTANT") {
    const wantAdmissions =
      actor.role === "CONSULTANT" || !requestedType || requestedType === "all" || requestedType === "admissions";
    if (wantAdmissions) {
      const [regs, consults] = await Promise.all([
        docHet(() =>
          adminDb
            .from("ho_so_dang_ky")
            .select(
              "id, code, fullName, birthDate, phone, email, nationalId, courseId, status, leadSource, nextCallbackAt, createdAt",
            )
            .order("createdAt", { ascending: false })
            .order("id", { ascending: false }),
        ),
        docHet(() =>
          adminDb
            .from("yeu_cau_tu_van")
            .select("id, fullName, phone, licenseClass, message, handled, createdAt")
            .order("createdAt", { ascending: false })
            .order("id", { ascending: false }),
        ),
      ]);

      const regRows = (regs ?? []).map((r) => {
        const c = courseById.get(r.courseId);
        const cccd = dinhDangCccdTheoVaiTro(r.nationalId, actor.role);
        if (actor.role === "ADMIN" && cccd) exportedNationalIdCount++;
        return [
          r.code,
          r.fullName,
          r.birthDate,
          r.phone,
          r.email ?? "",
          cccd,
          c?.licenseClassCode ?? "",
          c?.transmission ?? "",
          r.status,
          r.leadSource ?? "",
          r.nextCallbackAt ?? "",
          r.createdAt,
        ];
      });

      sheets.push({
        name: "Tuyen_sinh",
        rows: [
          [
            "Mã hồ sơ",
            "Họ và tên",
            "Ngày sinh",
            "Số điện thoại",
            "Email",
            "CCCD",
            "Hạng",
            "Hộp số",
            "Trạng thái",
            "Nguồn khách",
            "Hẹn gọi lại",
            "Ngày đăng ký",
          ],
          ...regRows,
        ],
      });

      sheets.push({
        name: "Tu_van",
        rows: [
          ["Mã", "Họ và tên", "Số điện thoại", "Hạng quan tâm", "Lời nhắn", "Đã xử lý", "Ngày gửi"],
          ...(consults ?? []).map((c) => [
            c.id,
            c.fullName,
            c.phone,
            c.licenseClass ?? "",
            c.message ?? "",
            c.handled ? "Đã xử lý" : "Chờ xử lý",
            c.createdAt,
          ]),
        ],
      });
    }
  }

  if (actor.role === "ADMIN" || actor.role === "ACCOUNTANT") {
    const wantFinance =
      actor.role === "ACCOUNTANT" || !requestedType || requestedType === "all" || requestedType === "finance";
    if (wantFinance) {
      // ACCOUNTANT không được xuất ngày sinh (DATABASE.md mục 4) và CCCD bắt buộc che 079200******
      const [regs, payments] = await Promise.all([
        docHet(() =>
          adminDb
            .from("ho_so_dang_ky")
            .select("id, code, fullName, phone, nationalId, courseId, feeSchedule, status, createdAt")
            .order("createdAt", { ascending: false })
            .order("id", { ascending: false }),
        ),
        docHet(() =>
          adminDb
            .from("giao_dich_thanh_toan")
            .select("id, registrationId, orderCode, installment, amount, channel, status, transactionRef, paidAt, createdAt")
            .order("id", { ascending: false }),
        ),
      ]);

      const paidByReg = new Map<number, number>();
      for (const p of payments ?? []) {
        if (p.status === "PAID") {
          paidByReg.set(p.registrationId, (paidByReg.get(p.registrationId) ?? 0) + p.amount);
        }
      }

      const regById = new Map((regs ?? []).map((r) => [r.id, r]));
      const financeRows = (regs ?? []).map((r) => {
        const c = courseById.get(r.courseId);
        const schedule = r.feeSchedule ?? [];
        const totalTuition =
          schedule.length > 0
            ? schedule.reduce((sum, x) => sum + x, 0)
            : (c?.tuition ?? 0);
        const dot1 = schedule[0] ?? firstInstallmentByCourse.get(r.courseId) ?? 0;
        const paid = paidByReg.get(r.id) ?? 0;
        const activeReg = r.status !== "CANCELLED" && r.status !== "REJECTED";
        const debt = activeReg ? Math.max(0, totalTuition - paid) : 0;
        const activated = activeReg && paid >= dot1;
        const cccd = dinhDangCccdTheoVaiTro(r.nationalId, actor.role);
        if (actor.role === "ADMIN" && cccd) exportedNationalIdCount++;

        return [
          r.code,
          r.fullName,
          r.phone,
          cccd,
          c ? `${c.licenseClassCode}-${c.transmission}` : "",
          totalTuition,
          dot1,
          paid,
          debt,
          activated ? "Đã kích hoạt" : "Chờ kích hoạt",
          r.status,
        ];
      });

      sheets.push({
        name: "Tai_chinh",
        rows: [
          [
            "Mã hồ sơ",
            "Họ và tên",
            "Số điện thoại",
            "CCCD",
            "Gói học",
            "Tổng học phí",
            "Mốc Đợt 1",
            "Đã thu",
            "Công nợ",
            "Trạng thái kích hoạt",
            "Trạng thái hồ sơ",
          ],
          ...financeRows,
        ],
      });

      sheets.push({
        name: "Giao_dich",
        rows: [
          [
            "Mã đơn",
            "Mã hồ sơ",
            "Họ và tên",
            "Đợt",
            "Số tiền",
            "Kênh",
            "Trạng thái",
            "Mã tham chiếu",
            "Thời điểm thanh toán",
          ],
          ...(payments ?? []).map((p) => {
            const r = regById.get(p.registrationId);
            return [
              p.orderCode,
              r?.code ?? p.registrationId,
              r?.fullName ?? "",
              p.installment ?? "Trọn gói",
              p.amount,
              p.channel,
              p.status,
              p.transactionRef ?? "",
              p.paidAt ?? p.createdAt,
            ];
          }),
        ],
      });
    }
  }

  if (actor.role === "ADMIN" || actor.role === "TEACHER") {
    const wantTraining =
      actor.role === "TEACHER" || !requestedType || requestedType === "all" || requestedType === "training";
    if (wantTraining) {
      let allowedEnrollmentIds: number[] | null = null;
      if (actor.role === "TEACHER") {
        const { data: tp } = await adminDb
          .from("ho_so_giao_vien")
          .select("id")
          .eq("userId", actor.id)
          .maybeSingle();
        if (!tp) {
          allowedEnrollmentIds = [];
        } else {
          const assigns = await docHet(() =>
            adminDb
              .from("phan_cong_giao_vien")
              .select("enrollmentId")
              .eq("teacherId", tp.id)
              .is("endedAt", null)
              .order("id"),
          );
          allowedEnrollmentIds = assigns.map((a) => a.enrollmentId);
        }
      }

      const enrollmentsQuery = () =>
        adminDb
          .from("ghi_danh")
          .select(
            "id, status, registrationId, classes:lop_hoc!enrollments_classId_fkey(code, name, licenseClassCode), student_profiles:ho_so_hoc_vien!inner(users:nguoi_dung!inner(name, email))",
          )
          .order("id", { ascending: true });

      const rawEnrollments =
        allowedEnrollmentIds === null
          ? await docHet(enrollmentsQuery)
          : await docTheoId(
              [...allowedEnrollmentIds].sort((a, b) => a - b),
              (lo) => docHet(() => enrollmentsQuery().in("id", lo)),
            );

      const enrollmentList = rawEnrollments as unknown as {
        id: number;
        status: string;
        registrationId: number;
        classes: { code: string; name: string; licenseClassCode: string } | null;
        student_profiles: { users: { name: string; email: string } };
      }[];

      const regIds = [...new Set(enrollmentList.map((e) => e.registrationId))];
      const [regsData, paidPayments] = await Promise.all([
        docTheoId(regIds, (lo) =>
          docHet(() =>
            adminDb
              .from("ho_so_dang_ky")
              .select("id, code, phone, nationalId, courseId, feeSchedule, status")
              .in("id", lo)
              .order("id"),
          ),
        ),
        docTheoId(regIds, (lo) =>
          docHet(() =>
            adminDb
              .from("giao_dich_thanh_toan")
              .select("registrationId, amount")
              .eq("status", "PAID")
              .in("registrationId", lo)
              .order("id"),
          ),
        ),
      ]);

      const paidByReg = new Map<number, number>();
      for (const p of paidPayments ?? []) {
        paidByReg.set(p.registrationId, (paidByReg.get(p.registrationId) ?? 0) + p.amount);
      }
      const regMap = new Map((regsData ?? []).map((r) => [r.id, r]));

      // BR27: Giáo viên chỉ thấy học viên đã đóng đủ Đợt 1
      const visibleEnrollments = enrollmentList.filter((e) => {
        if (actor.role === "ADMIN") return true;
        const r = regMap.get(e.registrationId);
        if (!r || r.status === "CANCELLED" || r.status === "REJECTED") return false;
        const dot1 = r.feeSchedule?.[0] ?? firstInstallmentByCourse.get(r.courseId) ?? 0;
        return (paidByReg.get(r.id) ?? 0) >= dot1;
      });

      const enrollIds = visibleEnrollments.map((e) => e.id);
      const [progressData, examData, schedData, datData] = await Promise.all([
        docTheoId(enrollIds, (lo) =>
          docHet(() =>
            adminDb
              .from("tien_do_bai_hoc")
              .select("enrollmentId, completedAt")
              .not("completedAt", "is", null)
              .in("enrollmentId", lo)
              .order("enrollmentId")
              .order("lessonId"),
          ),
        ),
        docTheoId(enrollIds, (lo) =>
          docHet(() =>
            adminDb
              .from("luot_thi_thu")
              .select("enrollmentId, passed, submittedAt")
              .not("submittedAt", "is", null)
              .in("enrollmentId", lo)
              .order("id"),
          ),
        ),
        docTheoId(enrollIds, (lo) =>
          docHet(() =>
            adminDb
              .from("lich_thuc_hanh")
              .select("enrollmentId, practice_sessions:buoi_thuc_hanh(attendance)")
              .in("enrollmentId", lo)
              .order("id"),
          ),
        ),
        docTheoId(enrollIds, (lo) =>
          docHet(() =>
            adminDb
              .from("phien_chay_dat")
              .select("enrollmentId, source, verification, distanceMeters, durationSeconds, nightSeconds")
              .in("enrollmentId", lo)
              .order("id"),
          ),
        ),
      ]);

      const lessonsDone = new Map<number, number>();
      for (const p of progressData ?? []) {
        lessonsDone.set(p.enrollmentId, (lessonsDone.get(p.enrollmentId) ?? 0) + 1);
      }

      const examStats = new Map<number, { total: number; passed: number }>();
      for (const a of examData ?? []) {
        const cur = examStats.get(a.enrollmentId) ?? { total: 0, passed: 0 };
        cur.total++;
        if (a.passed) cur.passed++;
        examStats.set(a.enrollmentId, cur);
      }

      const presentPractice = new Map<number, number>();
      for (const s of (schedData ?? []) as unknown as {
        enrollmentId: number;
        practice_sessions: { attendance: string } | { attendance: string }[] | null;
      }[]) {
        const ps = Array.isArray(s.practice_sessions) ? s.practice_sessions[0] : s.practice_sessions;
        if (ps?.attendance === "PRESENT") {
          presentPractice.set(s.enrollmentId, (presentPractice.get(s.enrollmentId) ?? 0) + 1);
        }
      }

      const datStats = new Map<number, { meters: number; seconds: number; nightSeconds: number }>();
      for (const d of datData ?? []) {
        if (d.verification === "VERIFIED" && d.source !== "MANUAL") {
          const cur = datStats.get(d.enrollmentId) ?? { meters: 0, seconds: 0, nightSeconds: 0 };
          cur.meters += d.distanceMeters;
          cur.seconds += d.durationSeconds;
          cur.nightSeconds += d.nightSeconds ?? 0;
          datStats.set(d.enrollmentId, cur);
        }
      }

      const trainingRows = visibleEnrollments.map((e) => {
        const r = regMap.get(e.registrationId);
        const c = r ? courseById.get(r.courseId) : undefined;
        const req = c ? datReqByKey.get(`${c.licenseClassCode}:${c.transmission}`) : undefined;
        const cccd = dinhDangCccdTheoVaiTro(r?.nationalId, actor.role);
        if (actor.role === "ADMIN" && cccd) exportedNationalIdCount++;
        const ex = examStats.get(e.id) ?? { total: 0, passed: 0 };
        const dat = datStats.get(e.id) ?? { meters: 0, seconds: 0, nightSeconds: 0 };
        const km = Math.round((dat.meters / 1000) * 10) / 10;
        const hours = Math.round((dat.seconds / 3600) * 10) / 10;
        const datDone =
          !!req &&
          km >= req.minKm &&
          hours >= req.minHours &&
          (!req.requiresNight || dat.nightSeconds > 0);

        return [
          e.id,
          r?.code ?? "",
          e.student_profiles.users.name,
          r?.phone ?? "",
          cccd,
          e.classes?.code ?? "",
          c ? `${c.licenseClassCode}-${c.transmission}` : (e.classes?.licenseClassCode ?? ""),
          e.status,
          lessonsDone.get(e.id) ?? 0,
          `${ex.passed}/${ex.total}`,
          presentPractice.get(e.id) ?? 0,
          km,
          hours,
          datDone ? "Đủ mốc" : "Chưa đủ",
        ];
      });

      sheets.push({
        name: actor.role === "TEACHER" ? "Hoc_vien_phu_trach" : "Dao_tao_DAT",
        rows: [
          [
            "Mã ghi danh",
            "Mã hồ sơ",
            "Họ và tên",
            "Số điện thoại",
            "CCCD",
            "Lớp",
            "Gói học",
            "Trạng thái đào tạo",
            "Bài lý thuyết xong",
            "Thi thử (đạt/tổng)",
            "Buổi thực hành có mặt",
            "DAT km xác minh",
            "DAT giờ xác minh",
            "Kết quả DAT",
          ],
          ...trainingRows,
        ],
      });
    }
  }

  if (actor.role === "ADMIN" && (!requestedType || requestedType === "all")) {
    const [regsM, payM, datM] = await Promise.all([
      docHet(() => adminDb.from("ho_so_dang_ky").select("createdAt").gte("createdAt", fromIso).order("id")),
      docHet(() =>
        adminDb
          .from("giao_dich_thanh_toan")
          .select("paidAt, channel, amount")
          .eq("status", "PAID")
          .gte("paidAt", fromIso)
          .order("id"),
      ),
      docHet(() =>
        adminDb
          .from("phien_chay_dat")
          .select("startedAt, source, verification, distanceMeters")
          .neq("verification", "REJECTED")
          .gte("startedAt", fromIso)
          .order("id"),
      ),
    ]);

    const monthly = new Map<
      string,
      { regs: number; payos: number; cash: number; datKmVerified: number }
    >();
    const bucket = (m: string) => {
      if (!monthly.has(m)) monthly.set(m, { regs: 0, payos: 0, cash: 0, datKmVerified: 0 });
      return monthly.get(m)!;
    };

    for (const r of regsM ?? []) {
      const m = thangGioVN(r.createdAt);
      if (m) bucket(m).regs++;
    }
    for (const p of payM ?? []) {
      const m = thangGioVN(p.paidAt);
      if (!m) continue;
      if (p.channel === "PAYOS") bucket(m).payos += p.amount;
      else bucket(m).cash += p.amount;
    }
    for (const d of datM ?? []) {
      const m = thangGioVN(d.startedAt);
      if (m && d.verification === "VERIFIED" && d.source !== "MANUAL") {
        bucket(m).datKmVerified += d.distanceMeters / 1000;
      }
    }

    const sortedMonths = [...monthly.entries()].sort(([a], [b]) => a.localeCompare(b));
    sheets.push({
      name: "Tong_hop_thang",
      rows: [
        ["Tháng (VN)", "Hồ sơ mới", "Thu PayOS (đ)", "Thu tại quầy (đ)", "Km DAT xác minh"],
        ...sortedMonths.map(([m, v]) => [
          m,
          v.regs,
          v.payos,
          v.cash,
          Math.round(v.datKmVerified * 10) / 10,
        ]),
      ],
    });
  }

  // BR24: ADMIN xuất báo cáo có CCCD đầy đủ bắt buộc ghi audit_logs; lỗi ghi nhật ký thì chặn xuất dữ liệu
  if (actor.role === "ADMIN") {
    const { error: auditErr } = await adminDb.from("nhat_ky_thao_tac").insert({
      actorId: actor.id,
      action: "EXPORT_REPORT_WITH_NATIONAL_ID",
      entity: "registrations",
      entityId: "export",
      ip: actor.ip,
      after: {
        role: actor.role,
        fullNationalId: true,
        exportedNationalIdCount,
        sheets: sheets.map((s) => s.name),
        months,
        format,
      },
    });
    if (auditErr) {
      return NextResponse.json(
        { message: "Không ghi được nhật ký kiểm toán, hủy xuất báo cáo CCCD." },
        { status: 500 },
      );
    }
  }

  const stamp = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
  const baseName = `bao-cao-${actor.role.toLowerCase()}-${stamp}`;

  if (format === "csv") {
    const csv = buildCsv(sheets[0]?.rows ?? []);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${baseName}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const xlsxBuffer = buildXlsx(sheets);
  return new NextResponse(new Uint8Array(xlsxBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${baseName}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}

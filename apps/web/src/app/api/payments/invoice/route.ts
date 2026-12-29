import { existsSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import PDFDocument from "pdfkit";
import { docSoTienVnd } from "@/lib/doc-so-tien";
import { xacThucPhienServer } from "../../dat/_auth";

const vnd = (n: number) => `${new Intl.NumberFormat("vi-VN").format(Math.round(n))} đ`;
const fmtDateTime = (iso: string | null | undefined) => {
  if (!iso) return "-";
  const normalized = iso.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(iso) ? iso : `${iso}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
};

const channelLabel = (ch: string) => (ch === "PAYOS" ? "PayOS (VietQR)" : "Tiền mặt / Chuyển khoản");
const transmissionLabel = (t: string) => (t === "AUTO" ? "Số tự động" : "Số sàn");
const contentLabel = (installment: number | null) => {
  void installment;
  return "Học phí trọn gói (đóng toàn bộ 1 lần)";
};

function resolveFontPaths() {
  const candidates = [
    path.join(process.cwd(), "src/assets/fonts"),
    path.join(process.cwd(), "apps/web/src/assets/fonts"),
  ];
  for (const dir of candidates) {
    const regular = path.join(dir, "Roboto-Regular.ttf");
    const bold = path.join(dir, "Roboto-Bold.ttf");
    if (existsSync(regular) && existsSync(bold)) return { regular, bold };
  }
  throw new Error("Không tìm thấy font tiếng Việt (Roboto-Regular.ttf / Roboto-Bold.ttf).");
}

function buildPdfBuffer(render: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
  const { regular, bold } = resolveFontPaths();
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 48,
      info: {
        Title: "Hóa đơn / Biên lai thu học phí - Trung tâm Đào tạo Lái xe Minh Huy",
        Author: "Trung tâm Đào tạo Lái xe Minh Huy",
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.registerFont("Regular", regular);
    doc.registerFont("Bold", bold);
    doc.font("Regular");
    render(doc);
    doc.end();
  });
}

export async function GET(req: Request) {
  const auth = await xacThucPhienServer(req, ["ADMIN", "STUDENT"]);
  if (!auth.ok) return auth.response;
  const { actor, userDb, adminDb: serviceDb } = auth;

  const url = new URL(req.url);
  const paymentIdParam = Number(url.searchParams.get("paymentId") ?? 0);
  const regIdParam = Number(url.searchParams.get("registrationId") ?? 0);

  if (!paymentIdParam && !regIdParam) {
    return NextResponse.json({ message: "Thiếu tham số paymentId hoặc registrationId." }, { status: 400 });
  }

  let registrationId = regIdParam;
  type PaymentRow = {
    id: number;
    registrationId: number;
    orderCode: number;
    installment: number | null;
    amount: number;
    channel: string;
    status: string;
    transactionRef: string | null;
    paidAt: string | null;
    createdAt: string;
    recordedById: number | null;
  };
  let targetPayment: PaymentRow | null = null;

  if (paymentIdParam > 0) {
    const { data: p } = await userDb
      .from("giao_dich_thanh_toan")
      .select(
        "id, registrationId, orderCode, installment, amount, channel, status, transactionRef, paidAt, createdAt, recordedById",
      )
      .eq("id", paymentIdParam)
      .eq("status", "PAID")
      .maybeSingle();

    if (!p) {
      return NextResponse.json({ message: "Không tìm thấy giao dịch đã thanh toán này." }, { status: 404 });
    }
    targetPayment = p;
    registrationId = p.registrationId;
  }

  // Tải thông tin hồ sơ học viên
  const { data: reg } = await userDb
    .from("ho_so_dang_ky")
    .select("id, code, fullName, phone, email, courseId, feeSchedule, status")
    .eq("id", registrationId)
    .maybeSingle();

  if (!reg) {
    return NextResponse.json({ message: "Không tìm thấy hồ sơ học viên." }, { status: 404 });
  }

  // Kiểm tra quyền truy cập của học viên (chỉ xem được hóa đơn của chính mình)
  if (actor.role === "STUDENT") {
    const { data: sp } = await userDb
      .from("ho_so_hoc_vien")
      .select("id")
      .eq("userId", actor.id)
      .maybeSingle();
    const { data: owned } = sp
      ? await userDb
          .from("ghi_danh")
          .select("id")
          .eq("studentId", sp.id)
          .eq("registrationId", reg.id)
          .maybeSingle()
      : { data: null };
    const emailMatch = !!reg.email && reg.email.toLowerCase() === actor.email.toLowerCase();
    if (!owned && !emailMatch) {
      return NextResponse.json({ message: "Bạn không có quyền xem hóa đơn này." }, { status: 403 });
    }
  }

  const [{ data: course }, { data: installments }, { data: allPaid }, { data: settingsRows }] = await Promise.all([
    userDb.from("khoa_hoc").select("licenseClassCode, transmission, tuition").eq("id", reg.courseId).maybeSingle(),
    userDb
      .from("dot_dong_hoc_phi")
      .select("order, amount")
      .eq("courseId", reg.courseId)
      .order("order", { ascending: true }),
    userDb
      .from("giao_dich_thanh_toan")
      .select(
        "id, registrationId, orderCode, installment, amount, channel, status, transactionRef, paidAt, createdAt, recordedById",
      )
      .eq("registrationId", reg.id)
      .eq("status", "PAID")
      .order("paidAt", { ascending: true }),
    userDb.from("cau_hinh_he_thong").select("key, value").in("key", ["center_name", "address", "hotline"]),
  ]);

  const paidList = allPaid ?? [];
  if (!targetPayment && !paidList.length) {
    return NextResponse.json({ message: "Hồ sơ này chưa có giao dịch đã thanh toán." }, { status: 404 });
  }

  const settings = new Map((settingsRows ?? []).map((s) => [s.key, s.value]));
  const centerName = "Trung tâm Đào tạo Lái xe Minh Huy";
  const centerAddress = settings.get("address") ?? "20B/8 Khóm 21, Phường Bạc Liêu, Tỉnh Cà Mau";
  const centerHotline = settings.get("hotline") ?? "0813 005 590";

  const feeSchedule =
    reg.feeSchedule && reg.feeSchedule.length > 0
      ? reg.feeSchedule
      : (installments ?? []).map((i) => i.amount);
  const totalTuition = feeSchedule.length > 0 ? feeSchedule.reduce((a, b) => a + b, 0) : (course?.tuition ?? 0);
  const totalPaid = paidList.reduce((a, p) => a + p.amount, 0);
  const remainingDebt = Math.max(0, totalTuition - totalPaid);

  const recorderId =
    targetPayment?.recordedById ??
    [...paidList].reverse().find((p) => p.recordedById !== null)?.recordedById ??
    null;

  let recorderName: string | null = null;
  if (recorderId) {
    if (recorderId === actor.id) {
      recorderName = actor.name;
    } else {
      const { data: u } = await serviceDb.from("nguoi_dung").select("name").eq("id", recorderId).maybeSingle();
      if (u?.name) recorderName = u.name;
    }
    if (!recorderName) {
      type SummaryWithPayments = {
        id?: number;
        payments?: { status?: string; recordedBy?: { name?: string } | null }[];
      };
      if (targetPayment) {
        const { data } = await userDb.rpc("thanh_toan_bien_nhan", { p_id: targetPayment.id });
        const receipt = data as { recordedBy?: { name?: string } | null } | null;
        if (receipt?.recordedBy?.name) recorderName = receipt.recordedBy.name;
      } else if (actor.role === "STUDENT") {
        const { data } = await userDb.rpc("thanh_toan_cua_toi");
        const summaries = Array.isArray(data) ? (data as SummaryWithPayments[]) : [];
        const matched = summaries.find((s) => s.id === reg.id);
        const found = matched?.payments?.find((p) => p.status === "PAID" && p.recordedBy?.name);
        if (found?.recordedBy?.name) recorderName = found.recordedBy.name;
      } else {
        const { data } = await userDb.rpc("thanh_toan_ho_so", { p_reg: reg.id });
        const summary = data as SummaryWithPayments | null;
        const found = summary?.payments?.find((p) => p.status === "PAID" && p.recordedBy?.name);
        if (found?.recordedBy?.name) recorderName = found.recordedBy.name;
      }
    }
  }
  if (!recorderName) {
    recorderName =
      actor.role === "ADMIN" ? actor.name : "Hệ thống PayOS / Trung tâm";
  }

  const invoiceCode = targetPayment ? `BN-${targetPayment.orderCode}` : `BL-TH-${reg.code}`;
  const issuedAt = fmtDateTime(new Date().toISOString());
  const courseText = course
    ? `Hạng ${course.licenseClassCode} (${transmissionLabel(course.transmission)})`
    : "Đào tạo lái xe ô tô";
  const amountValue = targetPayment ? targetPayment.amount : totalPaid;
  const contentText = targetPayment ? contentLabel(targetPayment.installment) : "Tổng hợp học phí đã nộp";
  const methodText = targetPayment
    ? channelLabel(targetPayment.channel)
    : [...new Set(paidList.map((p) => channelLabel(p.channel)))].join(", ");

  const pdfBuffer = await buildPdfBuffer((doc) => {
    const left = doc.page.margins.left;
    const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const navy = "#0B2545";
    const accent = "#0279B8";
    const muted = "#475569";

    // Khung header trung tâm
    doc.rect(left, 44, width, 4).fill(accent);
    doc.moveDown(0.5);
    doc.fillColor(navy).font("Bold").fontSize(14).text(centerName.toUpperCase(), left, 58, { width });
    doc.fillColor(muted).font("Regular").fontSize(10).text(`Địa chỉ: ${centerAddress}`, left, 78, { width });
    doc.text(`SĐT / Hotline: ${centerHotline}`, left, 93, { width });

    // Tiêu đề hóa đơn
    doc.moveTo(left, 115).lineTo(left + width, 115).strokeColor("#CBD5E1").lineWidth(1).stroke();
    doc
      .fillColor(navy)
      .font("Bold")
      .fontSize(18)
      .text("HÓA ĐƠN / BIÊN LAI THU HỌC PHÍ", left, 130, { width, align: "center" });
    doc
      .fillColor(muted)
      .font("Regular")
      .fontSize(10)
      .text(`Mã hóa đơn: ${invoiceCode}    |    Ngày xuất: ${issuedAt}`, left, 156, {
        width,
        align: "center",
      });

    // Box thông tin học viên
    let y = 186;
    doc.fillColor(navy).font("Bold").fontSize(11).text("I. THÔNG TIN HỌC VIÊN", left, y);
    y += 20;
    doc.rect(left, y, width, 96).fillAndStroke("#F8FAFC", "#CBD5E1");

    const studentRows: [string, string][] = [
      ["Họ và tên:", reg.fullName],
      ["Mã học viên / Hồ sơ:", reg.code],
      ["Số điện thoại:", reg.phone ?? "-"],
      ["Email:", reg.email ?? "-"],
      ["Hạng đào tạo:", courseText],
    ];
    let sy = y + 10;
    for (const [label, val] of studentRows) {
      doc.fillColor(muted).font("Regular").fontSize(10).text(label, left + 14, sy, { width: 150 });
      doc.fillColor("#0F172A").font("Bold").fontSize(10).text(val, left + 170, sy, { width: width - 184 });
      sy += 16;
    }

    // Chi tiết thanh toán
    y += 116;
    doc.fillColor(navy).font("Bold").fontSize(11).text("II. CHI TIẾT THANH TOÁN", left, y);
    y += 20;

    const detailRows: [string, string][] = [
      ["Nội dung thu:", contentText],
      ["Tổng học phí khóa học:", vnd(totalTuition)],
      ["Số tiền thu (bằng số):", vnd(amountValue)],
      ["Số tiền thu (bằng chữ):", docSoTienVnd(amountValue)],
      ["Số tiền còn lại:", remainingDebt > 0 ? vnd(remainingDebt) : "0 đ (Đã hoàn thành học phí)"],
      ["Phương thức thanh toán:", methodText],
      ["Trạng thái thanh toán:", "Đã thanh toán"],
      ["Thu ngân:", recorderName],
    ];
    if (targetPayment?.paidAt) {
      detailRows.push(["Thời điểm thanh toán:", fmtDateTime(targetPayment.paidAt)]);
    }
    if (targetPayment?.transactionRef) {
      detailRows.push(["Mã tham chiếu / Phiếu thu:", targetPayment.transactionRef]);
    }

    for (const [idx, [label, val]] of detailRows.entries()) {
      const rowH = label.includes("bằng chữ") ? 28 : 22;
      if (idx % 2 === 0) doc.rect(left, y, width, rowH).fill("#F8FAFC");
      doc.rect(left, y, width, rowH).strokeColor("#E2E8F0").lineWidth(0.5).stroke();
      doc.fillColor(muted).font("Regular").fontSize(10).text(label, left + 10, y + 6, { width: 165 });
      const isHighlight = label === "Số tiền thu (bằng số):";
      doc
        .fillColor(isHighlight ? "#0B7A3E" : "#0F172A")
        .font(isHighlight || label === "Trạng thái thanh toán:" ? "Bold" : "Regular")
        .fontSize(isHighlight ? 11 : 10)
        .text(val, left + 180, y + 6, { width: width - 190 });
      y += rowH;
    }

    // Nếu là biên lai tổng hợp, in bảng lịch sử các giao dịch đã đóng
    if (!targetPayment && paidList.length > 0) {
      y += 20;
      doc.fillColor(navy).font("Bold").fontSize(11).text("III. CHI TIẾT GIAO DỊCH ĐÃ THU", left, y);
      y += 18;
      const cols = [90, 145, 95, 110, width - 440];
      const headers = ["Mã GD", "Khoản thu", "Số tiền", "Phương thức", "Ngày thu"];
      let cx = left;
      doc.rect(left, y, width, 22).fill("#E6F2FA");
      headers.forEach((h, i) => {
        doc.fillColor(navy).font("Bold").fontSize(9).text(h, cx + 6, y + 6, { width: cols[i] - 10 });
        cx += cols[i];
      });
      y += 22;

      for (const p of paidList) {
        cx = left;
        doc.rect(left, y, width, 20).strokeColor("#E2E8F0").lineWidth(0.5).stroke();
        const vals = [
          String(p.orderCode),
          contentLabel(p.installment),
          vnd(p.amount),
          channelLabel(p.channel),
          fmtDateTime(p.paidAt ?? p.createdAt),
        ];
        vals.forEach((v, i) => {
          doc.fillColor("#0F172A").font("Regular").fontSize(9).text(v, cx + 6, y + 5, { width: cols[i] - 10 });
          cx += cols[i];
        });
        y += 20;
      }
    }

    // Phần chữ ký xác nhận
    let sigY = Math.max(y + 30, doc.page.height - 190);
    if (y + 115 > doc.page.height - 54) {
      doc.addPage();
      sigY = 60;
    }
    const colW = width / 2;
    doc.fillColor(navy).font("Bold").fontSize(11).text("NGƯỜI NỘP TIỀN", left, sigY, { width: colW, align: "center" });
    doc
      .fillColor(muted)
      .font("Regular")
      .fontSize(9)
      .text("(Ký, ghi rõ họ tên)", left, sigY + 15, { width: colW, align: "center" });
    doc
      .fillColor("#0F172A")
      .font("Bold")
      .fontSize(10)
      .text(reg.fullName, left, sigY + 75, { width: colW, align: "center" });

    doc
      .fillColor(navy)
      .font("Bold")
      .fontSize(11)
      .text("ĐẠI DIỆN TRUNG TÂM / THU NGÂN", left + colW, sigY, { width: colW, align: "center" });
    doc
      .fillColor(muted)
      .font("Regular")
      .fontSize(9)
      .text("(Ký, đóng dấu, ghi rõ họ tên)", left + colW, sigY + 15, { width: colW, align: "center" });
    doc
      .fillColor("#0F172A")
      .font("Bold")
      .fontSize(10)
      .text(recorderName, left + colW, sigY + 75, { width: colW, align: "center" });

    // Footer note
    doc
      .fillColor(muted)
      .font("Regular")
      .fontSize(8.5)
      .text(
        "Biên lai được tạo tự động từ hệ thống quản lý đào tạo Trung tâm Đào tạo Lái xe Minh Huy.",
        left,
        doc.page.height - 64,
        { width, align: "center", lineBreak: false },
      );
  });

  const fileName = targetPayment ? `hoa-don-${targetPayment.orderCode}.pdf` : `bien-lai-tong-hop-${reg.code}.pdf`;
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${fileName}"`,
      "cache-control": "no-store",
    },
  });
}

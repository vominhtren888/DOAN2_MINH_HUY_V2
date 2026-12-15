import { BadRequestException } from '@nestjs/common';
import type { DatSource, DatVerification } from '@prisma/client';
import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import { createHash } from 'node:crypto';

// Lớp nguồn độc lập nhà cung cấp: mỗi nguồn đổi dữ liệu của mình về các cột chuẩn bên dưới.
// Đối chiếu, chống trùng, lưu dữ liệu gốc dùng chung cho mọi nguồn.
// Chưa có nhà cung cấp DAT nên chỉ có nguồn file; adapter API viết khi có tài liệu API thật.
export interface BoChuyenDoiNguonDat<Input> {
  readonly source: DatSource;
  read(input: Input): Promise<DongNguonDat[]>;
}

export type DongNguonDat = { line: number; data: Record<string, string> };

// Mẫu cột của dự án (không phải định dạng của nhà cung cấp nào)
export const COT_DAT = [
  'ma_ban_ghi', // mã bản ghi ở nguồn, nếu có
  'ma_ghi_danh',
  'email_hoc_vien',
  'bien_so',
  'ma_thiet_bi',
  'bat_dau',
  'ket_thuc',
  'quang_duong_km',
  'thoi_gian_phut', // trống thì lấy kết thúc - bắt đầu
  'ban_dem_phut', // trống = nguồn không cung cấp, không tự suy ra
] as const;
export const SO_DONG_TOI_DA = 5000;

export type GiaTriDat = {
  startedAt: Date;
  endedAt: Date;
  distanceMeters: number;
  durationSeconds: number;
  nightSeconds: number | null;
};

export type DongDat = GiaTriDat & {
  line: number;
  externalRef: string | null;
  enrollmentId: number | null;
  email: string | null;
  plate: string | null;
  deviceCode: string | null;
  payload: Record<string, string>;
};

export type LoiDong = { line: number; message: string };

function tuBang(table: string[][]): DongNguonDat[] {
  const headers = (table[0] ?? []).map((h) => h.trim().toLowerCase());
  const missing = ['bat_dau', 'ket_thuc', 'quang_duong_km'].filter((c) => !headers.includes(c));
  if (!headers.includes('ma_ghi_danh') && !headers.includes('email_hoc_vien'))
    missing.push('ma_ghi_danh hoặc email_hoc_vien');
  if (missing.length) throw new BadRequestException(`Thiếu cột: ${missing.join(', ')}`);
  const rows = table
    .map((cells, i) => ({
      line: i + 1,
      data: Object.fromEntries(
        headers.flatMap((h, c) => (h ? [[h, (cells[c] ?? '').trim()]] : [])),
      ),
    }))
    .slice(1)
    .filter((row) => Object.values(row.data).some(Boolean));
  if (rows.length > SO_DONG_TOI_DA)
    throw new BadRequestException(`Mỗi file tối đa ${SO_DONG_TOI_DA} dòng`);
  return rows;
}

function chuTrongO(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  // Excel không có múi giờ: exceljs trả giờ ghi trong ô dưới dạng UTC, nên lấy nguyên giờ đó (giờ Việt Nam)
  if (value instanceof Date) return value.toISOString().slice(0, 19);
  if (typeof value !== 'object') return String(value).trim();
  if ('result' in value) return chuTrongO(value.result as ExcelJS.CellValue);
  if ('richText' in value) return value.richText.map((t) => t.text).join('').trim();
  if ('text' in value) return String(value.text).trim();
  return '';
}

export const boChuyenDoiFile: BoChuyenDoiNguonDat<{ fileName: string; buffer: Buffer }> = {
  source: 'FILE',
  async read({ fileName, buffer }) {
    const ext = fileName.toLowerCase().split('.').pop();
    if (ext === 'csv') {
      const parsed = Papa.parse<string[]>(buffer.toString('utf8').replace(/^﻿/, ''));
      const quote = parsed.errors.find((e) => e.type === 'Quotes');
      if (quote) throw new BadRequestException(`Dòng ${(quote.row ?? 0) + 1}: lỗi dấu ngoặc kép`);
      return tuBang(parsed.data);
    }
    if (ext === 'xlsx') {
      const book = new ExcelJS.Workbook();
      try {
        await book.xlsx.load(buffer as unknown as ArrayBuffer);
      } catch {
        throw new BadRequestException('Không đọc được file Excel');
      }
      const sheet = book.worksheets[0];
      if (!sheet) throw new BadRequestException('File Excel không có trang tính');
      const table: string[][] = [];
      for (let n = 1; n <= sheet.rowCount; n++) {
        const row = sheet.getRow(n);
        table.push(Array.from({ length: sheet.columnCount }, (_, c) => chuTrongO(row.getCell(c + 1).value)));
      }
      return tuBang(table);
    }
    throw new BadRequestException('Chỉ nhận file .csv hoặc .xlsx');
  },
};

const ISO = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:\d{2})?$/;
const DMY = /^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2})(?::(\d{2}))?$/;

// Không ghi múi giờ thì hiểu là giờ Việt Nam
export function docThoiGian(text: string): Date | null {
  const iso = ISO.exec(text);
  const dmy = iso ? null : DMY.exec(text);
  if (!iso && !dmy) return null;
  const [y, mo, d, h, mi, s = '00', tz = '+07:00'] = iso
    ? iso.slice(1)
    : [dmy![3], dmy![2], dmy![1], dmy![4], dmy![5], dmy![6]];
  const pad = (x: string) => x.padStart(2, '0');
  // Date tự đẩy 31/02 sang tháng sau, nên tự kiểm tra ngày giờ có thật
  const days = new Date(Date.UTC(+y, +mo, 0)).getUTCDate();
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > days || +h > 23 || +mi > 59 || +s > 59) return null;
  return new Date(`${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${mi}:${pad(s)}${tz}`);
}

const num = (text: string) =>
  text === '' ? null : Number(text.includes('.') ? text : text.replace(',', '.'));

export function kiemTraGiaTri(v: GiaTriDat): string | null {
  const span = (v.endedAt.getTime() - v.startedAt.getTime()) / 1000;
  if (span <= 0) return 'Giờ kết thúc phải sau giờ bắt đầu';
  if (span > 24 * 3600) return 'Một phiên không quá 24 giờ';
  if (v.distanceMeters < 0) return 'Quãng đường không được âm';
  if (v.durationSeconds <= 0 || v.durationSeconds > span)
    return 'Thời gian lái phải lớn hơn 0 và không vượt quá khoảng bắt đầu - kết thúc';
  if (v.nightSeconds !== null && (v.nightSeconds < 0 || v.nightSeconds > v.durationSeconds))
    return 'Thời gian ban đêm không hợp lệ';
  return null;
}

export function chuanHoaDong({ line, data }: DongNguonDat): DongDat | LoiDong {
  const get = (key: (typeof COT_DAT)[number]) => data[key] ?? '';
  const fail = (message: string) => ({ line, message });
  const enrollmentId = get('ma_ghi_danh') ? Number(get('ma_ghi_danh')) : null;
  if (enrollmentId !== null && !(Number.isInteger(enrollmentId) && enrollmentId > 0))
    return fail('Mã ghi danh không hợp lệ');
  const email = get('email_hoc_vien').toLowerCase() || null;
  if (enrollmentId === null && !email) return fail('Thiếu mã ghi danh hoặc email học viên');
  const startedAt = docThoiGian(get('bat_dau'));
  const endedAt = docThoiGian(get('ket_thuc'));
  if (!startedAt || !endedAt)
    return fail('Thời gian phải dạng YYYY-MM-DD HH:mm hoặc dd/MM/yyyy HH:mm');
  const km = num(get('quang_duong_km'));
  const minutes = num(get('thoi_gian_phut'));
  const night = num(get('ban_dem_phut'));
  if (km === null || Number.isNaN(km)) return fail('Quãng đường (km) không hợp lệ');
  if (Number.isNaN(minutes) || Number.isNaN(night)) return fail('Số phút không hợp lệ');
  const values: GiaTriDat = {
    startedAt,
    endedAt,
    distanceMeters: Math.round(km * 1000),
    durationSeconds:
      minutes === null
        ? Math.round((endedAt.getTime() - startedAt.getTime()) / 1000)
        : Math.round(minutes * 60),
    nightSeconds: night === null ? null : Math.round(night * 60),
  };
  const problem = kiemTraGiaTri(values);
  if (problem) return fail(problem);
  return {
    line,
    externalRef: get('ma_ban_ghi') || null,
    enrollmentId,
    email,
    plate: get('bien_so').toUpperCase() || null,
    deviceCode: get('ma_thiet_bi') || null,
    ...values,
    payload: data,
  };
}

// Có mã bản ghi nguồn thì dùng mã đó; không có thì băm nội dung đã chuẩn hóa (không gồm xe,
// để file xuất lại có thêm cột biển số vẫn bị nhận là trùng)
export function dedupKey(scope: string, externalRef: string | null, enrollmentId: number, v: GiaTriDat) {
  if (externalRef) return `${scope}:ref:${externalRef}`;
  const content = [enrollmentId, v.startedAt.toISOString(), v.endedAt.toISOString(), v.distanceMeters];
  return `${scope}:hash:${createHash('sha256').update(JSON.stringify(content)).digest('hex')}`;
}

export type PhienDatRutGon = {
  source: DatSource;
  verification: DatVerification;
  distanceMeters: number;
  durationSeconds: number;
  nightSeconds: number | null;
};
export type MocDatRutGon = { minKm: number; minHours: number; requiresNight: boolean };

const nhomCua = (s: PhienDatRutGon) =>
  s.verification === 'REJECTED'
    ? null
    : (`${s.source === 'MANUAL' ? 'manual' : 'synced'}${s.verification === 'VERIFIED' ? 'Verified' : 'Unverified'}` as const);

// BR08, BR12: cộng mọi phiên đồng bộ/nhập file đã xác minh. Nhập tay để riêng vì chưa chốt có được tính không.
export function tienDoDat(sessions: PhienDatRutGon[], req: MocDatRutGon | null) {
  const empty = () => ({ sessions: 0, distanceMeters: 0, durationSeconds: 0, nightSeconds: 0, nightUnknown: 0 });
  const totals = {
    syncedVerified: empty(),
    syncedUnverified: empty(),
    manualVerified: empty(),
    manualUnverified: empty(),
  };
  for (const s of sessions) {
    const key = nhomCua(s);
    if (!key) continue;
    const t = totals[key];
    t.sessions++;
    t.distanceMeters += s.distanceMeters;
    t.durationSeconds += s.durationSeconds;
    if (s.nightSeconds === null) t.nightUnknown++;
    else t.nightSeconds += s.nightSeconds;
  }
  const counted = totals.syncedVerified;
  const km = counted.distanceMeters / 1000;
  const hours = counted.durationSeconds / 3600;
  const night = !req?.requiresNight
    ? null
    : counted.nightSeconds > 0
      ? 'DONE'
      : counted.nightUnknown > 0 || counted.sessions === 0
        ? 'NO_DATA'
        : 'MISSING';
  const percent = (value: number, min: number) => Math.min(100, Math.floor((value * 100) / min));
  return {
    requirement: req,
    counted: {
      km,
      hours,
      kmPercent: req ? percent(km, req.minKm) : null,
      hoursPercent: req ? percent(hours, req.minHours) : null,
      night,
      done: !!req && km >= req.minKm && hours >= req.minHours && (!req.requiresNight || night === 'DONE'),
    },
    totals,
  };
}

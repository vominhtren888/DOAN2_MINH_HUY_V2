import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

export type CellScalar = string | number | null | undefined;
export type SheetInput = {
  name: string;
  rows: CellScalar[][];
  /** Chỉ số dòng tiêu đề cột (mặc định 0) để in đậm và tô nền. */
  headerRowIndex?: number;
  /** Các dòng tiêu đề báo cáo phía trên bảng (tự merge theo số cột). */
  titleRows?: string[];
  /** Tự động căn độ rộng cột theo nội dung (mặc định bật khi có titleRows). */
  autoWidth?: boolean;
};

function decodeXml(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function encodeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
}

function colToIndex(ref: string): number {
  let idx = 0;
  for (let i = 0; i < ref.length; i++) {
    const c = ref.charCodeAt(i);
    if (c >= 65 && c <= 90) idx = idx * 26 + (c - 64);
    else if (c >= 97 && c <= 122) idx = idx * 26 + (c - 96);
    else break;
  }
  return idx - 1;
}

function indexToCol(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function unzipEntries(buf: Buffer): Map<string, Buffer> {
  if (buf.length < 22 || buf.readUInt32LE(0) !== 0x04034b50) {
    throw new Error("BAD_XLSX");
  }
  let eocd = -1;
  const minPos = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("BAD_XLSX");
  const totalEntries = buf.readUInt16LE(eocd + 10);
  let cdPos = buf.readUInt32LE(eocd + 16);
  const files = new Map<string, Buffer>();

  for (let i = 0; i < totalEntries; i++) {
    if (cdPos + 46 > buf.length || buf.readUInt32LE(cdPos) !== 0x02014b50) {
      throw new Error("BAD_XLSX");
    }
    const method = buf.readUInt16LE(cdPos + 10);
    const compSize = buf.readUInt32LE(cdPos + 20);
    const nameLen = buf.readUInt16LE(cdPos + 28);
    const extraLen = buf.readUInt16LE(cdPos + 30);
    const commentLen = buf.readUInt16LE(cdPos + 32);
    const localOffset = buf.readUInt32LE(cdPos + 42);
    const name = buf.subarray(cdPos + 46, cdPos + 46 + nameLen).toString("utf8");
    cdPos += 46 + nameLen + extraLen + commentLen;

    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new Error("BAD_XLSX");
    }
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const raw = buf.subarray(dataStart, dataStart + compSize);
    if (method === 0) files.set(name, raw);
    else if (method === 8) files.set(name, inflateRawSync(raw));
    else throw new Error("BAD_XLSX");
  }
  return files;
}

function zipEntries(entries: { name: string; data: Buffer }[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const comp = deflateRawSync(entry.data);
    const sum = crc32(entry.data) >>> 0;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 filename
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(sum, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(sum, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(entry.data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);

    locals.push(local, nameBuf, comp);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + comp.length;
  }

  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...locals, cdBuf, eocd]);
}

function parseDateStyles(stylesXml: string | undefined): Set<number> {
  const dateStyleIndexes = new Set<number>();
  if (!stylesXml) return dateStyleIndexes;
  const customDateFmts = new Set<number>();
  for (const m of stylesXml.matchAll(/<numFmt\b([^>]*)\/?>/g)) {
    const id = Number(/\bnumFmtId="(\d+)"/.exec(m[1])?.[1] ?? -1);
    const code = decodeXml(/\bformatCode="([^"]*)"/.exec(m[1])?.[1] ?? "").replace(/\[[^\]]*\]/g, "");
    if (id >= 0 && /[dmyhs]/i.test(code) && !/[#0?]/.test(code.replace(/[dmyhs:/\-. ,T]/gi, ""))) {
      customDateFmts.add(id);
    }
  }
  const xfsBlock = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(stylesXml)?.[1] ?? "";
  let idx = 0;
  for (const m of xfsBlock.matchAll(/<xf\b([^>]*)(?:\/>|>[\s\S]*?<\/xf>)/g)) {
    const fmtId = Number(/\bnumFmtId="(\d+)"/.exec(m[1])?.[1] ?? 0);
    if ((fmtId >= 14 && fmtId <= 22) || (fmtId >= 45 && fmtId <= 47) || customDateFmts.has(fmtId)) {
      dateStyleIndexes.add(idx);
    }
    idx++;
  }
  return dateStyleIndexes;
}

function excelSerialToIso(serial: number): string {
  // Excel epoch 1899-12-30 (serial 25569 = 1970-01-01T00:00:00Z)
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  return new Date(ms).toISOString().slice(0, 19);
}

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  let commaCount = 0;
  let semiCount = 0;
  let tabCount = 0;
  let q = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') q = !q;
    else if (!q) {
      if (ch === ",") commaCount++;
      else if (ch === ";") semiCount++;
      else if (ch === "\t") tabCount++;
    }
  }
  const sep =
    semiCount > commaCount && semiCount >= tabCount
      ? ";"
      : tabCount > commaCount && tabCount > semiCount
        ? "\t"
        : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  let lineNum = 1;
  let quoteLine = 1;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
          const next = src[i + 1];
          if (next !== undefined && next !== sep && next !== "\n" && next !== "\r") {
            throw new Error(`Dòng ${lineNum}: lỗi dấu ngoặc kép`);
          }
        }
      } else {
        if (ch === "\n") lineNum++;
        cell += ch;
      }
    } else if (ch === '"') {
      if (cell.length > 0) throw new Error(`Dòng ${lineNum}: lỗi dấu ngoặc kép`);
      inQuotes = true;
      quoteLine = lineNum;
    } else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      lineNum++;
    } else {
      cell += ch;
    }
  }
  if (inQuotes) throw new Error(`Dòng ${quoteLine}: lỗi dấu ngoặc kép`);
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function parseXlsx(buffer: Buffer): string[][] {
  let files: Map<string, Buffer>;
  try {
    files = unzipEntries(buffer);
  } catch {
    throw new Error("Không đọc được file Excel");
  }

  const filesLower = new Map<string, Buffer>();
  for (const [k, v] of files.entries()) {
    filesLower.set(k.replace(/^\/+/, "").toLowerCase(), v);
  }
  const getEntry = (p: string) => filesLower.get(p.replace(/^\/+/, "").toLowerCase());

  // Xác định sheet đầu tiên theo xl/workbook.xml + workbook.xml.rels (tránh lệch khi Excel đổi thứ tự sheet)
  let sheetEntry: Buffer | undefined;
  const wbXml = getEntry("xl/workbook.xml")?.toString("utf8");
  const relsXml = getEntry("xl/_rels/workbook.xml.rels")?.toString("utf8");
  if (wbXml && relsXml) {
    const firstRid = /<sheet\b[^>]*\br:id="([^"]+)"/.exec(wbXml)?.[1];
    if (firstRid) {
      for (const rm of relsXml.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
        const attrs = rm[1];
        const id = /\bId="([^"]+)"/.exec(attrs)?.[1];
        if (id === firstRid) {
          const target = /\bTarget="([^"]+)"/.exec(attrs)?.[1];
          if (target) {
            const clean = target.replace(/^\/+/, "");
            sheetEntry = getEntry(clean.startsWith("xl/") ? clean : `xl/${clean}`);
          }
          break;
        }
      }
    }
  }
  if (!sheetEntry) {
    sheetEntry =
      getEntry("xl/worksheets/sheet1.xml") ??
      [...filesLower.entries()].find(([k]) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k))?.[1];
  }
  if (!sheetEntry) throw new Error("File Excel không có trang tính");

  const shared: string[] = [];
  const sharedXml = getEntry("xl/sharedStrings.xml")?.toString("utf8");
  if (sharedXml) {
    for (const si of sharedXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
      const parts: string[] = [];
      for (const t of si[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) parts.push(decodeXml(t[1]));
      shared.push(parts.join(""));
    }
  }

  const dateStyles = parseDateStyles(getEntry("xl/styles.xml")?.toString("utf8"));
  const sheetXml = sheetEntry.toString("utf8");
  const table: string[][] = [];

  for (const rowMatch of sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    let nextCol = 0;
    for (const cMatch of rowMatch[1].matchAll(/<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cMatch[1];
      const inner = cMatch[2] ?? "";
      const ref = /\br="([A-Za-z]+)\d+"/.exec(attrs)?.[1];
      const col = ref ? colToIndex(ref) : nextCol;
      nextCol = col + 1;
      while (cells.length <= col) cells.push("");

      const type = /\bt="([^"]+)"/.exec(attrs)?.[1] ?? "";
      const styleIdx = Number(/\bs="(\d+)"/.exec(attrs)?.[1] ?? -1);
      let val = "";
      if (type === "inlineStr") {
        const parts: string[] = [];
        for (const t of inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) parts.push(decodeXml(t[1]));
        val = parts.join("");
      } else {
        const rawV = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner)?.[1];
        if (rawV !== undefined) {
          const decoded = decodeXml(rawV);
          if (type === "s") val = shared[Number(decoded)] ?? "";
          else if (type === "b") val = decoded === "1" ? "TRUE" : "FALSE";
          else if (!type && dateStyles.has(styleIdx) && !Number.isNaN(Number(decoded))) {
            val = excelSerialToIso(Number(decoded));
          } else val = decoded;
        }
      }
      cells[col] = val.trim();
    }
    table.push(cells);
  }
  return table;
}

export function buildXlsx(sheets: SheetInput[]): Buffer {
  const safeSheets = sheets.length ? sheets : [{ name: "Bao_cao", rows: [] }];

  const entries: { name: string; data: Buffer }[] = [];
  const xml = (s: string) => Buffer.from(s, "utf8");

  entries.push({
    name: "[Content_Types].xml",
    data: xml(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        safeSheets
          .map(
            (_, i) =>
              `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
          )
          .join("") +
        `</Types>`,
    ),
  });

  entries.push({
    name: "_rels/.rels",
    data: xml(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `</Relationships>`,
    ),
  });

  entries.push({
    name: "xl/workbook.xml",
    data: xml(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<sheets>` +
        safeSheets
          .map(
            (s, i) =>
              `<sheet name="${encodeXml(s.name.slice(0, 31) || `Sheet${i + 1}`)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
          )
          .join("") +
        `</sheets></workbook>`,
    ),
  });

  entries.push({
    name: "xl/_rels/workbook.xml.rels",
    data: xml(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        safeSheets
          .map(
            (_, i) =>
              `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
          )
          .join("") +
        `<Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        `</Relationships>`,
    ),
  });

  entries.push({
    name: "xl/styles.xml",
    data: xml(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
        `<fonts count="3">` +
        `<font><sz val="11"/><name val="Arial"/></font>` +
        `<font><b/><sz val="11"/><color rgb="FF0B2545"/><name val="Arial"/></font>` +
        `<font><b/><sz val="14"/><color rgb="FF0B2545"/><name val="Arial"/></font>` +
        `</fonts>` +
        `<fills count="3">` +
        `<fill><patternFill patternType="none"/></fill>` +
        `<fill><patternFill patternType="gray125"/></fill>` +
        `<fill><patternFill patternType="solid"><fgColor rgb="FFE6F2FA"/><bgColor indexed="64"/></patternFill></fill>` +
        `</fills>` +
        `<borders count="2">` +
        `<border><left/><right/><top/><bottom/><diagonal/></border>` +
        `<border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border>` +
        `</borders>` +
        `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
        `<cellXfs count="4">` +
        `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
        `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" wrapText="1"/></xf>` +
        `<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment horizontal="center" vertical="center"/></xf>` +
        `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="center" wrapText="1"/></xf>` +
        `</cellXfs>` +
        `</styleSheet>`,
    ),
  });

  safeSheets.forEach((sheet, idx) => {
    const titleRows = sheet.titleRows ?? [];
    const headerRowIndex = (sheet.headerRowIndex ?? 0) + titleRows.length;
    const allRows: CellScalar[][] = [...titleRows.map((t) => [t]), ...sheet.rows];
    const maxCols = allRows.reduce((m, r) => Math.max(m, r.length), 1);
    const shouldAutoWidth = sheet.autoWidth ?? titleRows.length > 0;

    // Tính độ rộng cột tự động theo nội dung bảng (không tính dòng tiêu đề gộp ô)
    let colsXml = "";
    if (shouldAutoWidth) {
      const widths = new Array<number>(maxCols).fill(10);
      for (const row of sheet.rows) {
        row.forEach((cell, cIdx) => {
          if (cell === null || cell === undefined) return;
          const s = String(cell);
          const longestLine = s.split(/\r?\n/).reduce((a, b) => Math.max(a, b.length), 0);
          widths[cIdx] = Math.min(48, Math.max(widths[cIdx], longestLine + 4));
        });
      }
      colsXml =
        `<cols>` +
        widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("") +
        `</cols>`;
    }

    const mergeXml =
      titleRows.length && maxCols > 1
        ? `<mergeCells count="${titleRows.length}">` +
          titleRows.map((_, i) => `<mergeCell ref="A${i + 1}:${indexToCol(maxCols - 1)}${i + 1}"/>`).join("") +
          `</mergeCells>`
        : "";

    const rowXml = allRows
      .map((row, rIdx) => {
        const isTitle = rIdx < titleRows.length;
        const isHeader = rIdx === headerRowIndex;
        const styleAttr = isTitle ? ` s="2"` : isHeader ? ` s="1"` : titleRows.length ? ` s="3"` : "";
        const htAttr = isTitle ? ` ht="24" customHeight="1"` : isHeader ? ` ht="24" customHeight="1"` : "";
        const cells = row
          .map((cell, cIdx) => {
            if (cell === null || cell === undefined || cell === "") return "";
            const ref = `${indexToCol(cIdx)}${rIdx + 1}`;
            if (typeof cell === "number" && Number.isFinite(cell)) {
              return `<c r="${ref}"${styleAttr}><v>${cell}</v></c>`;
            }
            return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${encodeXml(String(cell))}</t></is></c>`;
          })
          .join("");
        return `<row r="${rIdx + 1}"${htAttr}>${cells}</row>`;
      })
      .join("");

    entries.push({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      data: xml(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
          `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
          colsXml +
          `<sheetData>${rowXml}</sheetData>` +
          mergeXml +
          `</worksheet>`,
      ),
    });
  });

  return zipEntries(entries);
}

export function buildCsv(rows: CellScalar[][]): string {
  const esc = (v: CellScalar) => {
    if (v === null || v === undefined) return "";
    let s = String(v);
    // Excel coi ô chữ bắt đầu bằng = + - @ là công thức; dữ liệu có thể do khách tự nhập
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
}

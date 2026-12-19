const CHU_SO = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
const HANG = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ"];

function docBaChuSo(n: number, dayDu: boolean): string {
  const tram = Math.floor(n / 100);
  const chuc = Math.floor((n % 100) / 10);
  const donVi = n % 10;
  const out: string[] = [];

  if (tram > 0 || dayDu) {
    out.push(CHU_SO[tram], "trăm");
  }
  if (chuc > 1) {
    out.push(CHU_SO[chuc], "mươi");
    if (donVi === 1) out.push("mốt");
    else if (donVi === 5) out.push("lăm");
    else if (donVi > 0) out.push(CHU_SO[donVi]);
  } else if (chuc === 1) {
    out.push("mười");
    if (donVi === 5) out.push("lăm");
    else if (donVi > 0) out.push(CHU_SO[donVi]);
  } else if (donVi > 0) {
    if (tram > 0 || dayDu) out.push("lẻ");
    out.push(CHU_SO[donVi]);
  }
  return out.join(" ");
}

/** Đọc số tiền VND thành chữ tiếng Việt chuẩn (vd: 8250000 -> "Tám triệu hai trăm năm mươi nghìn đồng chẵn"). */
export function docSoTienVnd(amount: number): string {
  const n = Math.round(Math.abs(amount));
  if (!Number.isFinite(n) || n === 0) return "Không đồng";

  const nhom: number[] = [];
  let rem = n;
  while (rem > 0) {
    nhom.push(rem % 1000);
    rem = Math.floor(rem / 1000);
  }

  const parts: string[] = [];
  for (let i = nhom.length - 1; i >= 0; i--) {
    const val = nhom[i];
    if (val === 0) continue;
    const dayDu = i < nhom.length - 1;
    parts.push(`${docBaChuSo(val, dayDu)}${HANG[i] ? ` ${HANG[i]}` : ""}`);
  }

  const text = parts.join(" ").replace(/\s+/g, " ").trim();
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} đồng chẵn`;
}

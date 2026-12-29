import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";

const envPath = path.resolve(__dirname, "../../.env.local");

function loadEnvSilent(): Record<string, string> {
  const out: Record<string, string> = {};
  if (!fs.existsSync(envPath)) return out;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = loadEnvSilent();
const SB_URL = env.NEXT_PUBLIC_SUPABASE_URL || "";
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY || "";

export const DEMO_PW = "MinhHuy@2026";

export const ACCOUNTS = {
  admin: "admin@laixeminhhuy.vn",
  gvMain: "gv.dotanhuynh@laixeminhhuy.vn",
  gvOther: "gv.phamvanbe@laixeminhhuy.vn",
  gvSoftDel: "gv.nguyenthitrinh@laixeminhhuy.vn",
  hvPass4: "hv.lyminhoanh.k1226.01@gmail.com",
  hvFail2: "hv.hohailuan.k1226.02@gmail.com",
  hvStudy: "hv.buihaitai.k1226.03@gmail.com",
  hvUnpaid: "hv.hothithanhnhu.k1226.04@gmail.com",
  hvLocked: "hv.bikhoa.demo@gmail.com",
};

function sbHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    "Content-Type": "application/json",
    ...(extra || {}),
  };
}

export async function sbRest<T = unknown>(
  endpoint: string,
  opts: RequestInit = {},
): Promise<T> {
  if (!SB_URL || !SERVICE_KEY) {
    throw new Error("Thiếu cấu hình Supabase local env cho helper test.");
  }
  const res = await fetch(`${SB_URL}/rest/v1/${endpoint}`, {
    ...opts,
    headers: sbHeaders((opts.headers as Record<string, string>) || {}),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`REST ${opts.method || "GET"} ${endpoint} -> ${res.status}`);
  }
  return (text ? JSON.parse(text) : null) as T;
}

export async function sbAuthAdmin(
  endpoint: string,
  opts: RequestInit = {},
): Promise<unknown> {
  const res = await fetch(`${SB_URL}/auth/v1/admin/${endpoint}`, {
    ...opts,
    headers: sbHeaders((opts.headers as Record<string, string>) || {}),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`AUTH ${opts.method || "GET"} ${endpoint} -> ${res.status}`);
  }
  return text ? JSON.parse(text) : null;
}

export async function loginAs(
  page: Page,
  email: string,
  password: string = DEMO_PW,
): Promise<void> {
  await page.context().clearCookies();
  try {
    await page.goto("/login", { waitUntil: "domcontentloaded" });
  } catch {
    await page.goto("/login", { waitUntil: "domcontentloaded" });
  }
  await page.locator('input[type="email"], input[name="email"]').first().fill(email);
  await page.locator('input[type="password"], input[name="password"]').first().fill(password);
  const loginResPromise = page.waitForResponse(
    (res) => res.url().includes("/api/auth/login") && res.request().method() === "POST",
    { timeout: 15_000 },
  ).catch(() => null);
  await page.getByRole("button", { name: /đăng nhập/i }).click();
  const res = await loginResPromise;
  if (res && res.status() >= 200 && res.status() < 300) {
    await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 15_000 }).catch(() => {});
  }
}

export async function restorePassword(email: string, password: string = DEMO_PW): Promise<void> {
  const list = (await sbAuthAdmin("users?per_page=1000")) as { users?: { id: string; email?: string }[] };
  const user = (list.users || []).find((u) => (u.email || "").toLowerCase() === email.toLowerCase());
  if (user) {
    await sbAuthAdmin(`users/${user.id}`, {
      method: "PUT",
      body: JSON.stringify({ password }),
    });
  }
}

export async function cleanupE2EArtifacts(): Promise<void> {
  // 1. Delete temporary E2E registrations (phone 0912000111 or email containing e2e78)
  try {
    const regs = await sbRest<{ id: number }[]>(
      `ho_so_dang_ky?or=(phone.eq.0912000111,email.ilike.*e2e78*,fullName.ilike.*E2E78*)&select=id`,
    );
    for (const r of regs || []) {
      await sbRest(`nhat_ky_ho_so?registrationId=eq.${r.id}`, { method: "DELETE" }).catch(() => {});
      await sbRest(`giao_dich_thanh_toan?registrationId=eq.${r.id}`, { method: "DELETE" }).catch(() => {});
      const gds = await sbRest<{ id: number }[]>(`ghi_danh?registrationId=eq.${r.id}&select=id`).catch(() => []);
      for (const gd of gds || []) {
        await sbRest(`phan_cong_giao_vien?enrollmentId=eq.${gd.id}`, { method: "DELETE" }).catch(() => {});
        await sbRest(`ghi_danh?id=eq.${gd.id}`, { method: "DELETE" }).catch(() => {});
      }
      await sbRest(`ho_so_dang_ky?id=eq.${r.id}`, { method: "DELETE" }).catch(() => {});
    }
  } catch {
    // ignore
  }

  // 2. Delete temporary E2E users
  try {
    const users = await sbRest<{ id: number; authId: string | null }[]>(
      `nguoi_dung?email=ilike.*e2e78*&select=id,authId`,
    );
    for (const u of users || []) {
      const hvs = await sbRest<{ id: number }[]>(`ho_so_hoc_vien?userId=eq.${u.id}&select=id`).catch(() => []);
      for (const hv of hvs || []) {
        await sbRest(`ghi_danh?studentId=eq.${hv.id}`, { method: "DELETE" }).catch(() => {});
        await sbRest(`ho_so_hoc_vien?id=eq.${hv.id}`, { method: "DELETE" }).catch(() => {});
      }
      await sbRest(`ho_so_giao_vien?userId=eq.${u.id}`, { method: "DELETE" }).catch(() => {});
      await sbRest(`nguoi_nhan_thong_bao?userId=eq.${u.id}`, { method: "DELETE" }).catch(() => {});
      await sbRest(`nguoi_dung?id=eq.${u.id}`, { method: "DELETE" }).catch(() => {});
      if (u.authId) {
        await sbAuthAdmin(`users/${u.authId}`, { method: "DELETE" }).catch(() => {});
      }
    }
  } catch {
    // ignore
  }

  // 3. Delete temporary E2E vehicles (94A-999.99)
  await sbRest(`xe_tap_lai?plateNumber=eq.94A-999.99`, { method: "DELETE" }).catch(() => {});

  // 4. Delete temporary E2E courses/classes (K-E2E99)
  await sbRest(`lop_hoc?code=ilike.*E2E99*`, { method: "DELETE" }).catch(() => {});
  await sbRest(`dot_khai_giang?code=ilike.*E2E99*`, { method: "DELETE" }).catch(() => {});
}

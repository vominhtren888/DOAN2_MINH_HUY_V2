import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const DEFAULT_STUDENT_PASSWORD = "MinhHuy@2026";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ProvisionAccountsResult = {
  created: { enrollmentId: number; name: string; email: string }[];
  activated: { enrollmentId: number; name: string; email: string }[];
  alreadyActive: number;
  errors: { enrollmentId: number; name: string; email: string; reason: string }[];
  defaultPassword: string;
};

/**
 * Tự động tạo/kích hoạt tài khoản hàng loạt (mật khẩu mặc định MinhHuy@2026)
 * cho toàn bộ học viên thuộc một khóa học khi chốt khóa & phân công giáo viên.
 */
export async function provisionCourseStudentAccounts(
  db: SupabaseClient<Database>,
  classId: number,
  actorId: number,
): Promise<ProvisionAccountsResult> {
  const { data: enrollments, error } = await db
    .from("ghi_danh")
    .select(
      "id, studentId, ho_so_hoc_vien(id, userId, nguoi_dung(id, email, name, authId, isActive)), ho_so_dang_ky(fullName, email)",
    )
    .eq("classId", classId)
    .neq("status", "DROPPED")
    .order("id", { ascending: true });

  const result: ProvisionAccountsResult = {
    created: [],
    activated: [],
    alreadyActive: 0,
    errors: [],
    defaultPassword: DEFAULT_STUDENT_PASSWORD,
  };

  if (error || !enrollments || enrollments.length === 0) {
    return result;
  }

  type EnrollRow = {
    id: number;
    studentId: number;
    ho_so_hoc_vien:
      | {
          id: number;
          userId: number;
          nguoi_dung:
            | { id: number; email: string; name: string; authId: string | null; isActive: boolean }
            | { id: number; email: string; name: string; authId: string | null; isActive: boolean }[]
            | null;
        }
      | {
          id: number;
          userId: number;
          nguoi_dung:
            | { id: number; email: string; name: string; authId: string | null; isActive: boolean }
            | { id: number; email: string; name: string; authId: string | null; isActive: boolean }[]
            | null;
        }[]
      | null;
    ho_so_dang_ky:
      | { fullName: string | null; email: string | null }
      | { fullName: string | null; email: string | null }[]
      | null;
  };

  let authUsersByEmail: Map<string, string> | null = null;
  const findExistingAuthId = async (email: string): Promise<string | null> => {
    if (!authUsersByEmail) {
      authUsersByEmail = new Map();
      const { data } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
      for (const u of data?.users ?? []) {
        if (u.email) authUsersByEmail.set(u.email.toLowerCase(), u.id);
      }
    }
    return authUsersByEmail.get(email.toLowerCase()) ?? null;
  };

  const now = new Date().toISOString();

  for (const raw of enrollments as unknown as EnrollRow[]) {
    const hv = Array.isArray(raw.ho_so_hoc_vien) ? raw.ho_so_hoc_vien[0] : raw.ho_so_hoc_vien;
    const usr = hv ? (Array.isArray(hv.nguoi_dung) ? hv.nguoi_dung[0] : hv.nguoi_dung) : null;
    const reg = Array.isArray(raw.ho_so_dang_ky) ? raw.ho_so_dang_ky[0] : raw.ho_so_dang_ky;

    const email = String(usr?.email ?? reg?.email ?? "").trim().toLowerCase();
    const name = String(usr?.name ?? reg?.fullName ?? `HV #${raw.id}`).trim();

    if (!EMAIL_RE.test(email)) {
      result.errors.push({
        enrollmentId: Number(raw.id),
        name,
        email,
        reason: "Email học viên không hợp lệ hoặc đang để trống.",
      });
      continue;
    }

    // Đã có tài khoản Auth và đang hoạt động
    if (usr?.authId && usr.isActive) {
      result.alreadyActive += 1;
      continue;
    }

    // Đã có tài khoản Auth nhưng bị khóa/chưa kích hoạt -> mở lại
    if (usr?.authId && !usr.isActive) {
      const { error: actErr } = await db
        .from("nguoi_dung")
        .update({ isActive: true, updatedAt: now })
        .eq("id", usr.id);
      if (actErr) {
        result.errors.push({
          enrollmentId: Number(raw.id),
          name,
          email,
          reason: `Không kích hoạt lại được: ${actErr.message}`,
        });
      } else {
        result.activated.push({ enrollmentId: Number(raw.id), name, email });
      }
      continue;
    }

    // Chưa có Auth user -> tạo mới trên Supabase Auth (hoặc gắn lại nếu Auth đã tồn tại)
    let authId: string | null = null;
    const { data: createdAuth, error: createErr } = await db.auth.admin.createUser({
      email,
      password: DEFAULT_STUDENT_PASSWORD,
      email_confirm: true,
      user_metadata: { name, role: "STUDENT" },
    });

    if (!createErr && createdAuth.user) {
      authId = createdAuth.user.id;
    } else {
      authId = await findExistingAuthId(email);
      if (!authId) {
        result.errors.push({
          enrollmentId: Number(raw.id),
          name,
          email,
          reason: createErr?.message ?? "Không tạo được tài khoản Supabase Auth.",
        });
        continue;
      }
    }

    if (usr) {
      const { error: updErr } = await db
        .from("nguoi_dung")
        .update({ authId, isActive: true, updatedAt: now })
        .eq("id", usr.id);
      if (updErr) {
        result.errors.push({
          enrollmentId: Number(raw.id),
          name,
          email,
          reason: `Không gắn được tài khoản: ${updErr.message}`,
        });
        continue;
      }
      result.created.push({ enrollmentId: Number(raw.id), name, email });
    } else {
      const { data: newUser, error: insUserErr } = await db
        .from("nguoi_dung")
        .insert({
          email,
          name,
          passwordHash: "managed-by-supabase-auth",
          role: "STUDENT",
          isActive: true,
          authId,
          updatedAt: now,
        })
        .select("id")
        .single();
      if (insUserErr || !newUser) {
        result.errors.push({
          enrollmentId: Number(raw.id),
          name,
          email,
          reason: insUserErr?.message ?? "Không tạo được hồ sơ nguoi_dung.",
        });
        continue;
      }
      const { data: newProfile } = await db
        .from("ho_so_hoc_vien")
        .insert({ userId: newUser.id, updatedAt: now })
        .select("id")
        .single();
      if (newProfile) {
        await db.from("ghi_danh").update({ studentId: newProfile.id, updatedAt: now }).eq("id", raw.id);
      }
      result.created.push({ enrollmentId: Number(raw.id), name, email });
    }
  }

  if (result.created.length > 0 || result.activated.length > 0) {
    await db.from("nhat_ky_thao_tac").insert({
      actorId,
      action: "AUTO_PROVISION_COURSE_ACCOUNTS",
      entity: "Class",
      entityId: String(classId),
      after: {
        createdCount: result.created.length,
        activatedCount: result.activated.length,
        alreadyActive: result.alreadyActive,
        errorCount: result.errors.length,
      },
    });
  }

  return result;
}

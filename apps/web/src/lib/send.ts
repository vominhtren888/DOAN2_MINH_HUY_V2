import { phatTinHieuDongBo } from "./live-sync";

type Result<T> = { data: T; error: null } | { data: null; error: string };

// Gọi API từ trình duyệt. Lỗi trả về thành câu tiếng Việt; hỗ trợ AbortSignal và phòng vệ response non-JSON.
export async function call<T = unknown>(
  path: string,
  body?: object,
  method = "POST",
  signal?: AbortSignal,
): Promise<Result<T>> {
  try {
    const res = await fetch(`/api/${path}`, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body && JSON.stringify(body),
      signal,
    });
    if (res.ok) {
      const data = (res.status === 204 ? null : await res.json().catch(() => null)) as T;
      if (method !== "GET" && path !== "auth/login" && path !== "auth/logout") {
        phatTinHieuDongBo(path);
      }
      return { data, error: null };
    }
    if (res.status === 429) return { data: null, error: "Thử quá nhiều lần. Đợi một phút rồi thử lại." };
    if (res.status === 401 && path !== "auth/login") return { data: null, error: "Phiên đã hết. Hãy đăng nhập lại." };
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      return { data: null, error: "Máy chủ đang bận hoặc tạm gián đoạn. Vui lòng thử lại sau." };
    }
    const parsed = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    return { data: null, error: parsed?.message ? [parsed.message].flat().join(". ") : `Không thực hiện được (mã ${res.status}).` };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { data: null, error: "Yêu cầu đã được hủy." };
    }
    return { data: null, error: "Không kết nối được máy chủ." };
  }
}

// Trả về thông báo lỗi tiếng Việt, hoặc null nếu thành công; onData nhận dữ liệu trả về
export async function send<T = unknown>(
  path: string,
  body?: object,
  method = "POST",
  onData?: (data: T) => void,
  signal?: AbortSignal,
) {
  const res = await call<T>(path, body, method, signal);
  if (res.error === null) onData?.(res.data);
  return res.error;
}

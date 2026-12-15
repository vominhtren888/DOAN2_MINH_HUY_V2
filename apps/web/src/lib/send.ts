type Result<T> = { data: T; error: null } | { data: null; error: string };

// Gọi API từ trình duyệt. Lỗi trả về thành câu tiếng Việt.
export async function call<T = unknown>(path: string, body?: object, method = "POST"): Promise<Result<T>> {
  try {
    const res = await fetch(`/api/${path}`, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body && JSON.stringify(body),
    });
    if (res.ok) return { data: (res.status === 204 ? null : await res.json()) as T, error: null };
    if (res.status === 429) return { data: null, error: "Thử quá nhiều lần. Đợi một phút rồi thử lại." };
    if (res.status === 401 && path !== "auth/login") return { data: null, error: "Phiên đã hết. Hãy đăng nhập lại." };
    const { message } = (await res.json()) as { message?: string | string[] };
    return { data: null, error: [message].flat().join(". ") || "Không thực hiện được." };
  } catch {
    return { data: null, error: "Không kết nối được máy chủ." };
  }
}

// Trả về thông báo lỗi tiếng Việt, hoặc null nếu thành công; onData nhận dữ liệu trả về
export async function send<T = unknown>(path: string, body?: object, method = "POST", onData?: (data: T) => void) {
  const res = await call<T>(path, body, method);
  if (res.error === null) onData?.(res.data);
  return res.error;
}

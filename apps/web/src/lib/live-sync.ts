"use client";

import { createClient, type RealtimeChannel } from "@supabase/supabase-js";

const CHANNEL_NAME = "minhhuy-live-sync";
const SENDER_ID =
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

let rtChannel: RealtimeChannel | null = null;
let rtSubscribed = false;
let localBc: BroadcastChannel | null = null;
const listeners = new Set<() => void>();
let debounceTimer: number | null = null;
let retryTimer: number | null = null;
let cleanupBound = false;

function notifyListeners() {
  if (typeof window === "undefined") return;
  if (debounceTimer !== null) window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    for (const fn of listeners) fn();
  }, 150);
}

function ensureChannels() {
  if (typeof window === "undefined") return;

  if (!cleanupBound) {
    cleanupBound = true;
    window.addEventListener("pagehide", () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
    });
  }

  if (!localBc && "BroadcastChannel" in window) {
    try {
      localBc = new BroadcastChannel(CHANNEL_NAME);
      localBc.onmessage = (ev) => {
        if (ev.data?.senderId === SENDER_ID) return;
        notifyListeners();
      };
    } catch {
      localBc = null;
    }
  }

  if (!rtChannel) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && anon) {
      const sb = createClient(url, anon, {
        auth: { persistSession: false, autoRefreshToken: false },
        realtime: { params: { eventsPerSecond: 20 } },
      });
      rtChannel = sb
        .channel(CHANNEL_NAME, { config: { broadcast: { self: false } } })
        .on("broadcast", { event: "sync" }, ({ payload }) => {
          if (payload?.senderId === SENDER_ID) return;
          notifyListeners();
        })
        .subscribe((status) => {
          rtSubscribed = status === "SUBSCRIBED";
        });
    }
  }
}

/** Phát tín hiệu đồng bộ ~150-200ms sang toàn bộ cửa sổ khác (kể cả cửa sổ Ẩn danh / thiết bị khác). */
export function phatTinHieuDongBo(source = "") {
  if (typeof window === "undefined") return;
  ensureChannels();
  const payload = { senderId: SENDER_ID, source, ts: Date.now() };
  try {
    localBc?.postMessage(payload);
  } catch {
    // ignore
  }
  if (rtChannel && rtSubscribed) {
    void rtChannel.send({ type: "broadcast", event: "sync", payload }).catch(() => {});
  } else if (rtChannel) {
    // Nếu WebSocket đang kết nối trong lần đầu, thử gửi lại sau 150ms (tránh chồng timer)
    if (retryTimer !== null) window.clearTimeout(retryTimer);
    retryTimer = window.setTimeout(() => {
      retryTimer = null;
      if (rtChannel && rtSubscribed) {
        void rtChannel.send({ type: "broadcast", event: "sync", payload }).catch(() => {});
      }
    }, 150);
  }
}

/** Đăng ký lắng nghe tín hiệu đồng bộ thời gian thực (trả về hàm hủy). */
export function dangKyDongBo(onSync: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  ensureChannels();
  listeners.add(onSync);
  return () => {
    listeners.delete(onSync);
  };
}

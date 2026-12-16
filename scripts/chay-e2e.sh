#!/usr/bin/env bash
# Chạy toàn bộ Playwright (kể cả lo-trinh-bo-de) một lượt trên bản build nối Supabase cục bộ. Cần Docker.
set -euo pipefail
cd "$(dirname "$0")/.."
goc=$PWD

# Mỗi lượt đặt lại mật khẩu tài khoản [TEST]: hai lượt chồng nhau trên cùng database sẽ làm nhau 401
khoa=/tmp/minh-huy-e2e.lock
mkdir "$khoa" 2>/dev/null || { echo "Đang có lượt e2e khác chạy. Nếu chắc là không: rmdir $khoa" >&2; exit 1; }
cfg=supabase/config.jsonc
luu=$(mktemp); cp "$cfg" "$luu"
# Vài spec chụp ảnh đè lên docs/screenshots (ảnh báo cáo đồ án); trả lại nếu trước đó thư mục sạch
anh_sach=$([ -z "$(git status --porcelain docs/screenshots)" ] && echo 1 || true)
khoi_dong_lai() {
  npx supabase stop >/dev/null 2>&1
  SUPABASE_AUTH_CAPTCHA_SECRET=1x0000000000000000000000000000000AA npx supabase start >/dev/null 2>&1
}
don() {
  cd "$goc"
  cat "$luu" > "$cfg"; rm -f "$luu"
  khoi_dong_lai || echo "Không khởi động lại được Supabase với giới hạn gốc" >&2
  if [ -n "$anh_sach" ]; then git checkout -- docs/screenshots; fi
  rmdir "$khoa"
}
trap don EXIT

# GoTrue mặc định 10 lần đăng nhập / 5 phút / IP, cả bộ cần nhiều hơn: nâng trong lúc chạy, trả lại khi thoát
sed 's/"sign_in_sign_ups": [0-9]*/"sign_in_sign_ups": 1000/' "$luu" > "$cfg"
khoi_dong_lai

eval "$(npx supabase status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=' | sed 's/^/export /')"
export API_URL SERVICE_ROLE_KEY
export NEXT_PUBLIC_SUPABASE_URL="$API_URL" NEXT_PUBLIC_SUPABASE_ANON_KEY="$ANON_KEY" NEXT_PUBLIC_TURNSTILE_SITE_KEY="" SUPABASE_SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY"
export SEED_TEST_PASSWORD="E2e-$(openssl rand -hex 12)"
export TEST_STUDENT_EMAIL=e2e.hocvien@gmail.com TEST_TEACHER_EMAIL=e2e.giaovien@minhhuy.test
node scripts/chuan-bi-e2e.mjs
npm run build -w web
cd apps/web
E2E_LO_TRINH=1 npx playwright test --workers=1 "$@"

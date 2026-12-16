#!/usr/bin/env bash
# Chạy toàn bộ Playwright trên bản build nối Supabase cục bộ. Cần: npx supabase start (captcha thử), Docker.
# GoTrue mặc định cho 10 lần đăng nhập / 5 phút / IP: nâng tạm "sign_in_sign_ups" trong supabase/config.jsonc rồi start lại trước khi chạy.
set -euo pipefail
cd "$(dirname "$0")/.."
eval "$(npx supabase status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=' | sed 's/^/export /')"
export NEXT_PUBLIC_SUPABASE_URL="$API_URL" NEXT_PUBLIC_SUPABASE_ANON_KEY="$ANON_KEY" NEXT_PUBLIC_TURNSTILE_SITE_KEY="" SUPABASE_SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY"
export SEED_TEST_PASSWORD="E2e-$(openssl rand -hex 12)"
export TEST_STUDENT_EMAIL=e2e.hocvien@gmail.com TEST_TEACHER_EMAIL=e2e.giaovien@minhhuy.test
# Vài spec chụp ảnh đè lên docs/screenshots (ảnh báo cáo đồ án); trả lại nếu trước đó thư mục sạch
if [ -z "$(git status --porcelain docs/screenshots)" ]; then trap "git checkout -- '$PWD/docs/screenshots'" EXIT; fi
node scripts/chuan-bi-e2e.mjs
npm run build -w web
cd apps/web
rc=0
npx playwright test "$@" || rc=$?
if [ $# -eq 0 ]; then
  # Kịch bản lộ trình cần test_hocvien đã kích hoạt, ngược với auth.spec, nên chạy lượt riêng
  node ../../scripts/chuan-bi-e2e.mjs lo-trinh
  for _ in {1..30}; do lsof -tiTCP:"${E2E_PORT:-3000}" -sTCP:LISTEN >/dev/null || break; sleep 1; done # chờ server lượt trước nhả cổng
  E2E_LO_TRINH=1 npx playwright test lo-trinh-bo-de || rc=$?
fi
exit $rc

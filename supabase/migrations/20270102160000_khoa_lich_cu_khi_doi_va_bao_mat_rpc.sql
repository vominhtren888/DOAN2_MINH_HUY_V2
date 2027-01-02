-- ============================================================================
-- KHÓA KHUNG GIỜ CŨ SAU KHI DUYỆT DỜI LỊCH + LÀM GỌN SQL + KHÓA QUYỀN ANON RPC
--   1. Partial index & helper public.gv_bi_khoa_doi_lich() từ public.yeu_cau_doi_lich
--      (status = 'APPROVED', oldStartsAt/oldEndsAt).
--      Không tốn hạn mức 3 buổi nghỉ phép/tuần và không tạo bản ghi nghỉ phép giả.
--   2. Đồng bộ 7 RPC xếp lịch Admin + doi_lich_kiem_tra + thông báo doi_lich_duyet.
--   3. Bỏ điều kiện lặp `AND status = 'APPROVED'` ở 5 RPC xếp lịch.
--   4. Khóa quyền EXECUTE của PUBLIC/anon cho 10 hàm mới và thu hồi quyền gọi
--      trực tiếp từ authenticated đối với các helper nội bộ.
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_ycdl_teacher_approved_old_slot
  ON public.yeu_cau_doi_lich ("teacherId", "oldStartsAt", "oldEndsAt")
  WHERE status = 'APPROVED';

CREATE OR REPLACE FUNCTION public.gv_bi_khoa_doi_lich(
  p_teacher integer,
  p_start timestamp without time zone,
  p_end timestamp without time zone
)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT coalesce(nullif(btrim(r.reason), ''), 'Đã duyệt dời lịch')
    FROM public.yeu_cau_doi_lich r
   WHERE r."teacherId" = p_teacher
     AND r.status = 'APPROVED'
     AND r."oldStartsAt" < p_end
     AND r."oldEndsAt" > p_start
   ORDER BY r."reviewedAt" DESC NULLS LAST, r.id DESC
   LIMIT 1
$function$;

DO $$
DECLARE
  v_def text;
  v_old text;
  v_new text;
BEGIN
  -- 1. dk_lich_day_duyet
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'dk_lich_day_duyet';
  v_old := $s$  IF FOUND THEN PERFORM public.loi('Giáo viên đã đăng ký nghỉ phép trong khung giờ này', '23505'); END IF;$s$;
  v_new := $s$  IF FOUND THEN PERFORM public.loi('Giáo viên đã được duyệt nghỉ phép trong khung giờ này', '23505'); END IF;

  IF public.gv_bi_khoa_doi_lich(r."teacherId", r."startsAt", r."endsAt") IS NOT NULL THEN
    PERFORM public.loi('Giáo viên đã báo bận / dời lịch cũ khỏi khung giờ này (' || public.gv_bi_khoa_doi_lich(r."teacherId", r."startsAt", r."endsAt") || ')', '23505');
  END IF;$s$;
  IF strpos(v_def, v_old) = 0 THEN RAISE EXCEPTION 'dk_lich_day_duyet anchor not found'; END IF;
  EXECUTE replace(v_def, v_old, v_new);

  -- 2. dk_lich_day_kiem_tra
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'dk_lich_day_kiem_tra';
  v_old := $s$    SELECT 'Giáo viên đã đăng ký nghỉ phép (' || public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt") || ')' AS msg
    FROM public.lich_ranh_giao_vien a
    WHERE a."teacherId" = r."teacherId" AND a.type = 'LEAVE' AND a.status = 'APPROVED' AND a."startsAt" < r."endsAt" AND a."endsAt" > r."startsAt"
  ) t;$s$;
  v_new := $s$    SELECT 'Giáo viên đã được duyệt nghỉ phép (' || public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt") || ')' AS msg
    FROM public.lich_ranh_giao_vien a
    WHERE a."teacherId" = r."teacherId" AND a.type = 'LEAVE' AND a.status = 'APPROVED' AND a."startsAt" < r."endsAt" AND a."endsAt" > r."startsAt"
    UNION ALL
    SELECT 'Giáo viên đã báo bận / dời lịch cũ (' || public.dinh_dang_khung_gio_vn(d."oldStartsAt", d."oldEndsAt") || ') — ' || d.reason AS msg
    FROM public.yeu_cau_doi_lich d
    WHERE d."teacherId" = r."teacherId" AND d.status = 'APPROVED' AND d."oldStartsAt" < r."endsAt" AND d."oldEndsAt" > r."startsAt"
  ) t;$s$;
  IF strpos(v_def, v_old) = 0 THEN RAISE EXCEPTION 'dk_lich_day_kiem_tra anchor not found'; END IF;
  EXECUTE replace(v_def, v_old, v_new);

  -- 3. kiem_lich_thuc_hanh
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'kiem_lich_thuc_hanh';
  v_old := $s$    WHERE a."teacherId" = l."teacherId" AND a.type = 'LEAVE' AND status = 'APPROVED' AND a.status = 'APPROVED'
      AND a."startsAt" < l."endsAt" AND a."endsAt" > l."startsAt"
  ) THEN
    PERFORM public.loi('Giáo viên đã được duyệt nghỉ phép trong khung giờ này', '23505');
  END IF;$s$;
  v_new := $s$    WHERE a."teacherId" = l."teacherId" AND a.type = 'LEAVE' AND a.status = 'APPROVED'
      AND a."startsAt" < l."endsAt" AND a."endsAt" > l."startsAt"
  ) THEN
    PERFORM public.loi('Giáo viên đã được duyệt nghỉ phép trong khung giờ này', '23505');
  END IF;

  IF public.gv_bi_khoa_doi_lich(l."teacherId", l."startsAt", l."endsAt") IS NOT NULL THEN
    PERFORM public.loi('Giáo viên đã báo bận / dời lịch cũ khỏi khung giờ này (' || public.gv_bi_khoa_doi_lich(l."teacherId", l."startsAt", l."endsAt") || ')', '23505');
  END IF;$s$;
  IF strpos(v_def, v_old) = 0 THEN RAISE EXCEPTION 'kiem_lich_thuc_hanh anchor not found'; END IF;
  EXECUTE replace(v_def, v_old, v_new);

  -- 4. lt_kiem_tra_tuan
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'lt_kiem_tra_tuan';
  v_old := $s$      WHERE a."teacherId" = v_gv.id AND a.type = 'LEAVE' AND status = 'APPROVED' AND a.status = 'APPROVED'
        AND a."startsAt" < ((x->>'endsAt')::timestamptz AT TIME ZONE 'UTC')
        AND a."endsAt" > ((x->>'startsAt')::timestamptz AT TIME ZONE 'UTC')
    );$s$;
  v_new := $s$      WHERE a."teacherId" = v_gv.id AND a.type = 'LEAVE' AND a.status = 'APPROVED'
        AND a."startsAt" < ((x->>'endsAt')::timestamptz AT TIME ZONE 'UTC')
        AND a."endsAt" > ((x->>'startsAt')::timestamptz AT TIME ZONE 'UTC')
    ) OR EXISTS (
      SELECT 1 FROM public.yeu_cau_doi_lich d
      WHERE d."teacherId" = v_gv.id AND d.status = 'APPROVED'
        AND d."oldStartsAt" < ((x->>'endsAt')::timestamptz AT TIME ZONE 'UTC')
        AND d."oldEndsAt" > ((x->>'startsAt')::timestamptz AT TIME ZONE 'UTC')
    );$s$;
  IF strpos(v_def, v_old) = 0 THEN RAISE EXCEPTION 'lt_kiem_tra_tuan anchor not found'; END IF;
  EXECUTE replace(v_def, v_old, v_new);

  -- 5. lt_luu
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'lt_luu';
  v_old := $s$    WHERE a."teacherId" = t."teacherId" AND a.type = 'LEAVE' AND status = 'APPROVED' AND a.status = 'APPROVED'
      AND a."startsAt" < t."endsAt" AND a."endsAt" > t."startsAt"
  ) THEN
    PERFORM public.loi('Giáo viên đã được duyệt nghỉ phép trong khung giờ này', '23505');
  END IF;$s$;
  v_new := $s$    WHERE a."teacherId" = t."teacherId" AND a.type = 'LEAVE' AND a.status = 'APPROVED'
      AND a."startsAt" < t."endsAt" AND a."endsAt" > t."startsAt"
  ) THEN
    PERFORM public.loi('Giáo viên đã được duyệt nghỉ phép trong khung giờ này', '23505');
  END IF;

  IF public.gv_bi_khoa_doi_lich(t."teacherId", t."startsAt", t."endsAt") IS NOT NULL THEN
    PERFORM public.loi('Giáo viên đã báo bận / dời lịch cũ khỏi khung giờ này (' || public.gv_bi_khoa_doi_lich(t."teacherId", t."startsAt", t."endsAt") || ')', '23505');
  END IF;$s$;
  IF strpos(v_def, v_old) = 0 THEN RAISE EXCEPTION 'lt_luu anchor not found'; END IF;
  EXECUTE replace(v_def, v_old, v_new);

  -- 6. lt_luu_hang_loat
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'lt_luu_hang_loat';
  v_old := $s$      WHERE a."teacherId" = v_teacher_id AND a.type = 'LEAVE' AND status = 'APPROVED' AND a.status = 'APPROVED' AND a."startsAt" < v_e AND a."endsAt" > v_s
    ) THEN
      PERFORM public.loi(format('Giáo viên %s đang nghỉ phép vào %s', v_teacher_name, public.dinh_dang_khung_gio_vn(v_s, v_e)), '23505');
    END IF;$s$;
  v_new := $s$      WHERE a."teacherId" = v_teacher_id AND a.type = 'LEAVE' AND a.status = 'APPROVED' AND a."startsAt" < v_e AND a."endsAt" > v_s
    ) THEN
      PERFORM public.loi(format('Giáo viên %s đang nghỉ phép vào %s', v_teacher_name, public.dinh_dang_khung_gio_vn(v_s, v_e)), '23505');
    END IF;

    IF public.gv_bi_khoa_doi_lich(v_teacher_id, v_s, v_e) IS NOT NULL THEN
      PERFORM public.loi(format('Giáo viên %s đã báo bận / dời lịch cũ vào %s (%s)', v_teacher_name, public.dinh_dang_khung_gio_vn(v_s, v_e), public.gv_bi_khoa_doi_lich(v_teacher_id, v_s, v_e)), '23505');
    END IF;$s$;
  IF strpos(v_def, v_old) = 0 THEN RAISE EXCEPTION 'lt_luu_hang_loat anchor not found'; END IF;
  EXECUTE replace(v_def, v_old, v_new);

  -- 7. th_kiem_tra_kha_dung
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'th_kiem_tra_kha_dung';
  v_old := $s$        WHERE a."teacherId" = v_gv.id AND a.type = 'LEAVE' AND status = 'APPROVED' AND a.status = 'APPROVED' AND a."startsAt" < v_end AND a."endsAt" > v_start
        LIMIT 1;
      END IF;

      SELECT 'Có báo bận khung giờ này' INTO v_warn_reason$s$;
  v_new := $s$        WHERE a."teacherId" = v_gv.id AND a.type = 'LEAVE' AND a.status = 'APPROVED' AND a."startsAt" < v_end AND a."endsAt" > v_start
        LIMIT 1;
      END IF;

      IF v_busy_reason IS NULL THEN
        SELECT 'Đã báo bận / dời lịch cũ (' || coalesce(nullif(btrim(d.reason), ''), 'Đã duyệt dời lịch') || ')' INTO v_busy_reason
        FROM public.yeu_cau_doi_lich d
        WHERE d."teacherId" = v_gv.id AND d.status = 'APPROVED' AND d."oldStartsAt" < v_end AND d."oldEndsAt" > v_start
        LIMIT 1;
      END IF;

      SELECT 'Đang có đơn nghỉ phép chờ duyệt' INTO v_warn_reason$s$;
  IF strpos(v_def, v_old) = 0 THEN RAISE EXCEPTION 'th_kiem_tra_kha_dung anchor not found'; END IF;
  EXECUTE replace(v_def, v_old, v_new);

  -- 8. doi_lich_kiem_tra (chặn dời buổi khác quay lại khung giờ cũ đã báo bận)
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'doi_lich_kiem_tra';
  v_old := $s$  SELECT format('Bạn đang có đơn xin nghỉ phép CHỜ DUYỆT trùng khung giờ này (%s)', public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt")) INTO v_msg$s$;
  v_new := $s$  SELECT format('Bạn đã báo bận / dời lịch cũ khỏi khung giờ này (%s — %s)', public.dinh_dang_khung_gio_vn(d."oldStartsAt", d."oldEndsAt"), d.reason) INTO v_msg
    FROM public.yeu_cau_doi_lich d
   WHERE d."teacherId" = v_tid AND d.status = 'APPROVED'
     AND d."oldStartsAt" < v_new_end AND d."oldEndsAt" > v_new_start
   LIMIT 1;
  IF v_msg IS NOT NULL THEN v_errors := array_append(v_errors, v_msg); END IF;

  SELECT format('Bạn đang có đơn xin nghỉ phép CHỜ DUYỆT trùng khung giờ này (%s)', public.dinh_dang_khung_gio_vn(a."startsAt", a."endsAt")) INTO v_msg$s$;
  IF strpos(v_def, v_old) = 0 THEN RAISE EXCEPTION 'doi_lich_kiem_tra anchor not found'; END IF;
  EXECUTE replace(v_def, v_old, v_new);

  -- 9. doi_lich_duyet (ghi rõ khung giờ cũ đã khóa trong thông báo cho giáo viên)
  SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'doi_lich_duyet';
  v_old := $s$Admin đã duyệt dời %s từ (%s) sang (%s). Thời khóa biểu của bạn và học viên đã được cập nhật.%s',
        coalesce(v_target_label, 'buổi dạy'), v_old_text, v_new_text,$s$;
  v_new := $s$Admin đã duyệt dời %s từ (%s) sang (%s). Thời khóa biểu đã được cập nhật và khung giờ cũ (%s) đã được khóa báo bận trên bảng xếp lịch của Admin.%s',
        coalesce(v_target_label, 'buổi dạy'), v_old_text, v_new_text, v_old_text,$s$;
  IF strpos(v_def, v_old) = 0 THEN RAISE EXCEPTION 'doi_lich_duyet anchor not found'; END IF;
  EXECUTE replace(v_def, v_old, v_new);
END $$;

-- Bảo mật: thu hồi EXECUTE mặc định của PUBLIC & anon, chỉ giữ authenticated cho các RPC client cần dùng
REVOKE EXECUTE ON FUNCTION public.gv_bi_khoa_doi_lich(integer, timestamp without time zone, timestamp without time zone) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gui_thong_bao_nhom(integer, integer[], text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gui_thong_bao_tat_ca_admin(integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.json_doi_lich(public.yeu_cau_doi_lich) FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.lich_ranh_duyet(integer, jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.doi_lich_kiem_tra(jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.doi_lich_tao(jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.doi_lich_huy(integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.doi_lich_danh_sach(boolean, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.doi_lich_duyet(integer, jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_dem_cho_duyet() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.lich_ranh_duyet(integer, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.doi_lich_kiem_tra(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.doi_lich_tao(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.doi_lich_huy(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.doi_lich_danh_sach(boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.doi_lich_duyet(integer, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_dem_cho_duyet() TO authenticated;

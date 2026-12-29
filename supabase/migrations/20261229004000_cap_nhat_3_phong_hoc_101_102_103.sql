-- ============================================================================
-- Cập nhật danh sách phòng học cố định của trung tâm: Phòng 101, Phòng 102, Phòng 103
-- ============================================================================

CREATE OR REPLACE FUNCTION public.chuan_hoa_phong_lt(p_room text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT CASE lower(btrim(coalesce(p_room, '')))
    WHEN 'phòng 101' THEN 'phòng 101'
    WHEN 'phong 101' THEN 'phòng 101'
    WHEN '101' THEN 'phòng 101'
    WHEN 'phòng lt-101' THEN 'phòng 101'
    WHEN 'phòng lý thuyết 101' THEN 'phòng 101'
    WHEN 'phong ly thuyet 101' THEN 'phòng 101'
    WHEN 'phòng 102' THEN 'phòng 102'
    WHEN 'phong 102' THEN 'phòng 102'
    WHEN '102' THEN 'phòng 102'
    WHEN 'phòng lt-102' THEN 'phòng 102'
    WHEN 'phòng lý thuyết 102' THEN 'phòng 102'
    WHEN 'phong ly thuyet 102' THEN 'phòng 102'
    WHEN 'phòng 103' THEN 'phòng 103'
    WHEN 'phong 103' THEN 'phòng 103'
    WHEN '103' THEN 'phòng 103'
    WHEN 'phòng lt-103' THEN 'phòng 103'
    WHEN 'phòng lý thuyết 103' THEN 'phòng 103'
    WHEN 'phong ly thuyet 103' THEN 'phòng 103'
    ELSE lower(btrim(coalesce(p_room, '')))
  END
$$;

-- Đồng bộ tên phòng hiện có trong bảng lịch lý thuyết & đơn đăng ký lịch dạy
UPDATE public.lich_ly_thuyet
SET room = CASE public.chuan_hoa_phong_lt(room)
  WHEN 'phòng 101' THEN 'Phòng 101'
  WHEN 'phòng 102' THEN 'Phòng 102'
  WHEN 'phòng 103' THEN 'Phòng 103'
  WHEN 'phòng online zoom 01' THEN 'Phòng 103'
  ELSE room
END
WHERE room IS NOT NULL;

UPDATE public.teaching_schedule_requests
SET "requestedRoom" = CASE public.chuan_hoa_phong_lt("requestedRoom")
      WHEN 'phòng 101' THEN 'Phòng 101'
      WHEN 'phòng 102' THEN 'Phòng 102'
      WHEN 'phòng 103' THEN 'Phòng 103'
      WHEN 'phòng online zoom 01' THEN 'Phòng 103'
      ELSE "requestedRoom"
    END,
    "approvedRoom" = CASE public.chuan_hoa_phong_lt("approvedRoom")
      WHEN 'phòng 101' THEN 'Phòng 101'
      WHEN 'phòng 102' THEN 'Phòng 102'
      WHEN 'phòng 103' THEN 'Phòng 103'
      WHEN 'phòng online zoom 01' THEN 'Phòng 103'
      ELSE "approvedRoom"
    END
WHERE "requestedRoom" IS NOT NULL OR "approvedRoom" IS NOT NULL;

-- Cập nhật danh sách 3 phòng trong lt_kiem_tra_tuan, dk_lich_day_tuy_chon_gv, dk_lich_day_tao, dk_lich_day_kiem_tra
DO $$
DECLARE
  v_def text;
  v_fn text;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'lt_kiem_tra_tuan',
    'dk_lich_day_tuy_chon_gv',
    'dk_lich_day_tao',
    'dk_lich_day_kiem_tra'
  ]
  LOOP
    SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = v_fn;

    v_def := replace(v_def, '''Phòng LT-101'', ''Phòng LT-102'', ''Phòng Online Zoom 01''', '''Phòng 101'', ''Phòng 102'', ''Phòng 103''');
    v_def := replace(v_def, '(''Phòng LT-101''), (''Phòng LT-102''), (''Phòng Online Zoom 01'')', '(''Phòng 101''), (''Phòng 102''), (''Phòng 103'')');
    EXECUTE v_def;
  END LOOP;
END $$;

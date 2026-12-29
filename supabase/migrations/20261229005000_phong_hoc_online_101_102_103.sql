-- ============================================================================
-- Cập nhật 3 phòng học Lý thuyết của trung tâm sang 100% Online với 3 link riêng:
--   Phòng Online 101 -> https://meet.google.com/minhhuy-101
--   Phòng Online 102 -> https://meet.google.com/minhhuy-102
--   Phòng Online 103 -> https://meet.google.com/minhhuy-103
-- ============================================================================

CREATE OR REPLACE FUNCTION public.chuan_hoa_phong_lt(p_room text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT CASE lower(btrim(coalesce(p_room, '')))
    WHEN 'phòng online 101' THEN 'phòng online 101'
    WHEN 'phong online 101' THEN 'phòng online 101'
    WHEN 'phòng 101' THEN 'phòng online 101'
    WHEN 'phong 101' THEN 'phòng online 101'
    WHEN '101' THEN 'phòng online 101'
    WHEN 'phòng lt-101' THEN 'phòng online 101'
    WHEN 'phòng lý thuyết 101' THEN 'phòng online 101'
    WHEN 'phong ly thuyet 101' THEN 'phòng online 101'
    WHEN 'phòng online 102' THEN 'phòng online 102'
    WHEN 'phong online 102' THEN 'phòng online 102'
    WHEN 'phòng 102' THEN 'phòng online 102'
    WHEN 'phong 102' THEN 'phòng online 102'
    WHEN '102' THEN 'phòng online 102'
    WHEN 'phòng lt-102' THEN 'phòng online 102'
    WHEN 'phòng lý thuyết 102' THEN 'phòng online 102'
    WHEN 'phong ly thuyet 102' THEN 'phòng online 102'
    WHEN 'phòng online 103' THEN 'phòng online 103'
    WHEN 'phong online 103' THEN 'phòng online 103'
    WHEN 'phòng 103' THEN 'phòng online 103'
    WHEN 'phong 103' THEN 'phòng online 103'
    WHEN '103' THEN 'phòng online 103'
    WHEN 'phòng lt-103' THEN 'phòng online 103'
    WHEN 'phòng lý thuyết 103' THEN 'phòng online 103'
    WHEN 'phong ly thuyet 103' THEN 'phòng online 103'
    WHEN 'phòng online zoom 01' THEN 'phòng online 103'
    ELSE lower(btrim(coalesce(p_room, '')))
  END
$$;

CREATE OR REPLACE FUNCTION public.ten_phong_online_lt(p_room text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT CASE public.chuan_hoa_phong_lt(p_room)
    WHEN 'phòng online 101' THEN 'Phòng Online 101'
    WHEN 'phòng online 102' THEN 'Phòng Online 102'
    WHEN 'phòng online 103' THEN 'Phòng Online 103'
    ELSE nullif(btrim(coalesce(p_room, '')), '')
  END
$$;

CREATE OR REPLACE FUNCTION public.link_phong_online_lt(p_room text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $$
  SELECT CASE public.chuan_hoa_phong_lt(p_room)
    WHEN 'phòng online 101' THEN 'https://meet.google.com/minhhuy-101'
    WHEN 'phòng online 102' THEN 'https://meet.google.com/minhhuy-102'
    WHEN 'phòng online 103' THEN 'https://meet.google.com/minhhuy-103'
    ELSE NULL
  END
$$;

-- Đồng bộ tên phòng & tự điền link Online cho các bản ghi hiện có
UPDATE public.lich_ly_thuyet
SET room = public.ten_phong_online_lt(room),
    "meetingUrl" = coalesce(public.link_phong_online_lt(room), "meetingUrl")
WHERE room IS NOT NULL;

UPDATE public.teaching_schedule_requests
SET "requestedRoom" = CASE WHEN "requestedRoom" IS NOT NULL THEN public.ten_phong_online_lt("requestedRoom") ELSE NULL END,
    "approvedRoom" = CASE WHEN "approvedRoom" IS NOT NULL THEN public.ten_phong_online_lt("approvedRoom") ELSE NULL END
WHERE "requestedRoom" IS NOT NULL OR "approvedRoom" IS NOT NULL;

-- Cập nhật 7 RPC xếp lịch & đăng ký lịch dạy dùng 3 phòng Online 101/102/103 + tự gắn link riêng
DO $$
DECLARE
  v_def text;
  v_new text;
  v_fn text;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'lt_kiem_tra_tuan',
    'dk_lich_day_tuy_chon_gv',
    'dk_lich_day_kiem_tra'
  ]
  LOOP
    SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = v_fn;

    v_new := replace(v_def, '''Phòng 101'', ''Phòng 102'', ''Phòng 103''', '''Phòng Online 101'', ''Phòng Online 102'', ''Phòng Online 103''');
    v_new := replace(v_new, '(''Phòng 101''), (''Phòng 102''), (''Phòng 103'')', '(''Phòng Online 101''), (''Phòng Online 102''), (''Phòng Online 103'')');
    IF v_new <> v_def THEN
      EXECUTE v_new;
    END IF;
  END LOOP;

  -- dk_lich_day_tao: chấp nhận mọi biến thể 101/102/103 và chuẩn hóa sang 'Phòng Online 101/102/103'
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'dk_lich_day_tao';

  v_new := replace(
    v_def,
    'IF v_room IS NOT NULL AND v_room NOT IN (''Phòng 101'', ''Phòng 102'', ''Phòng 103'') THEN',
    'IF v_room IS NOT NULL AND public.chuan_hoa_phong_lt(v_room) NOT IN (''phòng online 101'', ''phòng online 102'', ''phòng online 103'') THEN'
  );
  v_new := replace(
    v_new,
    'v_room text := nullif(btrim(coalesce(p->>''requestedRoom'', '''')), '''');',
    'v_room text := public.ten_phong_online_lt(nullif(btrim(coalesce(p->>''requestedRoom'', '''')), ''''));'
  );
  IF v_new <> v_def THEN
    EXECUTE v_new;
  END IF;

  -- dk_lich_day_duyet: chuẩn hóa tên phòng và luôn tự gán link Online tương ứng 101/102/103
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'dk_lich_day_duyet';

  v_new := replace(
    v_def,
    'v_meeting_url := CASE WHEN public.chuan_hoa_phong_lt(v_room) = ''phòng online zoom 01'' THEN ''https://zoom.us/j/minhhuy-lt01'' ELSE NULL END;',
    'v_room := public.ten_phong_online_lt(v_room); v_meeting_url := public.link_phong_online_lt(v_room);'
  );
  IF v_new <> v_def THEN
    EXECUTE v_new;
  END IF;

  -- lt_luu: chuẩn hóa tên phòng và tự gán link Online nếu meetingUrl trống
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'lt_luu';

  v_new := replace(
    v_def,
    'IF p ? ''meetingUrl'' THEN t."meetingUrl" := nullif(btrim(p->>''meetingUrl''), ''''); END IF;',
    'IF p ? ''meetingUrl'' THEN t."meetingUrl" := nullif(btrim(p->>''meetingUrl''), ''''); END IF; IF t.room IS NOT NULL THEN t.room := public.ten_phong_online_lt(t.room); IF t."meetingUrl" IS NULL THEN t."meetingUrl" := public.link_phong_online_lt(t.room); END IF; END IF;'
  );
  IF v_new <> v_def THEN
    EXECUTE v_new;
  END IF;

  -- lt_luu_hang_loat: chuẩn hóa tên phòng và tự gán link Online tương ứng
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'lt_luu_hang_loat';

  v_new := replace(
    v_def,
    'v_room text := nullif(btrim(coalesce(p->>''room'', '''')), '''');',
    'v_room text := public.ten_phong_online_lt(nullif(btrim(coalesce(p->>''room'', '''')), ''''));'
  );
  v_new := replace(
    v_new,
    'CASE WHEN public.chuan_hoa_phong_lt(v_room) = ''phòng online zoom 01'' AND v_url IS NULL THEN ''https://zoom.us/j/minhhuy-lt01'' ELSE v_url END',
    'coalesce(v_url, public.link_phong_online_lt(v_room))'
  );
  IF v_new <> v_def THEN
    EXECUTE v_new;
  END IF;
END $$;

-- ============================================================================
-- Bổ sung giáo viên phụ trách khóa học (lop_hoc.teacherId)
--   - Nullable để tương thích các khóa lịch sử cũ; bắt buộc ở API + UI khi tạo khóa mới.
-- ============================================================================

ALTER TABLE public.lop_hoc
  ADD COLUMN IF NOT EXISTS "teacherId" integer REFERENCES public.ho_so_giao_vien(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS lop_hoc_teacher_id_idx
  ON public.lop_hoc("teacherId")
  WHERE "teacherId" IS NOT NULL;

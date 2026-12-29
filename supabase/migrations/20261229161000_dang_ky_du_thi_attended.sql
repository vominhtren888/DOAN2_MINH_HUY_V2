ALTER TABLE public.dang_ky_du_thi
  ADD COLUMN IF NOT EXISTS attended boolean NOT NULL DEFAULT false;
UPDATE public.dang_ky_du_thi SET attended = true WHERE result IS NOT NULL;

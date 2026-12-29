CREATE TABLE IF NOT EXISTS public.yeu_cau_cap_lai_mat_khau (
  id serial PRIMARY KEY,
  "userId" integer NOT NULL REFERENCES public.nguoi_dung(id) ON DELETE CASCADE,
  note text,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'RESOLVED', 'REJECTED')),
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "resolvedAt" timestamptz,
  "resolvedById" integer REFERENCES public.nguoi_dung(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS yeu_cau_cap_lai_mat_khau_one_pending_idx
  ON public.yeu_cau_cap_lai_mat_khau ("userId")
  WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS yeu_cau_cap_lai_mat_khau_status_created_idx
  ON public.yeu_cau_cap_lai_mat_khau (status, "createdAt" DESC);

ALTER TABLE public.yeu_cau_cap_lai_mat_khau ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS yeu_cau_cap_lai_mk_select ON public.yeu_cau_cap_lai_mat_khau;
CREATE POLICY yeu_cau_cap_lai_mk_select ON public.yeu_cau_cap_lai_mat_khau
  FOR SELECT TO authenticated
  USING ((select public.auth_role()) = 'ADMIN' OR "userId" = (select public.auth_user_id()));

DROP POLICY IF EXISTS yeu_cau_cap_lai_mk_insert ON public.yeu_cau_cap_lai_mat_khau;
CREATE POLICY yeu_cau_cap_lai_mk_insert ON public.yeu_cau_cap_lai_mat_khau
  FOR INSERT TO authenticated
  WITH CHECK (
    (select public.auth_role()) = 'STUDENT'
    AND "userId" = (select public.auth_user_id())
    AND status = 'PENDING'
  );

DROP POLICY IF EXISTS yeu_cau_cap_lai_mk_update ON public.yeu_cau_cap_lai_mat_khau;
CREATE POLICY yeu_cau_cap_lai_mk_update ON public.yeu_cau_cap_lai_mat_khau
  FOR UPDATE TO authenticated
  USING ((select public.auth_role()) = 'ADMIN')
  WITH CHECK ((select public.auth_role()) = 'ADMIN');

DROP POLICY IF EXISTS yeu_cau_cap_lai_mk_delete ON public.yeu_cau_cap_lai_mat_khau;
CREATE POLICY yeu_cau_cap_lai_mk_delete ON public.yeu_cau_cap_lai_mat_khau
  FOR DELETE TO authenticated
  USING ((select public.auth_role()) = 'ADMIN');

REVOKE ALL ON public.yeu_cau_cap_lai_mat_khau FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.yeu_cau_cap_lai_mat_khau TO authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE public.yeu_cau_cap_lai_mat_khau_id_seq TO authenticated, service_role;

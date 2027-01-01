import { getSiteInfo } from "@/lib/api";
import { resolveActiveHoliday } from "@/lib/holiday-theme";
import { HieuUngLeHoi } from "./holiday-theme-layer";

export async function LopGiaoDienLe() {
  const info = await getSiteInfo();
  const holiday = resolveActiveHoliday(info);

  return (
    <>
      <span
        id="mh-holiday-marker"
        data-holiday={holiday.activeTheme}
        data-effects={holiday.effects ? "on" : "off"}
        hidden
        aria-hidden="true"
      />
      <HieuUngLeHoi holiday={holiday} />
    </>
  );
}

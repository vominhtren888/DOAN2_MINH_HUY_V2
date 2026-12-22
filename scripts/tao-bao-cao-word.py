#!/usr/bin/env python3
"""
Chuyển docs/BAO_CAO_DO_AN_2_MOI.md thành docs/BAO_CAO_DO_AN_2_MOI.docx
chuẩn trình bày báo cáo đồ án đại học (A4, Times New Roman 13pt, lề 3-2-2-2 cm,
trang bìa, Mục lục tự động TOC XML field, số trang chân trang bỏ trang bìa,
bảng lặp tiêu đề, hình ảnh chụp mới & sơ đồ Mermaid PNG độ phân giải cao).
"""
from __future__ import annotations

import os
import re
from pathlib import Path
from PIL import Image
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parent.parent
MD_PATH = ROOT / "docs" / "BAO_CAO_DO_AN_2_MOI.md"
OUT_PATH = ROOT / "docs" / "BAO_CAO_DO_AN_2_MOI.docx"
SHOTS = ROOT / "docs" / "screenshots-new"
DIAGRAMS = ROOT / "docs" / "diagrams"

FONT_NAME = "Times New Roman"
NAVY_HEX = "0F4C81"
NAVY = RGBColor(0x0F, 0x4C, 0x81)
TEXT_DARK = RGBColor(0x11, 0x18, 0x27)
MUTED = RGBColor(0x47, 0x55, 0x69)

# Ánh xạ Hình -> file ảnh tương ứng (hoặc None nếu chưa chụp được)
FIG_MAP: dict[str, tuple[Path | None, str, str | None]] = {
    "1": (SHOTS / "01-trang-chu.png", "Trang chủ website công khai (/)", None),
    "2": (DIAGRAMS / "fig2-use-case.png", "Sơ đồ Use Case tổng quát", None),
    "3": (DIAGRAMS / "fig3-kien-truc.png", "Sơ đồ kiến trúc tổng thể hệ thống", None),
    "4": (DIAGRAMS / "fig4-erd.png", "Sơ đồ ERD nhóm bảng cốt lõi", None),
    "5": (DIAGRAMS / "fig5-sequence-payos.png", "Sơ đồ tuần tự thanh toán PayOS và mở khóa tài khoản", None),
    "6": (SHOTS / "02-dang-nhap.png", "Trang đăng nhập (/login) với 5 vai trò cân bằng 3+2", None),
    "7": (SHOTS / "03-dang-ky.png", "Form đăng ký khóa học (/dang-ky)", None),
    "8": (SHOTS / "04-student-dashboard.png", "Dashboard học viên (/student/dashboard) giao diện mới", None),
    "9": (SHOTS / "05-student-exams.png", "Trang thi thử và lộ trình bộ đề (/student/exams)", None),
    "10": (SHOTS / "06-student-payments.png", "Trang học phí học viên (/student/payments) — Đợt 1, Đợt 2 và Xuất hóa đơn PDF", None),
    "11": (SHOTS / "07-teacher-dashboard.png", "Dashboard giáo viên (/teacher/dashboard) giao diện mới", None),
    "12": (SHOTS / "08-teacher-dat.png", "Trang Tiến độ DAT giáo viên (/teacher/dat) — Nhập DAT Excel & Xuất Excel", None),
    "13": (SHOTS / "09-admin-registrations.png", "Quản trị hồ sơ tuyển sinh (/admin/registrations)", None),
    "14": (SHOTS / "10-admin-reports.png", "Báo cáo quản trị (/admin/reports)", None),
}

INLINE_RE = re.compile(r"(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)")


def set_run_font(run, size_pt: float = 13, bold: bool = False, italic: bool = False, color: RGBColor = TEXT_DARK, font_name: str = FONT_NAME):
    run.font.name = font_name
    run.font.size = Pt(size_pt)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = color
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rFonts.set(qn(attr), font_name)


def add_inline_runs(paragraph, text: str, size_pt: float = 13, base_color: RGBColor = TEXT_DARK, base_italic: bool = False):
    pos = 0
    for m in INLINE_RE.finditer(text):
        if m.start() > pos:
            r = paragraph.add_run(text[pos : m.start()])
            set_run_font(r, size_pt=size_pt, italic=base_italic, color=base_color)
        token = m.group(0)
        if token.startswith("**") and token.endswith("**"):
            r = paragraph.add_run(token[2:-2])
            set_run_font(r, size_pt=size_pt, bold=True, italic=base_italic, color=base_color)
        elif token.startswith("*") and token.endswith("*"):
            r = paragraph.add_run(token[1:-1])
            set_run_font(r, size_pt=size_pt, italic=True, color=base_color)
        elif token.startswith("`") and token.endswith("`"):
            r = paragraph.add_run(token[1:-1])
            set_run_font(r, size_pt=max(size_pt - 1, 10.0), italic=base_italic, color=NAVY)
        pos = m.end()
    if pos < len(text):
        r = paragraph.add_run(text[pos:])
        set_run_font(r, size_pt=size_pt, italic=base_italic, color=base_color)


def set_page_setup(section):
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.left_margin = Cm(3.0)
    section.right_margin = Cm(2.0)
    section.top_margin = Cm(2.0)
    section.bottom_margin = Cm(2.0)
    section.header_distance = Cm(1.0)
    section.footer_distance = Cm(1.0)


def set_cover_border(section):
    sectPr = section._sectPr
    existing = sectPr.find(qn("w:pgBorders"))
    if existing is not None:
        sectPr.remove(existing)
    borders = parse_xml(
        f'<w:pgBorders {nsdecls("w")} w:offsetFrom="page">'
        f'  <w:top w:val="double" w:sz="12" w:space="24" w:color="{NAVY_HEX}"/>'
        f'  <w:left w:val="double" w:sz="12" w:space="24" w:color="{NAVY_HEX}"/>'
        f'  <w:bottom w:val="double" w:sz="12" w:space="24" w:color="{NAVY_HEX}"/>'
        f'  <w:right w:val="double" w:sz="12" w:space="24" w:color="{NAVY_HEX}"/>'
        f'</w:pgBorders>'
    )
    sectPr.append(borders)


def clear_page_border(section):
    sectPr = section._sectPr
    existing = sectPr.find(qn("w:pgBorders"))
    if existing is not None:
        sectPr.remove(existing)


def add_field(paragraph, field_text: str, size_pt: float = 11, color: RGBColor = MUTED, placeholder: str = ""):
    r_begin = paragraph.add_run()
    set_run_font(r_begin, size_pt=size_pt, color=color)
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    r_begin._r.append(fld_begin)

    r_instr = paragraph.add_run()
    set_run_font(r_instr, size_pt=size_pt, color=color)
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = f" {field_text} "
    r_instr._r.append(instr)

    r_sep = paragraph.add_run()
    set_run_font(r_sep, size_pt=size_pt, color=color)
    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    r_sep._r.append(fld_sep)

    if placeholder:
        r_ph = paragraph.add_run(placeholder)
        set_run_font(r_ph, size_pt=size_pt, italic=True, color=color)

    r_end = paragraph.add_run()
    set_run_font(r_end, size_pt=size_pt, color=color)
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    r_end._r.append(fld_end)


def enable_update_fields_on_open(doc: Document):
    settings = doc.settings.element
    if settings.find(qn("w:updateFields")) is None:
        uf = OxmlElement("w:updateFields")
        uf.set(qn("w:val"), "true")
        settings.append(uf)


def configure_styles(doc: Document):
    normal = doc.styles["Normal"]
    normal.font.name = FONT_NAME
    normal.font.size = Pt(13)
    normal.font.color.rgb = TEXT_DARK
    rPr = normal.element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rFonts.set(qn(attr), FONT_NAME)
    normal.paragraph_format.line_spacing = 1.3
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

    heading_specs = [
        ("Heading 1", 16, 14, 8, True),
        ("Heading 2", 14, 12, 6, False),
        ("Heading 3", 13, 8, 4, False),
    ]
    for name, sz, sp_before, sp_after, border_bottom in heading_specs:
        st = doc.styles[name]
        st.font.name = FONT_NAME
        st.font.size = Pt(sz)
        st.font.bold = True
        st.font.color.rgb = NAVY
        rPr = st.element.get_or_add_rPr()
        rFonts = rPr.find(qn("w:rFonts"))
        if rFonts is None:
            rFonts = OxmlElement("w:rFonts")
            rPr.insert(0, rFonts)
        for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
            rFonts.set(qn(attr), FONT_NAME)
        pf = st.paragraph_format
        pf.space_before = Pt(sp_before)
        pf.space_after = Pt(sp_after)
        pf.line_spacing = 1.2
        pf.keep_with_next = True
        pf.alignment = WD_ALIGN_PARAGRAPH.LEFT
        if border_bottom:
            pPr = st.element.get_or_add_pPr()
            old_bdr = pPr.find(qn("w:pBdr"))
            if old_bdr is not None:
                pPr.remove(old_bdr)
            pPr.append(
                parse_xml(
                    f'<w:pBdr {nsdecls("w")}>'
                    f'  <w:bottom w:val="single" w:sz="8" w:space="4" w:color="{NAVY_HEX}"/>'
                    f'</w:pBdr>'
                )
            )


def set_cell_shading(cell, fill_hex: str):
    tcPr = cell._tc.get_or_add_tcPr()
    old = tcPr.find(qn("w:shd"))
    if old is not None:
        tcPr.remove(old)
    tcPr.append(parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>'))


def set_cell_margins(cell, top=80, bottom=80, left=110, right=110):
    tcPr = cell._tc.get_or_add_tcPr()
    old = tcPr.find(qn("w:tcMar"))
    if old is not None:
        tcPr.remove(old)
    tcPr.append(
        parse_xml(
            f'<w:tcMar {nsdecls("w")}>'
            f'  <w:top w:w="{top}" w:type="dxa"/>'
            f'  <w:bottom w:w="{bottom}" w:type="dxa"/>'
            f'  <w:left w:w="{left}" w:type="dxa"/>'
            f'  <w:right w:w="{right}" w:type="dxa"/>'
            f'</w:tcMar>'
        )
    )


def set_table_borders(table, color: str = "94A3B8", sz: str = "4"):
    tblPr = table._tbl.tblPr
    old = tblPr.find(qn("w:tblBorders"))
    if old is not None:
        tblPr.remove(old)
    tblPr.append(
        parse_xml(
            f'<w:tblBorders {nsdecls("w")}>'
            f'  <w:top w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'  <w:bottom w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'  <w:left w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'  <w:right w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'  <w:insideH w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'  <w:insideV w:val="single" w:sz="{sz}" w:space="0" w:color="{color}"/>'
            f'</w:tblBorders>'
        )
    )


def add_styled_table(doc: Document, rows: list[list[str]]):
    if not rows:
        return
    ncols = max(len(r) for r in rows)
    table = doc.add_table(rows=len(rows), cols=ncols)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = True
    set_table_borders(table)

    # Cân đối chiều rộng cột theo số cột (tổng 16.0 cm)
    if ncols == 2:
        widths = [4.6, 11.4]
    elif ncols == 3:
        widths = [3.6, 8.2, 4.2]
    else:
        widths = [16.0 / ncols] * ncols

    for r_idx, row_data in enumerate(rows):
        tr = table.rows[r_idx]._tr
        trPr = tr.get_or_add_trPr()
        if trPr.find(qn("w:cantSplit")) is None:
            trPr.append(OxmlElement("w:cantSplit"))
        if r_idx == 0 and trPr.find(qn("w:tblHeader")) is None:
            trPr.append(OxmlElement("w:tblHeader"))

        for c_idx in range(ncols):
            cell = table.cell(r_idx, c_idx)
            cell.width = Cm(widths[c_idx])
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            set_cell_margins(cell, top=85, bottom=85, left=110, right=110)
            p = cell.paragraphs[0]
            p.paragraph_format.line_spacing = 1.15
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            txt = row_data[c_idx].strip() if c_idx < len(row_data) else ""
            if r_idx == 0:
                set_cell_shading(cell, "E6F0F8")
                r = p.add_run(re.sub(r"\*\*|`", "", txt))
                set_run_font(r, size_pt=11.5, bold=True, color=NAVY)
            else:
                if r_idx % 2 == 0:
                    set_cell_shading(cell, "F8FAFC")
                add_inline_runs(p, txt, size_pt=11.5, base_color=TEXT_DARK)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(6)


def add_figure(doc: Document, fig_num: str):
    img_path, caption, missing_note = FIG_MAP[fig_num]
    if img_path is not None and img_path.exists():
        with Image.open(img_path) as im:
            px_w, px_h = im.size
        aspect = px_h / max(px_w, 1)
        max_w = 15.5
        max_h = 19.2
        w_cm = max_w
        h_cm = w_cm * aspect
        if h_cm > max_h:
            h_cm = max_h
            w_cm = h_cm / aspect

        p_img = doc.add_paragraph()
        p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_img.paragraph_format.space_before = Pt(8)
        p_img.paragraph_format.space_after = Pt(4)
        p_img.paragraph_format.line_spacing = 1.0
        p_img.paragraph_format.keep_with_next = True
        run = p_img.add_run()
        run.add_picture(str(img_path), width=Cm(w_cm))
    else:
        # Khung ghi chú rõ ràng khi chưa có ảnh mới
        tbl = doc.add_table(rows=1, cols=1)
        tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        cell = tbl.cell(0, 0)
        cell.width = Cm(15.2)
        set_cell_shading(cell, "F8FAFC")
        set_cell_margins(cell, top=220, bottom=220, left=220, right=220)
        tcPr = cell._tc.get_or_add_tcPr()
        tcPr.append(
            parse_xml(
                f'<w:tcBorders {nsdecls("w")}>'
                f'  <w:top w:val="dashed" w:sz="8" w:space="0" w:color="64748B"/>'
                f'  <w:left w:val="dashed" w:sz="8" w:space="0" w:color="64748B"/>'
                f'  <w:bottom w:val="dashed" w:sz="8" w:space="0" w:color="64748B"/>'
                f'  <w:right w:val="dashed" w:sz="8" w:space="0" w:color="64748B"/>'
                f'</w:tcBorders>'
            )
        )
        p_box = cell.paragraphs[0]
        p_box.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_box.paragraph_format.space_after = Pt(0)
        p_box.paragraph_format.line_spacing = 1.25
        note = missing_note or f"Chưa có ảnh: {img_path}"
        r = p_box.add_run(f"[VỊ TRÍ HÌNH {fig_num}] {note}")
        set_run_font(r, size_pt=11.5, italic=True, color=MUTED)

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(3)
    p_cap.paragraph_format.space_after = Pt(10)
    p_cap.paragraph_format.line_spacing = 1.15
    rc = p_cap.add_run(f"Hình {fig_num}: {caption}")
    set_run_font(rc, size_pt=11.5, italic=True, color=MUTED)


def build_cover_page(doc: Document):
    sec = doc.sections[0]
    set_page_setup(sec)
    set_cover_border(sec)
    sec.different_first_page_header_footer = True

    def center_p(text: str, size: float, bold: bool = False, italic: bool = False, color: RGBColor = TEXT_DARK, before: float = 0, after: float = 6):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(before)
        p.paragraph_format.space_after = Pt(after)
        p.paragraph_format.line_spacing = 1.25
        r = p.add_run(text)
        set_run_font(r, size_pt=size, bold=bold, italic=italic, color=color)
        return p

    center_p("TRƯỜNG ĐẠI HỌC BẠC LIÊU", 15, bold=True, color=NAVY, before=18, after=4)
    center_p("NGÀNH CÔNG NGHỆ PHẦN MỀM", 13, bold=True, color=TEXT_DARK, before=0, after=12)

    p_line = doc.add_paragraph()
    p_line.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_line.paragraph_format.space_after = Pt(42)
    r_line = p_line.add_run("─────────────────────")
    set_run_font(r_line, size_pt=12, color=NAVY)

    center_p("BÁO CÁO ĐỒ ÁN 2", 26, bold=True, color=NAVY, before=18, after=22)
    center_p("ĐỀ TÀI", 13, bold=True, color=MUTED, before=8, after=8)
    center_p(
        "XÂY DỰNG HỆ THỐNG WEBSITE VÀ QUẢN LÝ ĐÀO TẠO LÁI XE Ô TÔ\nCHO TRUNG TÂM ĐÀO TẠO LÁI XE Ô TÔ MINH HUY (HẠNG B VÀ C1)",
        15.5,
        bold=True,
        color=TEXT_DARK,
        before=0,
        after=48,
    )

    info_tbl = doc.add_table(rows=5, cols=2)
    info_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tblPr = info_tbl._tbl.tblPr
    tblPr.append(
        parse_xml(
            f'<w:tblBorders {nsdecls("w")}>'
            '  <w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/>'
            '  <w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/>'
            '</w:tblBorders>'
        )
    )
    info_rows = [
        ("Sinh viên thực hiện:", "Võ Minh Trên"),
        ("MSSV:", "237480201028"),
        ("Lớp:", "17DCNPM"),
        ("Ngành:", "Công nghệ phần mềm"),
        ("Giảng viên hướng dẫn:", "[ĐIỀN TÊN GVHD]"),
    ]
    for i, (k, v) in enumerate(info_rows):
        c0, c1 = info_tbl.cell(i, 0), info_tbl.cell(i, 1)
        c0.width = Cm(6.0)
        c1.width = Cm(7.5)
        set_cell_margins(c0, top=60, bottom=60, left=80, right=80)
        set_cell_margins(c1, top=60, bottom=60, left=80, right=80)
        p0 = c0.paragraphs[0]
        p0.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p0.paragraph_format.space_after = Pt(0)
        r0 = p0.add_run(k)
        set_run_font(r0, size_pt=13, bold=True, color=TEXT_DARK)
        p1 = c1.paragraphs[0]
        p1.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p1.paragraph_format.space_after = Pt(0)
        r1 = p1.add_run(v)
        set_run_font(r1, size_pt=13, bold=(i == 0), color=TEXT_DARK)

    center_p("Bạc Liêu, năm 2026", 13, italic=True, color=MUTED, before=135, after=0)

    # Section mới cho nội dung chính (không có viền bìa, bắt đầu đánh số trang từ 1)
    content_sec = doc.add_section(WD_SECTION.NEW_PAGE)
    set_page_setup(content_sec)
    clear_page_border(content_sec)
    content_sec.different_first_page_header_footer = False
    content_sec.footer.is_linked_to_previous = False
    content_sec.header.is_linked_to_previous = False

    # Đánh lại số trang bắt đầu từ 1 ở section nội dung
    sectPr = content_sec._sectPr
    pgNumType = OxmlElement("w:pgNumType")
    pgNumType.set(qn("w:start"), "1")
    sectPr.append(pgNumType)

    p_foot = content_sec.footer.paragraphs[0]
    p_foot.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_foot.paragraph_format.space_before = Pt(0)
    p_foot.paragraph_format.space_after = Pt(0)
    add_field(p_foot, "PAGE", size_pt=11, color=MUTED, placeholder="1")


def build_toc_page(doc: Document):
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(4)
    p_title.paragraph_format.space_after = Pt(14)
    r = p_title.add_run("MỤC LỤC")
    set_run_font(r, size_pt=16, bold=True, color=NAVY)

    p_toc = doc.add_paragraph()
    p_toc.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p_toc.paragraph_format.line_spacing = 1.3
    p_toc.paragraph_format.space_after = Pt(8)
    add_field(
        p_toc,
        'TOC \\o "1-3" \\h \\z \\u',
        size_pt=12,
        color=MUTED,
        placeholder="(Bấm chuột phải vào đây và chọn Update Field -> Update entire table để hiển thị Mục lục tự động)",
    )

    p_note = doc.add_paragraph()
    p_note.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_note.paragraph_format.space_before = Pt(10)
    p_note.paragraph_format.space_after = Pt(6)
    rn = p_note.add_run(
        "Ghi chú nguồn dữ liệu: Báo cáo được đối chiếu theo mã nguồn thực tế trên nhánh main "
        "(commit 7728516, kiến trúc Next.js 16.5.1 App Router + Supabase / PostgreSQL 17.12), "
        "cập nhật ngày 19/12/2026. Các sơ đồ được kết xuất từ Mermaid sang ảnh PNG độ phân giải cao; "
        "các ảnh giao diện được chụp mới từ hệ thống đang chạy tại http://localhost:3000."
    )
    set_run_font(rn, size_pt=11.5, italic=True, color=MUTED)
    doc.add_page_break()


def parse_and_render_body(doc: Document, md_text: str):
    # Bắt đầu từ "## Chương 1."
    start_idx = md_text.find("## Chương 1.")
    if start_idx == -1:
        raise ValueError("Không tìm thấy '## Chương 1.' trong file markdown.")
    lines = md_text[start_idx:].splitlines()

    i = 0
    in_mermaid = False
    emitted_figs: set[str] = set()

    while i < len(lines):
        raw = lines[i]
        line = raw.strip()

        # Bỏ qua code block mermaid (đã có PNG ở dòng Hình X)
        if line.startswith("```mermaid"):
            in_mermaid = True
            i += 1
            continue
        if in_mermaid:
            if line.startswith("```"):
                in_mermaid = False
            i += 1
            continue

        if not line or line == "---":
            i += 1
            continue

        # Bảng Markdown
        if line.startswith("|") and line.endswith("|"):
            tbl_rows: list[list[str]] = []
            while i < len(lines) and lines[i].strip().startswith("|") and lines[i].strip().endswith("|"):
                row_txt = lines[i].strip().strip("|")
                cells = [c.strip() for c in row_txt.split("|")]
                if not all(re.fullmatch(r":?-+:?", c.replace(" ", "")) for c in cells):
                    tbl_rows.append(cells)
                i += 1
            add_styled_table(doc, tbl_rows)
            continue

        # Heading 1 / 2 / 3
        if line.startswith("## "):
            title = line[3:].strip()
            # Ngắt trang trước mỗi Chương mới (trừ Chương 1 đã có page break sau TOC)
            if title.startswith("Chương ") and not title.startswith("Chương 1."):
                doc.add_page_break()
            p = doc.add_paragraph(style="Heading 1")
            r = p.add_run(title)
            set_run_font(r, size_pt=16, bold=True, color=NAVY)
            i += 1
            continue

        if line.startswith("### "):
            p = doc.add_paragraph(style="Heading 2")
            r = p.add_run(line[4:].strip())
            set_run_font(r, size_pt=14, bold=True, color=NAVY)
            i += 1
            continue

        if line.startswith("#### "):
            p = doc.add_paragraph(style="Heading 3")
            r = p.add_run(line[5:].strip())
            set_run_font(r, size_pt=13, bold=True, color=NAVY)
            i += 1
            continue

        # Dòng Hình X (cả dạng placeholder lẫn dạng tiêu đề sơ đồ)
        fig_match = re.match(r"^(?:[-*]\s*)?\*\*Hình\s+(\d+)\.", line)
        if fig_match:
            fnum = fig_match.group(1)
            if fnum in FIG_MAP and fnum not in emitted_figs:
                add_figure(doc, fnum)
                emitted_figs.add(fnum)
            i += 1
            continue

        # Danh sách gạch đầu dòng (hỗ trợ thụt 2 dấu cách cho bullet cấp 2)
        m_ul = re.match(r"^(\s*)-\s+(.*)$", raw)
        if m_ul:
            indent_spaces = len(m_ul.group(1))
            content = m_ul.group(2).strip()
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            p.paragraph_format.line_spacing = 1.3
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(3)
            if indent_spaces >= 2:
                p.paragraph_format.left_indent = Cm(1.3)
                p.paragraph_format.first_line_indent = Cm(-0.4)
                rb = p.add_run("◦  ")
            else:
                p.paragraph_format.left_indent = Cm(0.75)
                p.paragraph_format.first_line_indent = Cm(-0.4)
                rb = p.add_run("•  ")
            set_run_font(rb, size_pt=12.5, bold=True, color=NAVY)
            add_inline_runs(p, content, size_pt=13)
            i += 1
            continue

        # Danh sách đánh số
        m_ol = re.match(r"^(\d+)\.\s+(.*)$", line)
        if m_ol:
            num, content = m_ol.group(1), m_ol.group(2).strip()
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            p.paragraph_format.line_spacing = 1.3
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.left_indent = Cm(0.75)
            p.paragraph_format.first_line_indent = Cm(-0.5)
            rn = p.add_run(f"{num}. ")
            set_run_font(rn, size_pt=13, bold=True, color=NAVY)
            add_inline_runs(p, content, size_pt=13)
            i += 1
            continue

        # Đoạn văn thông thường
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.line_spacing = 1.3
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(6)
        p.paragraph_format.first_line_indent = Cm(0.8)
        add_inline_runs(p, line, size_pt=13)
        i += 1

    print(f"Embedded/noted figures: {sorted(emitted_figs, key=int)}")


def main():
    md_text = MD_PATH.read_text(encoding="utf-8")
    doc = Document()
    configure_styles(doc)
    enable_update_fields_on_open(doc)
    build_cover_page(doc)
    build_toc_page(doc)
    parse_and_render_body(doc, md_text)
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(OUT_PATH))
    size_mb = OUT_PATH.stat().st_size / (1024 * 1024)
    print(f"Saved: {OUT_PATH} ({size_mb:.2f} MB)")


if __name__ == "__main__":
    main()

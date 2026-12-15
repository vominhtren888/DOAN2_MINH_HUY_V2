#!/usr/bin/env python3
"""Xuất docs/BAO_CAO_DO_AN_2.md thành docs/BAO_CAO_DO_AN_2.docx (python-docx).

Chạy từ thư mục gốc:  python3 scripts/xuat-bao-cao-word.py [vào.md] [ra.docx]
Trình bày: Times New Roman 13, giãn dòng 1,35, căn đều, lề trái 3 cm, phải/trên/dưới 2 cm, A4.
Heading 1/2/3 dùng style của Word nên Mục lục (trường TOC) tự cập nhật: mở file, bấm phải vào Mục lục, Update Field.
Ảnh: lấy theo đường dẫn trong ![chú thích](đường/dẫn) tính từ thư mục chứa file .md; thiếu file thì ghi dòng cảnh báo, không dừng.
"""
import re
import struct
import sys
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

FONT = "Times New Roman"
CO_CHU = 13
CO_BANG = 12
GIAN_DONG = 1.35
RONG_ANH_TOI_DA = Cm(16)  # A4 21 cm trừ lề 3 + 2
CAO_ANH_TOI_DA = Cm(12)

goc = Path(__file__).resolve().parent.parent
vao = Path(sys.argv[1]) if len(sys.argv) > 1 else goc / "docs" / "BAO_CAO_DO_AN_2.md"
ra = Path(sys.argv[2]) if len(sys.argv) > 2 else goc / "docs" / "BAO_CAO_DO_AN_2.docx"


def dat_font(run, size=None, bold=None, italic=None, mau=None, font=FONT):
    run.font.name = font
    rpr = run._element.get_or_add_rPr()
    fonts = rpr.find(qn("w:rFonts"))
    if fonts is None:
        fonts = OxmlElement("w:rFonts")
        rpr.insert(0, fonts)
    for k in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
        fonts.set(qn(k), font)
    if size:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    if mau is not None:
        run.font.color.rgb = mau


def dinh_dang_style(style, size, bold=False, giua=False):
    dat_font_style = style.font
    dat_font_style.name = FONT
    dat_font_style.size = Pt(size)
    dat_font_style.bold = bold
    dat_font_style.italic = False
    dat_font_style.color.rgb = RGBColor(0, 0, 0)
    rpr = style.element.get_or_add_rPr()
    fonts = rpr.find(qn("w:rFonts"))
    if fonts is None:
        fonts = OxmlElement("w:rFonts")
        rpr.insert(0, fonts)
    for k in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
        fonts.set(qn(k), FONT)
    for k in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
        if fonts.get(qn(k)) is not None:
            del fonts.attrib[qn(k)]
    pf = style.paragraph_format
    pf.line_spacing = GIAN_DONG
    if giua:
        pf.alignment = WD_ALIGN_PARAGRAPH.CENTER


doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21), Cm(29.7)
sec.left_margin, sec.right_margin = Cm(3), Cm(2)
sec.top_margin, sec.bottom_margin = Cm(2), Cm(2)

dinh_dang_style(doc.styles["Normal"], CO_CHU)
doc.styles["Normal"].paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
doc.styles["Normal"].paragraph_format.space_after = Pt(6)
for ten, size in (("Heading 1", 16), ("Heading 2", 14), ("Heading 3", 13)):
    st = doc.styles[ten]
    dinh_dang_style(st, size, bold=True)
    st.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    st.paragraph_format.space_before = Pt(12)
    st.paragraph_format.space_after = Pt(6)
    st.paragraph_format.keep_with_next = True
for ten in ("List Bullet", "List Number"):
    dinh_dang_style(doc.styles[ten], CO_CHU)
    doc.styles[ten].paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY


def them_truong(par, lenh):
    """Chèn trường Word (PAGE, TOC...) vào đoạn."""
    run = par.add_run()
    for loai, text in (("begin", None), (None, lenh), ("separate", None), (None, "Bấm phải, chọn Update Field để cập nhật"), ("end", None)):
        if loai:
            el = OxmlElement("w:fldChar")
            el.set(qn("w:fldCharType"), loai)
            run._element.append(el)
        elif text == lenh:
            el = OxmlElement("w:instrText")
            el.set(qn("xml:space"), "preserve")
            el.text = lenh
            run._element.append(el)
        else:
            t = OxmlElement("w:t")
            t.text = text
            run._element.append(t)
    dat_font(run, CO_CHU)


# Số trang giữa chân trang
chan = sec.footer.paragraphs[0]
chan.alignment = WD_ALIGN_PARAGRAPH.CENTER
them_truong(chan, "PAGE")

TOKEN = re.compile(r"(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))")


def them_inline(par, text, size=CO_CHU, bold=False, italic=False):
    for phan in TOKEN.split(text):
        if not phan:
            continue
        if phan.startswith("**") and phan.endswith("**"):
            dat_font(par.add_run(phan[2:-2]), size, True, italic)
        elif phan.startswith("`") and phan.endswith("`"):
            dat_font(par.add_run(phan[1:-1]), size - 1, bold, italic, font="Courier New")
        elif (m := re.fullmatch(r"\[([^\]]+)\]\(([^)]+)\)", phan)):
            dat_font(par.add_run(m.group(1)), size, bold, italic)  # liên kết giữ chữ, bỏ đường dẫn
        else:
            dat_font(par.add_run(phan), size, bold, italic)


def to_nen(cell, mau_hex):
    tcpr = cell._element.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), mau_hex)
    tcpr.append(shd)


def them_bang(dong):
    hang = [[c.strip() for c in d.strip().strip("|").split("|")] for d in dong if not re.match(r"^\s*\|?\s*:?-{3,}", d)]
    so_cot = max(len(h) for h in hang)
    bang = doc.add_table(rows=len(hang), cols=so_cot)
    bang.style = "Table Grid"  # có viền
    bang.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(hang):
        for j in range(so_cot):
            cell = bang.cell(i, j)
            par = cell.paragraphs[0]
            par.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
            par.paragraph_format.line_spacing = 1.15
            par.paragraph_format.space_after = Pt(2)
            them_inline(par, h[j] if j < len(h) else "", CO_BANG, bold=(i == 0))
            if i == 0:
                to_nen(cell, "D9E2F3")
        if i == 0:  # lặp dòng tiêu đề khi bảng sang trang
            trpr = bang.rows[0]._tr.get_or_add_trPr()
            el = OxmlElement("w:tblHeader")
            el.set(qn("w:val"), "true")
            trpr.append(el)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def kich_thuoc_png(path):
    with open(path, "rb") as f:
        dau = f.read(24)
    if dau[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return struct.unpack(">II", dau[16:24])


dem_anh = 0


def them_anh(chu_thich, duong_dan):
    global dem_anh
    file = (vao.parent / duong_dan).resolve()
    if not file.is_file():
        par = doc.add_paragraph()
        par.alignment = WD_ALIGN_PARAGRAPH.CENTER
        dat_font(par.add_run(f"[Thiếu ảnh: {duong_dan}]"), CO_CHU, italic=True, mau=RGBColor(0xC0, 0, 0))
        print(f"CẢNH BÁO: thiếu ảnh {file}", file=sys.stderr)
        return
    par = doc.add_paragraph()
    par.alignment = WD_ALIGN_PARAGRAPH.CENTER
    par.paragraph_format.keep_with_next = True  # ảnh đi cùng chú thích
    run = par.add_run()
    kt = kich_thuoc_png(file)
    if kt:  # vừa khổ giấy: ưu tiên rộng tối đa, giảm nếu quá cao
        rong = RONG_ANH_TOI_DA
        if kt[1] * rong / kt[0] > CAO_ANH_TOI_DA:
            rong = int(CAO_ANH_TOI_DA * kt[0] / kt[1])
        run.add_picture(str(file), width=rong)
    else:
        run.add_picture(str(file), width=RONG_ANH_TOI_DA)
    dem_anh += 1
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    them_inline(cap, chu_thich, CO_CHU - 1, italic=True)


def ngat_trang():
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)


dong = vao.read_text(encoding="utf-8").split("\n")
i = 0
bo_muc_luc_tay = False
da_chen_toc = False
trang_bia = True  # đến "## Mục lục" thì kết thúc trang bìa
while i < len(dong):
    d = dong[i]
    s = d.strip()
    if not s:
        i += 1
        continue
    # Mục lục viết tay trong .md được thay bằng trường TOC của Word
    if re.match(r"^##\s+Mục lục\s*$", s):
        ngat_trang()
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        dat_font(p.add_run("MỤC LỤC"), 14, True)
        them_truong(doc.add_paragraph(), 'TOC \\o "1-3" \\h \\z \\u')
        da_chen_toc = True
        i += 1
        while i < len(dong) and dong[i].strip() != "---":
            i += 1
        ngat_trang()
        i += 1
        trang_bia = False
        continue
    if s.startswith("```"):
        i += 1
        while i < len(dong) and not dong[i].strip().startswith("```"):
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.line_spacing = 1.0
            p.paragraph_format.space_after = Pt(0)
            dat_font(p.add_run(dong[i]), CO_BANG - 1, font="Courier New")
            i += 1
        i += 1
        continue
    if s.startswith("|"):
        khoi = []
        while i < len(dong) and dong[i].strip().startswith("|"):
            khoi.append(dong[i])
            i += 1
        them_bang(khoi)
        continue
    if s == "---":
        i += 1
        continue
    m = re.match(r"^(#{1,3})\s+(.*)$", s)
    if m:
        cap_do = len(m.group(1))
        if cap_do == 1:  # tiêu đề báo cáo: trang bìa, không đưa vào Mục lục
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(120)
            dat_font(p.add_run(m.group(2)), 20, True)
        else:
            if cap_do == 2 and da_chen_toc and m.group(2).startswith("Chương"):
                ngat_trang()  # mỗi chương một trang mới
            doc.add_heading(m.group(2), level=cap_do - 1)
            for r in doc.paragraphs[-1].runs:
                dat_font(r, {1: 16, 2: 14}.get(cap_do - 1, 13), True, mau=RGBColor(0, 0, 0))
        i += 1
        continue
    m = re.match(r"^!\[([^\]]*)\]\(([^)]+)\)$", s)
    if m:
        them_anh(m.group(1), m.group(2))
        i += 1
        continue
    if s.startswith(">"):
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Cm(1)
        them_inline(p, s.lstrip("> ").strip(), CO_CHU - 1, italic=True)
        i += 1
        continue
    m = re.match(r"^[-*]\s+(.*)$", s)
    if m:
        p = doc.add_paragraph(style="List Bullet")
        them_inline(p, m.group(1))
        i += 1
        continue
    m = re.match(r"^\d+[.)]\s+(.*)$", s)
    if m:
        p = doc.add_paragraph(style="List Number")
        them_inline(p, m.group(1))
        i += 1
        continue
    p = doc.add_paragraph()
    if trang_bia:  # phần dưới tiêu đề trước Mục lục: thông tin sinh viên, căn giữa
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = None if trang_bia else Cm(0)
    them_inline(p, s)
    i += 1

ra.parent.mkdir(parents=True, exist_ok=True)
doc.save(ra)
print(f"Đã xuất {ra} ({dem_anh} ảnh)")

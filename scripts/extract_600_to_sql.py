import json
import re
from pathlib import Path
import fitz  # PyMuPDF
from PIL import Image, ImageChops, ImageOps

# ===== CẤU HÌNH ĐƯỜNG DẪN =====
PDF_PATH = Path("scripts/data/600-cau-hoi-2025.pdf")
JSON_OUT = Path("scripts/data/questions-600.json")
SQL_OUT = Path("scripts/data/import_600_questions.sql")
IMG_DIR = Path("apps/web/public/images/questions")

# 6 chương theo Bộ 600 câu hỏi Cục CSGT - Bộ Công an (2025)
CHAPTERS = [
    (1, 1, 180, "Chương I. Quy định chung và quy tắc giao thông đường bộ"),
    (2, 181, 205, "Chương II. Văn hóa giao thông, đạo đức người lái xe, PCCC và cứu hộ, cứu nạn"),
    (3, 206, 263, "Chương III. Kỹ thuật lái xe"),
    (4, 264, 300, "Chương IV. Cấu tạo và sửa chữa"),
    (5, 301, 485, "Chương V. Báo hiệu đường bộ"),
    (6, 486, 600, "Chương VI. Giải thế sa hình và kỹ năng xử lý tình huống giao thông"),
]

# Danh sách đủ 60 câu điểm liệt theo Công văn 2262/CSGT-P5 (2025)
CRITICAL_QUESTIONS = {
    # Chương I (47 câu)
    19, 20, 21, 22, 23, 24, 25, 26, 27, 28,
    30, 32, 34, 35, 47, 48, 52, 53, 55, 58,
    63, 64, 65, 66, 67, 68, 70, 71, 72, 73,
    74, 85, 86, 87, 88, 89, 90, 91, 92, 93,
    97, 98, 102, 117, 163, 165, 167,
    # Chương II (2 câu)
    197, 198,
    # Chương III (11 câu)
    206, 215, 226, 234, 245, 246, 252, 253, 254, 255, 260,
}

DEFAULT_EXPLANATION = (
    "Đáp án đúng theo Bộ 600 câu hỏi dùng cho sát hạch lái xe cơ giới đường bộ "
    "(Cục CSGT - Bộ Công an, 2025)."
)

# Regex bắt tiêu đề câu hỏi (xử lý cả "Câu 507:" và "Câu 512.Theo...")
Q_HEADER_RE = re.compile(r"^Câu\s+(\d+)\s*[\.:]\s*(.*)$")
OPT_START_RE = re.compile(r"^([1-4])\.\s*(.*)$")
CHAPTER_HEADER_RE = re.compile(r"^CHƯƠNG\s+[IVX]+\b", re.IGNORECASE)
SIGN_CAPTION_RE = re.compile(r"^(Biển|Vạch)\s*\d+(\s+(Biển|Vạch)\s*\d+)*$", re.IGNORECASE)
PAGE_NUM_RE = re.compile(r"^\d{1,3}$")


def get_chapter(q_num: int) -> int:
    for chap, start, end, _ in CHAPTERS:
        if start <= q_num <= end:
            return chap
    return 1


def clean_text(text: str) -> str:
    text = text.replace("\x00", "").replace("\u00a0", " ")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def sql_str(value: str | None) -> str:
    if value is None:
        return "NULL"
    escaped = value.replace("\x00", "").replace("'", "''")
    return f"'{escaped}'"


def extract_page_underlines(page: fitz.Page) -> list[tuple[float, float, float]]:
    """Lấy danh sách các đoạn gạch ngang (x0, x1, y_mid) từ vector drawings."""
    lines: list[tuple[float, float, float]] = []
    for d in page.get_drawings():
        rect = d.get("rect")
        if rect and (rect.height <= 3.5) and (rect.width >= 6.0):
            lines.append((rect.x0, rect.x1, (rect.y0 + rect.y1) / 2.0))
        for item in d.get("items", []):
            if item[0] == "l":
                p1, p2 = item[1], item[2]
                if abs(p1.y - p2.y) <= 2.0 and abs(p2.x - p1.x) >= 6.0:
                    lines.append((min(p1.x, p2.x), max(p1.x, p2.x), (p1.y + p2.y) / 2.0))
            elif item[0] == "re":
                r = item[1]
                if r.height <= 3.5 and r.width >= 6.0:
                    lines.append((r.x0, r.x1, (r.y0 + r.y1) / 2.0))
    return lines


def line_underline_score(bbox: tuple[float, float, float, float], underlines: list[tuple[float, float, float]]) -> float:
    x0, y0, x1, y1 = bbox
    h = max(y1 - y0, 1.0)
    score = 0.0
    for ux0, ux1, uy in underlines:
        # Gạch chân nằm gần cạnh dưới của dòng chữ
        if (y0 + h * 0.45) <= uy <= (y1 + 5.5):
            overlap = min(x1 + 3.0, ux1) - max(x0 - 3.0, ux0)
            if overlap > 4.0:
                score += overlap
    return score


def pixel_underline_score(page: fitz.Page, bbox: tuple[float, float, float, float]) -> float:
    """Dự phòng quét pixel ngay dưới dòng đáp án nếu trang không có vector drawing."""
    x0, y0, x1, y1 = bbox
    clip = fitz.Rect(max(0, x0 - 2), max(0, y1 - 2.0), min(page.rect.width, x1 + 2), min(page.rect.height, y1 + 4.5))
    if clip.width < 8 or clip.height < 2:
        return 0.0
    pix = page.get_pixmap(clip=clip, dpi=150, colorspace=fitz.csGRAY)
    img = Image.frombytes("L", [pix.width, pix.height], pix.samples)
    best_run = 0
    for row in range(img.height):
        run = 0
        for col in range(img.width):
            if img.getpixel((col, row)) < 140:
                run += 1
                if run > best_run:
                    best_run = run
            else:
                run = 0
    return float(best_run)


def trim_whitespace(img: Image.Image, pad: int = 8) -> Image.Image:
    rgb = img.convert("RGB")
    bg = Image.new("RGB", rgb.size, (255, 255, 255))
    diff = ImageChops.difference(rgb, bg)
    diff = ImageChops.add(diff, diff, 2.0, -20)
    bbox = diff.getbbox()
    if not bbox:
        return rgb
    cropped = rgb.crop(bbox)
    return ImageOps.expand(cropped, border=pad, fill=(255, 255, 255))


def extract_lines_from_pdf(doc: fitz.Document):
    """Đọc toàn bộ dòng văn bản kèm tọa độ (page_idx, bbox, text, underline_score)."""
    all_lines = []
    page_underlines = {}
    for p_idx in range(3, len(doc)):  # Bỏ 3 trang bìa/lời nói đầu (0, 1, 2)
        page = doc[p_idx]
        underlines = extract_page_underlines(page)
        page_underlines[p_idx] = underlines
        page_h = page.rect.height
        raw = page.get_text("dict")
        lines_on_page = []
        for block in raw.get("blocks", []):
            if block.get("type") != 0:
                continue
            for line in block.get("lines", []):
                text = "".join(span.get("text", "") for span in line.get("spans", [])).strip()
                if not text:
                    continue
                bbox = tuple(line["bbox"])
                # Bỏ số trang ở mép trên/dưới
                if PAGE_NUM_RE.match(text) and (bbox[1] < 65 or bbox[3] > page_h - 65):
                    continue
                u_score = line_underline_score(bbox, underlines)
                lines_on_page.append({
                    "page": p_idx,
                    "bbox": bbox,
                    "text": text,
                    "u_score": u_score,
                })
        # Sắp xếp từ trên xuống dưới, trái sang phải
        lines_on_page.sort(key=lambda item: (round(item["bbox"][1], 1), item["bbox"][0]))
        all_lines.extend(lines_on_page)
    return all_lines


def parse_questions(doc: fitz.Document):
    lines = extract_lines_from_pdf(doc)
    questions = []
    current_q = None
    current_opt = None
    skip_chapter_continuation = False

    for ln in lines:
        text = ln["text"]

        # Bỏ tiêu đề chương (đôi khi xuống 2 dòng viết hoa)
        if CHAPTER_HEADER_RE.match(text):
            skip_chapter_continuation = True
            continue
        if skip_chapter_continuation:
            if not Q_HEADER_RE.match(text) and text.isupper() and len(text) > 5:
                continue
            skip_chapter_continuation = False

        # Bỏ chú thích ảnh đơn lẻ như "Biển 1", "Biển 2", "Biển 3"
        if SIGN_CAPTION_RE.match(text):
            continue

        # Bắt đầu câu hỏi mới
        m_q = Q_HEADER_RE.match(text)
        if m_q:
            q_num = int(m_q.group(1))
            if 1 <= q_num <= 600:
                if current_q:
                    questions.append(current_q)
                current_q = {
                    "number": q_num,
                    "chapter": get_chapter(q_num),
                    "title_parts": [m_q.group(2).strip()] if m_q.group(2).strip() else [],
                    "options": [],
                    "start_page": ln["page"],
                    "start_y": ln["bbox"][1],
                    "end_page": ln["page"],
                    "end_y": ln["bbox"][3],
                    "opt_lines": [],  # lưu bbox các dòng phương án để không cắt lẹm chữ
                }
                current_opt = None
                continue

        if not current_q:
            continue

        # Cập nhật vị trí kết thúc câu hỏi
        current_q["end_page"] = ln["page"]
        current_q["end_y"] = ln["bbox"][3]

        # Kiểm tra bắt đầu phương án trả lời (tuần tự 1 -> 2 -> 3 -> 4)
        expected_opt_num = len(current_q["options"]) + 1
        m_opt = OPT_START_RE.match(text)
        if m_opt and int(m_opt.group(1)) == expected_opt_num:
            current_opt = {
                "order": expected_opt_num,
                "parts": [m_opt.group(2).strip()] if m_opt.group(2).strip() else [],
                "u_score": ln["u_score"],
                "lines": [(ln["page"], ln["bbox"])],
            }
            current_q["options"].append(current_opt)
            current_q["opt_lines"].append((ln["page"], ln["bbox"]))
            continue

        # Dòng tiếp nối của phương án hiện tại hoặc tiêu đề câu hỏi
        if current_opt is not None:
            current_opt["parts"].append(text)
            current_opt["u_score"] += ln["u_score"]
            current_opt["lines"].append((ln["page"], ln["bbox"]))
            current_q["opt_lines"].append((ln["page"], ln["bbox"]))
        else:
            # Bỏ các ký tự rác ngắn in trong hình biển báo (ví dụ "70", "STOP", "ECO", "ABS")
            if len(text) <= 10 and (text.isupper() or re.match(r"^[\d,\.\-\+\s/mthk:]+$", text)):
                continue
            current_q["title_parts"].append(text)

    if current_q:
        questions.append(current_q)

    # Xác định đáp án đúng (vector trước, nếu không có thì fallback quét pixel)
    for q in questions:
        scores = [opt["u_score"] for opt in q["options"]]
        max_score = max(scores) if scores else 0.0
        if max_score < 6.0 and q["options"]:
            # Fallback quét pixel trên dòng đầu tiên của từng phương án
            px_scores = []
            for opt in q["options"]:
                p_idx, bbox = opt["lines"][0]
                px_scores.append(pixel_underline_score(doc[p_idx], bbox))
            if max(px_scores) >= 12.0:
                scores = px_scores
                max_score = max(px_scores)

        # Kiểm tra xem có đáp án nổi trội rõ ràng không
        correct_indices = [i for i, s in enumerate(scores) if s >= max(6.0, max_score * 0.6)]
        if len(correct_indices) == 1:
            q["correctOptionIndex"] = correct_indices[0]
        elif len(correct_indices) > 1:
            # Lấy phương án có tổng chiều dài gạch chân lớn nhất nhưng đánh dấu cần rà
            q["correctOptionIndex"] = scores.index(max_score)
            q["underline_warning"] = "MULTIPLE_UNDERLINES"
        else:
            q["correctOptionIndex"] = None
            q["underline_warning"] = "NO_UNDERLINE"

    return questions


def crop_question_images(doc: fitz.Document, questions: list[dict]):
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    # Gom thông tin ảnh embedded trên từng trang (bỏ ảnh nền full trang và icon rác)
    page_images: dict[int, list[fitz.Rect]] = {}
    for p_idx in range(3, len(doc)):
        page = doc[p_idx]
        pw, ph = page.rect.width, page.rect.height
        rects = []
        for info in page.get_image_info(xrefs=False):
            r = fitz.Rect(info["bbox"])
            if r.width < 20 or r.height < 20:
                continue
            if r.width > pw * 0.92 and r.height > ph * 0.92:
                continue
            rects.append(r)
        page_images[p_idx] = rects

    cropped_count = 0
    for idx, q in enumerate(questions):
        next_q = questions[idx + 1] if idx + 1 < len(questions) else None
        q_start_p, q_start_y = q["start_page"], q["start_y"]
        if next_q:
            q_end_p, q_end_y = next_q["start_page"], next_q["start_y"]
        else:
            q_end_p, q_end_y = len(doc) - 1, doc[-1].rect.height

        matched_by_page: dict[int, list[fitz.Rect]] = {}
        for p_idx in range(q_start_p, q_end_p + 1):
            y_min = q_start_y - 2 if p_idx == q_start_p else 0
            y_max = q_end_y - 2 if p_idx == q_end_p else doc[p_idx].rect.height
            for r in page_images.get(p_idx, []):
                y_mid = (r.y0 + r.y1) / 2.0
                if y_min <= y_mid <= y_max:
                    matched_by_page.setdefault(p_idx, []).append(r)

        if not matched_by_page:
            q["imageUrl"] = None
            continue

        # Chọn trang chứa ảnh chính của câu hỏi
        target_page_idx = max(matched_by_page.keys(), key=lambda p: len(matched_by_page[p]))
        rects = matched_by_page[target_page_idx]
        union = fitz.Rect(
            min(r.x0 for r in rects),
            min(r.y0 for r in rects),
            max(r.x1 for r in rects),
            max(r.y1 for r in rects),
        )

        # Nới nhẹ mép dưới 18pt để ôm trọn nhãn "Biển 1 / Biển 2 / Biển 3" (không đè vào phương án 1.)
        opt_ys_below = [
            bbox[1] for (op, bbox) in q["opt_lines"]
            if op == target_page_idx and bbox[1] >= union.y1 - 2
        ]
        max_bottom = min(opt_ys_below) - 2 if opt_ys_below else doc[target_page_idx].rect.height - 20
        clip = fitz.Rect(
            max(0, union.x0 - 8),
            max(0, union.y0 - 6),
            min(doc[target_page_idx].rect.width, union.x1 + 8),
            min(max_bottom, union.y1 + 18),
        )

        pix = doc[target_page_idx].get_pixmap(clip=clip, matrix=fitz.Matrix(2, 2))
        img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
        img = trim_whitespace(img, pad=8)

        filename = f"cau-{q['number']:03d}.webp"
        img.save(IMG_DIR / filename, "WEBP", quality=85, method=6)
        q["imageUrl"] = f"/images/questions/{filename}"
        cropped_count += 1

    return cropped_count


def generate_sql(records: list[dict]):
    lines = [
        "-- Tự động sinh từ Bộ 600 câu hỏi Cục CSGT - Bộ Công an (2025)",
        "-- Khớp 100% schema.prisma (Neon PostgreSQL, Prisma 6)",
        "-- Chạy lại nhiều lần an toàn (idempotent), KHÔNG xóa dữ liệu cũ",
        "BEGIN;",
        "",
        "-- 1. Tắt các câu hỏi mẫu TEST cũ (giữ bản ghi để không vỡ khóa ngoại exam_attempts)",
        'UPDATE "questions" SET "isActive" = false, "updatedAt" = NOW() WHERE "id" < 1001;',
        "",
        "-- 2. Nạp 6 chương học liệu dùng chung hạng B và C1 (id 101..106)",
    ]

    for chap, _, _, title in CHAPTERS:
        mod_id = 100 + chap
        lines.append(
            f'INSERT INTO "learning_modules" ("id", "licenseClassCode", "title", "order", "isPublished", "createdAt", "updatedAt") '
            f'VALUES ({mod_id}, NULL, {sql_str(title)}, {chap}, true, NOW(), NOW()) '
            f'ON CONFLICT ("id") DO UPDATE SET "title" = EXCLUDED."title", "order" = EXCLUDED."order", '
            f'"isPublished" = true, "updatedAt" = NOW();'
        )

    lines.append("")
    lines.append("-- 3. Nạp 600 câu hỏi (id 1001..1600), phương án trả lời và liên kết hạng B/C1")

    for rec in records:
        q_id = 1000 + rec["number"]
        mod_id = 100 + rec["chapter"]
        is_crit = "true" if rec["isCritical"] else "false"
        lines.append(
            f'INSERT INTO "questions" ("id", "content", "imageUrl", "isCritical", "explanation", "moduleId", "isActive", "createdAt", "updatedAt") '
            f'VALUES ({q_id}, {sql_str(rec["content"])}, {sql_str(rec["imageUrl"])}, {is_crit}, '
            f'{sql_str(rec["explanation"])}, {mod_id}, true, NOW(), NOW()) '
            f'ON CONFLICT ("id") DO UPDATE SET '
            f'"content" = EXCLUDED."content", "imageUrl" = EXCLUDED."imageUrl", '
            f'"isCritical" = EXCLUDED."isCritical", "moduleId" = EXCLUDED."moduleId", '
            f'"isActive" = true, "updatedAt" = NOW();'
        )

        for idx, opt_text in enumerate(rec["options"]):
            ans_id = q_id * 10 + (idx + 1)
            is_correct = "true" if idx == rec["correctOptionIndex"] else "false"
            lines.append(
                f'INSERT INTO "answers" ("id", "questionId", "content", "isCorrect", "order", "createdAt", "updatedAt") '
                f'VALUES ({ans_id}, {q_id}, {sql_str(opt_text)}, {is_correct}, {idx + 1}, NOW(), NOW()) '
                f'ON CONFLICT ("id") DO UPDATE SET '
                f'"content" = EXCLUDED."content", "isCorrect" = EXCLUDED."isCorrect", '
                f'"order" = EXCLUDED."order", "updatedAt" = NOW();'
            )

        lines.append(
            f'INSERT INTO "question_license_classes" ("questionId", "licenseClassCode") '
            f'VALUES ({q_id}, \'B\'), ({q_id}, \'C1\') '
            f'ON CONFLICT ("questionId", "licenseClassCode") DO NOTHING;'
        )

    lines.extend([
        "",
        "-- 4. Đồng bộ lại sequence để Admin tạo câu hỏi mới không bị trùng ID",
        'SELECT setval(pg_get_serial_sequence(\'"learning_modules"\', \'id\'), COALESCE((SELECT MAX("id") FROM "learning_modules"), 1), true);',
        'SELECT setval(pg_get_serial_sequence(\'"questions"\', \'id\'), COALESCE((SELECT MAX("id") FROM "questions"), 1), true);',
        'SELECT setval(pg_get_serial_sequence(\'"answers"\', \'id\'), COALESCE((SELECT MAX("id") FROM "answers"), 1), true);',
        "",
        "COMMIT;",
    ])

    SQL_OUT.parent.mkdir(parents=True, exist_ok=True)
    SQL_OUT.write_text("\n".join(lines), encoding="utf-8")


def main():
    if not PDF_PATH.exists():
        raise FileNotFoundError(f"Không tìm thấy file PDF tại: {PDF_PATH}")

    doc = fitz.open(PDF_PATH)
    raw_questions = parse_questions(doc)
    cropped_count = crop_question_images(doc, raw_questions)

    records = []
    missing_answers = []
    multi_underlines = []
    few_options = []

    for q in raw_questions:
        num = q["number"]
        content = clean_text(f"Câu {num}. " + " ".join(q["title_parts"]))
        options = [clean_text(" ".join(o["parts"])) for o in q["options"]]
        corr = q["correctOptionIndex"]

        if q.get("underline_warning") == "NO_UNDERLINE":
            missing_answers.append(num)
        elif q.get("underline_warning") == "MULTIPLE_UNDERLINES":
            multi_underlines.append(num)
        if len(options) < 2:
            few_options.append(num)

        records.append({
            "number": num,
            "chapter": q["chapter"],
            "content": content,
            "options": options,
            "correctOptionIndex": corr if corr is not None else 0,
            "isCritical": num in CRITICAL_QUESTIONS,
            "imageUrl": q["imageUrl"],
            "explanation": DEFAULT_EXPLANATION,
        })

    # Sắp xếp và kiểm tra đủ 1..600
    records.sort(key=lambda r: r["number"])
    found_nums = {r["number"] for r in records}
    missing_nums = sorted(set(range(1, 601)) - found_nums)

    JSON_OUT.parent.mkdir(parents=True, exist_ok=True)
    JSON_OUT.write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
    generate_sql(records)

    print("========== BÁO CÁO TRÍCH XUẤT 600 CÂU HỎI ==========")
    print(f"- Tổng số câu tách được : {len(records)} / 600")
    print(f"- Số câu điểm liệt      : {sum(1 for r in records if r['isCritical'])} / 60")
    print(f"- Tổng ảnh đã cắt (.webp): {cropped_count}")
    print(f"- Câu bị thiếu số       : {missing_nums or 'Không có'}")
    print(f"- Câu thiếu gạch chân   : {missing_answers or 'Không có'}")
    print(f"- Câu >1 gạch chân      : {multi_underlines or 'Không có'}")
    print(f"- Câu <2 phương án      : {few_options or 'Không có'}")
    print(f"- File JSON             : {JSON_OUT}")
    print(f"- File SQL sẵn nạp Neon : {SQL_OUT}")


if __name__ == "__main__":
    main()
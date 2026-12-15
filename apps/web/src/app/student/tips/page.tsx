// Mẹo ghi nhớ: nội dung tham khảo từ thi.laixeanninh.vn theo yêu cầu của người dùng. Người dùng đã xác nhận nội dung ngày 16/12/2026.
const MEO: { title: string; items: string[] }[] = [
  { title: "Cấp phép và quy định", items: ["Cấp phép đường cấm dừng, cấm đỗ, cấm đi: do UBND cấp tỉnh cấp.", "Xe quá khổ, quá tải: do cơ quan quản lý đường bộ có thẩm quyền cấp phép."] },
  { title: "Nồng độ cồn", items: ["Người điều khiển xe mô tô, ô tô, máy kéo trên đường mà trong máu hoặc hơi thở có nồng độ cồn: bị nghiêm cấm."] },
  { title: "Khoảng cách an toàn", items: ["35 m nếu tốc độ V = 60 km/h.", "55 m nếu 60 < V ≤ 80 km/h.", "70 m nếu 80 < V ≤ 100 km/h.", "100 m nếu 100 < V ≤ 120 km/h.", "Dưới 60 km/h: chủ động và bảo đảm khoảng cách."] },
  { title: "Tuổi và giấy phép lái xe", items: ["Tuổi tối đa lái xe: nam 55, nữ 50.", "Gắn máy dưới 50 cm³: 16 tuổi.", "Mô tô, B1, B2: 18 tuổi.", "C, FB: 21 tuổi.", "D, FC: 24 tuổi.", "E, FD: 27 tuổi."] },
  { title: "Quy tắc đường bộ", items: ["Đường cao tốc, đường hầm, đường vòng, đầu dốc, nơi tầm nhìn hạn chế: không quay đầu, không lùi, không vượt.", "Không vượt trên cầu hẹp có một làn xe.", "Không quay đầu xe ở phần đường dành cho người đi bộ qua đường.", "Cấm lùi xe ở khu vực cấm dừng và nơi đường bộ giao nhau.", "Có vòng xuyến: nhường đường bên trái. Không có vòng xuyến: nhường bên phải."] },
  { title: "Niên hạn sử dụng xe (tính từ năm sản xuất)", items: ["25 năm: ô tô tải.", "20 năm: ô tô chở người trên 9 chỗ."] },
  { title: "Thứ tự ưu tiên", items: ["Nhất chớm: xe nào chớm tới vạch trước thì đi trước.", "Nhì ưu: xe ưu tiên đi trước, theo thứ tự Hỏa (cứu hỏa) – Sự (quân sự) – An (công an) – Thương (cứu thương); sau đó xe hộ đê, xe làm nhiệm vụ khẩn cấp, đoàn xe tang.", "Tam đường: xe ở đường chính, đường ưu tiên.", "Tứ hướng: bên phải trống, rẽ phải, đi thẳng, rẽ trái."] },
];

export default function MeoGhiNho() {
  return (
    <>
      <h1 className="text-2xl font-extrabold">Mẹo ghi nhớ</h1>
      <p className="mt-3 max-w-2xl rounded-md bg-mist p-3">Các mẹo giúp nhớ nhanh. Khi làm bài, số liệu trong đề thi lấy theo ngân hàng câu hỏi.</p>
      {MEO.map((g) => (
        <section key={g.title} className="mt-4 max-w-2xl rounded-md border border-asphalt/20 bg-white p-4">
          <h2 className="font-bold">{g.title}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">{g.items.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      ))}
    </>
  );
}

// Dùng chung cho ôn tập, phòng thi và xem lại: hiển thị câu hỏi và các đáp án dễ chạm trên điện thoại
export function NoiDungCauHoi({ content, imageUrl }: { content: string; imageUrl: string | null }) {
  // Chỉ nhận ảnh cùng domain hoặc https
  const ok = imageUrl && (imageUrl.startsWith("/") || /^https:\/\//i.test(imageUrl));
  return (
    <>
      <p className="text-lg font-semibold leading-snug">{content}</p>
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="Hình minh họa của câu hỏi" width={640} height={360} decoding="async" loading="lazy" className="mt-3 max-h-64 w-full rounded-md object-contain" />
      ) : null}
    </>
  );
}

export function LuaChon({
  name,
  answers,
  selectedId,
  correctId,
  onPick,
  disabled,
}: {
  name: string;
  answers: { id: number; content: string }[];
  selectedId: number | null;
  correctId?: number | null; // có giá trị = đã chấm: tô đúng/sai
  onPick?: (id: number) => void;
  disabled?: boolean;
}) {
  const graded = correctId !== undefined;
  return (
    <ul className="mt-4 space-y-2">
      {answers.map((a, i) => {
        const right = graded && a.id === correctId;
        const wrong = graded && a.id === selectedId && a.id !== correctId;
        const cls = right
          ? "border-go bg-go/10"
          : wrong
            ? "border-stop bg-stop/10"
            : a.id === selectedId
              ? "border-sign bg-sign/10"
              : "border-asphalt/25 bg-white";
        return (
          <li key={a.id}>
            <label className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-md border-2 px-3 py-3 ${cls}`}>
              <input
                type="radio"
                name={name}
                className="mt-1 size-5 shrink-0"
                checked={a.id === selectedId}
                disabled={disabled}
                readOnly={!onPick}
                onChange={onPick ? () => onPick(a.id) : undefined}
              />
              <span>
                <span className="font-semibold">{i + 1}. </span>
                {a.content}
                {right ? <span className="ml-2 font-semibold text-go">(Đáp án đúng)</span> : null}
                {wrong ? <span className="ml-2 font-semibold text-stop">(Bạn chọn)</span> : null}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

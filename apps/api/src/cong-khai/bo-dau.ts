// Bỏ dấu tiếng Việt và hạ chữ thường để so khớp "luat" với "Luật"
export function boDau(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

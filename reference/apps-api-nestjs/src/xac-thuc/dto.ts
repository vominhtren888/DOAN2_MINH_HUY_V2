import { Transform } from 'class-transformer';
import { IsByteLength, IsEmail, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const NormalizedEmail = () =>
  Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

// bcrypt chỉ đọc 72 byte đầu
export const Password = () =>
  IsByteLength(8, 72, { message: 'Mật khẩu phải dài từ 8 đến 72 ký tự' });

export class DangNhapDto {
  @NormalizedEmail()
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email!: string;

  @IsString()
  @MaxLength(200)
  password!: string;

  // Cổng người dùng chọn trên form; thiếu thì không kiểm tra (API cũ, test)
  @IsOptional()
  @IsIn(['STUDENT', 'TEACHER', 'STAFF'])
  portal?: 'STUDENT' | 'TEACHER' | 'STAFF';
}

export class DoiMatKhauDto {
  @IsString()
  @MaxLength(200)
  currentPassword!: string;

  @Password()
  newPassword!: string;
}

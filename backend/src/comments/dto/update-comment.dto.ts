import { IsString, Length } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateCommentDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Comment is required' })
  @Length(1, 500, { message: 'Comment must be 1-500 characters' })
  body: string;
}

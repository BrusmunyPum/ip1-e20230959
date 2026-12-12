import { IsOptional, IsString, Length, MaxLength, Matches } from 'class-validator';
import { Transform } from 'class-transformer';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateApplicationDto {
  @Transform(trim)
  @IsString({ message: 'Company is required' })
  @Length(2, 100, { message: 'Company must be 2-100 characters' })
  company: string;

  @Transform(trim)
  @IsString({ message: 'Position is required' })
  @Length(2, 100, { message: 'Position must be 2-100 characters' })
  position: string;

  // Only the shape is checked here; "not in the future" is a business rule (BR-5) in the service
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date applied must be a date like 2026-12-05' })
  appliedAt: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Notes must be 1000 characters or fewer' })
  notes?: string;
}

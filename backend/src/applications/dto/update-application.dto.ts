import { IsIn, IsOptional, IsString, Length, Matches, MaxLength, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { APPLICATION_STATUSES, type ApplicationStatus } from '../application.entity.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

// Every field is optional: send only what changes.
export class UpdateApplicationDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 100, { message: 'Company must be 2-100 characters' })
  company?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 100, { message: 'Position must be 2-100 characters' })
  position?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date applied must be a date like 2026-12-05' })
  appliedAt?: string;

  // null clears the notes
  @ValidateIf((_, v) => v !== null)
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Notes must be 1000 characters or fewer' })
  notes?: string | null;

  @IsOptional()
  @IsIn(APPLICATION_STATUSES, { message: `Status must be one of ${APPLICATION_STATUSES.join(', ')}` })
  status?: ApplicationStatus;
}

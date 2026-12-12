import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { APPLICATION_STATUSES, type ApplicationStatus } from '../application.entity.js';

// The Vue app sends empty strings / null for "no filter"; treat them as not sent
const blank = ({ value }: { value: unknown }) => (value === '' || value === 'null' ? undefined : value);

export class ListApplicationsQuery {
  @IsOptional()
  @Transform(blank)
  @IsString()
  search?: string;

  @IsOptional()
  @Transform(blank)
  @IsIn(APPLICATION_STATUSES, { message: `Status must be one of ${APPLICATION_STATUSES.join(', ')}` })
  status?: ApplicationStatus;

  // Advisor only: narrow to one assigned student
  @IsOptional()
  @Transform(blank)
  @Type(() => Number)
  @IsInt({ message: 'studentId must be a whole number' })
  studentId?: number;

  // Advisor only: offers that still wait for approval
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  pendingApproval?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page must be a whole number' })
  @Min(1, { message: 'page must be 1 or more' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'pageSize must be a whole number' })
  @Min(1, { message: 'pageSize must be 1 or more' })
  @Max(50, { message: 'pageSize must be 50 or less' })
  pageSize?: number;
}

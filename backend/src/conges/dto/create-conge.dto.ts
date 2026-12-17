
import { ApiProperty } from '@nestjs/swagger';
import { LeaveType, HalfDayPeriod } from '../../generated/prisma/client.js';
import {
  IsEnum,
  IsDateString,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateCongeDto {
  @ApiProperty({ enum: LeaveType, example: 'ANNUAL' })
  @IsEnum(LeaveType)
  type: LeaveType;

  @ApiProperty({ example: '2026-12-21' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ example: '2026-12-24' })
  @IsDateString()
  endDate: string;

  @ApiProperty({
    enum: HalfDayPeriod,
    example: 'MORNING',
  })
  @IsEnum(HalfDayPeriod)
  startPeriod: HalfDayPeriod;

  @ApiProperty({
    enum: HalfDayPeriod,
    example: 'AFTERNOON',
  })
  @IsEnum(HalfDayPeriod)
  endPeriod: HalfDayPeriod;

  @ApiProperty({
    example: 'Congé pour raisons personnelles',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

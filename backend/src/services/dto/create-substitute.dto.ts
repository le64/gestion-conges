import { ApiProperty } from '@nestjs/swagger';

export class CreateSubstituteDto {
  @ApiProperty({ example: 'cm123456789' })
  substituteId: string;

  @ApiProperty({ example: '2026-12-21' })
  startDate: string;

  @ApiProperty({ example: '2026-12-24' })
  endDate: string;
}
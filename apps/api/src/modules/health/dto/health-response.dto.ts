import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({ example: 'ok', enum: ['ok', 'error'] })
  status: 'ok' | 'error';

  @ApiProperty({ example: 'connected', enum: ['connected', 'disconnected'] })
  database: 'connected' | 'disconnected';

  @ApiProperty({ example: 'JobPilot AI' })
  app: string;

  @ApiProperty({ example: '2026-12-28T03:30:00.000Z' })
  timestamp: string;
}

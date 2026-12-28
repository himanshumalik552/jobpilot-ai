import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationType } from '../entities/notification.entity';

export class NotificationResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: NotificationType }) type: NotificationType;
  @ApiProperty() title: string;
  @ApiProperty() body: string;
  @ApiPropertyOptional({ nullable: true }) link: string | null;
  @ApiProperty() isRead: boolean;
  @ApiProperty() createdAt: string;
}

export class DigestResultDto {
  @ApiProperty() emailSent: boolean;
  @ApiProperty() matchedCount: number;
  @ApiProperty() message: string;
}

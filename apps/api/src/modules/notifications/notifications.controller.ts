import { Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { DigestResultDto, NotificationResponseDto } from './dto/notification.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List in-app notifications for the current user' })
  @ApiOkResponse({ type: [NotificationResponseDto] })
  list(@CurrentUser() user: AuthenticatedUser): Promise<NotificationResponseDto[]> {
    return this.service.listForUser(user.id);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  @ApiOkResponse({ type: NotificationResponseDto })
  markRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<NotificationResponseDto> {
    return this.service.markRead(user.id, id);
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAllRead(@CurrentUser() user: AuthenticatedUser) {
    return this.service.markAllRead(user.id);
  }

  @Post('digest/send')
  @ApiOperation({ summary: 'Generate an in-app digest and email it if an email provider is configured' })
  @ApiOkResponse({ type: DigestResultDto })
  sendDigest(@CurrentUser() user: AuthenticatedUser): Promise<DigestResultDto> {
    return this.service.sendDailyDigestForUser(user.id);
  }
}

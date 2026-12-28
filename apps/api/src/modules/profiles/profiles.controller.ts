import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { ProfileResponseDto, UpdateProfileDto } from './dto/profile.dto';
import { ProfilesService } from './profiles.service';

@ApiTags('profiles')
@ApiBearerAuth()
@Controller('profiles')
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get the authenticated user profile and job preferences' })
  @ApiOkResponse({ type: ProfileResponseDto })
  getMe(@CurrentUser() user: AuthenticatedUser): Promise<ProfileResponseDto> {
    return this.profilesService.getProfileDto(user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update profile details, tone, digest toggle, and job preferences' })
  @ApiOkResponse({ type: ProfileResponseDto })
  updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<ProfileResponseDto> {
    return this.profilesService.updateProfile(user.id, dto);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { CompaniesService } from './companies.service';
import {
  CompanyResponseDto,
  DiscoverCompanyDto,
  DiscoverCompanyResponseDto,
} from './dto/company.dto';

@ApiTags('companies')
@ApiBearerAuth()
@Controller('companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get()
  @ApiOperation({ summary: 'List discovered companies and their ATS metadata' })
  @ApiOkResponse({ type: [CompanyResponseDto] })
  list(@CurrentUser() user: AuthenticatedUser): Promise<CompanyResponseDto[]> {
    return this.companiesService.listCompanies(user.id);
  }

  @Get('followed')
  @ApiOperation({ summary: 'List companies followed by the current user' })
  @ApiOkResponse({ type: [CompanyResponseDto] })
  followed(@CurrentUser() user: AuthenticatedUser): Promise<CompanyResponseDto[]> {
    return this.companiesService.listFollowed(user.id);
  }

  @Post('discover')
  @ApiOperation({
    summary: 'Discover official careers page, detect ATS, and pull open roles for a company',
  })
  @ApiOkResponse({ type: DiscoverCompanyResponseDto })
  discover(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: DiscoverCompanyDto,
  ): Promise<DiscoverCompanyResponseDto> {
    return this.companiesService.discoverCompany(user.id, dto.companyName);
  }

  @Post(':id/sync')
  @ApiOperation({ summary: 'Re-pull open roles for a company and alert followers of new postings' })
  @ApiOkResponse({ type: DiscoverCompanyResponseDto })
  sync(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DiscoverCompanyResponseDto> {
    return this.companiesService.syncCompanyRoles(user.id, id);
  }

  @Post(':id/follow')
  @ApiOperation({ summary: 'Follow a company to receive alerts for new roles' })
  @ApiOkResponse({ type: CompanyResponseDto })
  follow(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CompanyResponseDto> {
    return this.companiesService.followCompany(user.id, id);
  }

  @Delete(':id/follow')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Unfollow a company' })
  @ApiNoContentResponse()
  unfollow(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.companiesService.unfollowCompany(user.id, id);
  }
}

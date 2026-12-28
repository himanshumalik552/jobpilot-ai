import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { AtsType } from '../entities/company.entity';

export class DiscoverCompanyDto {
  @ApiProperty({ example: 'Stripe' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  companyName: string;
}

export class CompanyResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiPropertyOptional({ nullable: true }) websiteUrl: string | null;
  @ApiPropertyOptional({ nullable: true }) careersUrl: string | null;
  @ApiProperty({ enum: AtsType }) atsType: AtsType;
  @ApiPropertyOptional({ nullable: true }) atsIdentifier: string | null;
  @ApiProperty() openRolesCount: number;
  @ApiProperty() isFollowed: boolean;
  @ApiPropertyOptional({ nullable: true }) lastCrawledAt: string | null;
}

export class DiscoverCompanyResponseDto {
  @ApiProperty({ type: CompanyResponseDto }) company: CompanyResponseDto;
  @ApiProperty() fetchedRoles: number;
  @ApiProperty() insertedRoles: number;
  @ApiProperty() discoveryMethod: string;
}

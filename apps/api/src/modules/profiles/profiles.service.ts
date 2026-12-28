import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { ProfileResponseDto, UpdateProfileDto } from './dto/profile.dto';
import { Profile } from './entities/profile.entity';

@Injectable()
export class ProfilesService {
  constructor(
    @InjectRepository(Profile)
    private readonly profilesRepository: Repository<Profile>,
  ) {}

  async ensureProfileForUser(userId: string): Promise<Profile> {
    const existing = await this.profilesRepository.findOne({ where: { userId } });
    if (existing) return existing;
    const profile = this.profilesRepository.create({
      userId,
      preferences: {},
      writingTone: 'professional',
      digestEnabled: true,
    });
    return this.profilesRepository.save(profile);
  }

  async getProfileDto(userId: string): Promise<ProfileResponseDto> {
    const profile = await this.ensureProfileForUser(userId);
    return this.toDto(profile);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<ProfileResponseDto> {
    const profile = await this.ensureProfileForUser(userId);
    if (dto.headline !== undefined) profile.headline = dto.headline;
    if (dto.phone !== undefined) profile.phone = dto.phone;
    if (dto.location !== undefined) profile.location = dto.location;
    if (dto.summary !== undefined) profile.summary = dto.summary;
    if (dto.writingTone !== undefined) profile.writingTone = dto.writingTone;
    if (dto.digestEnabled !== undefined) profile.digestEnabled = dto.digestEnabled;
    if (dto.preferences !== undefined) {
      profile.preferences = {
        ...profile.preferences,
        ...dto.preferences,
      };
    }
    const saved = await this.profilesRepository.save(profile);
    return this.toDto(saved);
  }

  private toDto(profile: Profile): ProfileResponseDto {
    return {
      id: profile.id,
      userId: profile.userId,
      headline: profile.headline,
      phone: profile.phone,
      location: profile.location,
      summary: profile.summary,
      writingTone: profile.writingTone,
      digestEnabled: profile.digestEnabled,
      preferences: profile.preferences ?? {},
      updatedAt: profile.updatedAt.toISOString(),
    };
  }
}

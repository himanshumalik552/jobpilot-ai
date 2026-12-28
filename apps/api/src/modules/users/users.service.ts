import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { AuthProvider, User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email: email.trim().toLowerCase() },
    });
  }

  findByEmailWithSecrets(email: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .addSelect('user.googleSub')
      .where('user.email = :email', { email: email.trim().toLowerCase() })
      .getOne();
  }

  findByGoogleSub(googleSub: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.googleSub')
      .where('user.googleSub = :googleSub', { googleSub })
      .getOne();
  }

  async createLocalUser(params: {
    email: string;
    passwordHash: string;
    fullName: string;
  }): Promise<User> {
    const user = this.usersRepository.create({
      email: params.email.trim().toLowerCase(),
      passwordHash: params.passwordHash,
      fullName: params.fullName.trim(),
      authProvider: AuthProvider.LOCAL,
      emailVerified: false,
      isActive: true,
    });
    return this.usersRepository.save(user);
  }

  async createGoogleUser(params: {
    email: string;
    fullName: string;
    googleSub: string;
    avatarUrl?: string | null;
    emailVerified: boolean;
  }): Promise<User> {
    const user = this.usersRepository.create({
      email: params.email.trim().toLowerCase(),
      passwordHash: null,
      fullName: params.fullName.trim(),
      googleSub: params.googleSub,
      avatarUrl: params.avatarUrl ?? null,
      authProvider: AuthProvider.GOOGLE,
      emailVerified: params.emailVerified,
      isActive: true,
    });
    return this.usersRepository.save(user);
  }

  async linkGoogleAccount(user: User, googleSub: string, avatarUrl?: string | null): Promise<User> {
    user.googleSub = googleSub;
    user.emailVerified = true;
    if (!user.avatarUrl && avatarUrl) {
      user.avatarUrl = avatarUrl;
    }
    return this.usersRepository.save(user);
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { JobsService } from '../jobs/jobs.service';
import { UsersService } from '../users/users.service';
import type { DigestResultDto, NotificationResponseDto } from './dto/notification.dto';
import { EmailService } from './email.service';
import { Notification, NotificationType } from './entities/notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepository: Repository<Notification>,
    private readonly emailService: EmailService,
    private readonly jobsService: JobsService,
    private readonly usersService: UsersService,
  ) {}

  async listForUser(userId: string): Promise<NotificationResponseDto[]> {
    const items = await this.notificationsRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return items.map((n) => this.toDto(n));
  }

  async create(params: {
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    link?: string | null;
  }): Promise<Notification> {
    const entity = this.notificationsRepository.create({
      userId: params.userId,
      type: params.type,
      title: params.title.slice(0, 200),
      body: params.body,
      link: params.link ?? null,
      isRead: false,
    });
    return this.notificationsRepository.save(entity);
  }

  async markRead(userId: string, id: string): Promise<NotificationResponseDto> {
    const item = await this.notificationsRepository.findOne({ where: { id, userId } });
    if (!item) throw new NotFoundException('Notification not found');
    item.isRead = true;
    const saved = await this.notificationsRepository.save(item);
    return this.toDto(saved);
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const res = await this.notificationsRepository.update(
      { userId, isRead: false },
      { isRead: true },
    );
    return { updated: res.affected ?? 0 };
  }

  async sendDailyDigestForUser(userId: string): Promise<DigestResultDto> {
    const user = await this.usersService.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    const topJobs = await this.jobsService.findRecentTopJobsForDigest(5);
    const lines = topJobs.length
      ? topJobs.map((j) => `- ${j.title} at ${j.company} (${j.location}) — ${j.applyUrl}`).join('\n')
      : 'No fresh jobs were ingested in the last 24 hours yet. Trigger a job refresh in the Jobs tab.';

    await this.create({
      userId,
      type: NotificationType.DIGEST,
      title: `Daily digest: ${topJobs.length} fresh job${topJobs.length === 1 ? '' : 's'}`,
      body: lines,
      link: '/jobs',
    });

    const emailResult = await this.emailService.send({
      to: user.email,
      subject: `JobPilot AI Daily Digest (${topJobs.length} new matches)`,
      text: `Hi ${user.fullName},\n\nHere are your freshest job matches from the last 24 hours:\n\n${lines}\n\nOpen JobPilot AI to tailor your resume and apply.`,
    });

    return {
      emailSent: emailResult.sent,
      matchedCount: topJobs.length,
      message: emailResult.sent
        ? `Digest created and emailed via ${emailResult.provider}.`
        : 'In-app digest created. Configure RESEND_API_KEY or SENDGRID_API_KEY to enable email delivery.',
    };
  }

  private toDto(n: Notification): NotificationResponseDto {
    return {
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
    };
  }
}

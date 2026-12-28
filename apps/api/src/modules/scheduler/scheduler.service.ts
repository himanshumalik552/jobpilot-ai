import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, type Repository } from 'typeorm';
import { Application } from '../applications/entities/application.entity';
import { JobsService } from '../jobs/jobs.service';
import { NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { Profile } from '../profiles/entities/profile.entity';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    private readonly jobsService: JobsService,
    private readonly notificationsService: NotificationsService,
    @InjectRepository(Profile)
    private readonly profilesRepository: Repository<Profile>,
    @InjectRepository(Application)
    private readonly applicationsRepository: Repository<Application>,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async hourlyJobRefresh(): Promise<void> {
    if (process.env.NODE_ENV === 'test') return;
    this.logger.log('Running hourly legal job source refresh');
    try {
      const summary = await this.jobsService.refreshFromAllSources();
      this.logger.log(
        `Hourly refresh complete: fetched=${summary.totalFetched} inserted=${summary.totalInserted} deduped=${summary.totalDeduplicated}`,
      );
    } catch (err) {
      this.logger.error(`Hourly job refresh failed: ${(err as Error).message}`);
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async dailyDigestAndFollowUps(): Promise<void> {
    if (process.env.NODE_ENV === 'test') return;
    this.logger.log('Running daily digest and follow-up reminders');

    const digestProfiles = await this.profilesRepository.find({
      where: { digestEnabled: true },
    });
    for (const profile of digestProfiles) {
      try {
        await this.notificationsService.sendDailyDigestForUser(profile.userId);
      } catch (err) {
        this.logger.warn(`Digest failed for user ${profile.userId}: ${(err as Error).message}`);
      }
    }

    const now = new Date();
    const nextDay = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const dueApps = await this.applicationsRepository.find({
      where: { followUpAt: Between(now, nextDay) },
    });
    for (const app of dueApps) {
      await this.notificationsService.create({
        userId: app.userId,
        type: NotificationType.FOLLOW_UP,
        title: `Follow up: ${app.roleTitle} at ${app.company}`,
        body: `Your reminder is due soon (${app.followUpAt?.toISOString().slice(0, 10)}).`,
        link: '/tracker',
      });
    }
  }
}

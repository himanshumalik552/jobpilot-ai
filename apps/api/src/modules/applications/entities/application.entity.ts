import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Job } from '../../jobs/entities/job.entity';
import { ResumeVersion } from '../../resume-versions/entities/resume-version.entity';
import { User } from '../../users/entities/user.entity';

export enum ApplicationStatus {
  SAVED = 'saved',
  APPLIED = 'applied',
  INTERVIEW = 'interview',
  OFFER = 'offer',
  REJECTED = 'rejected',
}

@Entity('applications')
export class Application {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_applications_user_id')
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'job_id', type: 'uuid', nullable: true })
  jobId: string | null;

  @ManyToOne(() => Job, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'job_id' })
  job?: Job | null;

  @Column({ name: 'resume_version_id', type: 'uuid', nullable: true })
  resumeVersionId: string | null;

  @ManyToOne(() => ResumeVersion, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'resume_version_id' })
  resumeVersion?: ResumeVersion | null;

  @Column({ type: 'varchar', length: 200 })
  company: string;

  @Column({ name: 'role_title', type: 'varchar', length: 255 })
  roleTitle: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  location: string | null;

  @Column({ name: 'apply_url', type: 'varchar', length: 1024, nullable: true })
  applyUrl: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  source: string | null;

  @Index('IDX_applications_status')
  @Column({
    type: 'enum',
    enum: ApplicationStatus,
    enumName: 'application_status_enum',
    default: ApplicationStatus.SAVED,
  })
  status: ApplicationStatus;

  @Column({ type: 'text', default: '' })
  notes: string;

  @Column({ name: 'follow_up_at', type: 'timestamptz', nullable: true })
  followUpAt: Date | null;

  @Column({ name: 'applied_at', type: 'timestamptz', nullable: true })
  appliedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

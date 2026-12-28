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
import { Company } from '../../companies/entities/company.entity';

export enum JobPlatformCategory {
  API = 'api',
  ATS = 'ats',
  JSON_LD = 'json_ld',
  EXTERNAL_LINK = 'external_link',
}

@Entity('jobs')
@Index('UQ_jobs_external_id_source', ['externalId', 'source'], { unique: true })
export class Job {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'external_id', type: 'varchar', length: 255 })
  externalId: string;

  @Column({ type: 'varchar', length: 80 })
  source: string;

  @Index('UQ_jobs_dedupe_key', { unique: true })
  @Column({ name: 'dedupe_key', type: 'varchar', length: 128, unique: true })
  dedupeKey: string;

  @Column({ name: 'company_id', type: 'uuid', nullable: true })
  companyId: string | null;

  @ManyToOne(() => Company, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'company_id' })
  companyEntity?: Company | null;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'varchar', length: 200 })
  company: string;

  @Column({ type: 'varchar', length: 255, default: 'Unspecified' })
  location: string;

  @Column({ name: 'is_remote', type: 'boolean', default: false })
  isRemote: boolean;

  @Column({ name: 'salary_text', type: 'varchar', length: 180, nullable: true })
  salaryText: string | null;

  @Column({ name: 'salary_min', type: 'numeric', precision: 14, scale: 2, nullable: true })
  salaryMin: number | null;

  @Column({ name: 'salary_max', type: 'numeric', precision: 14, scale: 2, nullable: true })
  salaryMax: number | null;

  @Column({ type: 'varchar', length: 16, nullable: true })
  currency: string | null;

  @Column({ type: 'text', default: '' })
  description: string;

  @Column({ name: 'apply_url', type: 'varchar', length: 1024 })
  applyUrl: string;

  @Index('IDX_jobs_posted_at')
  @Column({ name: 'posted_at', type: 'timestamptz' })
  postedAt: Date;

  @Column({ name: 'supports_assisted_apply', type: 'boolean', default: false })
  supportsAssistedApply: boolean;

  @Column({
    name: 'platform_category',
    type: 'enum',
    enum: JobPlatformCategory,
    enumName: 'job_platform_category_enum',
    default: JobPlatformCategory.API,
  })
  platformCategory: JobPlatformCategory;

  @Column({ name: 'raw_payload', type: 'jsonb', nullable: true })
  rawPayload: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

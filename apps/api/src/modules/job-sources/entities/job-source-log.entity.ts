import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export enum JobSourceLogStatus {
  SUCCESS = 'success',
  SKIPPED = 'skipped',
  ERROR = 'error',
}

@Entity('job_sources_log')
export class JobSourceLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_job_sources_log_source')
  @Column({ type: 'varchar', length: 80 })
  source: string;

  @Column({
    type: 'enum',
    enum: JobSourceLogStatus,
    enumName: 'job_source_log_status_enum',
  })
  status: JobSourceLogStatus;

  @Column({ name: 'fetched_count', type: 'integer', default: 0 })
  fetchedCount: number;

  @Column({ name: 'inserted_count', type: 'integer', default: 0 })
  insertedCount: number;

  @Column({ name: 'deduplicated_count', type: 'integer', default: 0 })
  deduplicatedCount: number;

  @Column({ name: 'duration_ms', type: 'integer', default: 0 })
  durationMs: number;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  @Index('IDX_job_sources_log_ran_at')
  @CreateDateColumn({ name: 'ran_at', type: 'timestamptz' })
  ranAt: Date;
}

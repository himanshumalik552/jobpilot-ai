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
import { type ParsedResumeData, Resume } from '../../resumes/entities/resume.entity';
import { User } from '../../users/entities/user.entity';

export interface TailorChangeItem {
  id: string;
  section: 'summary' | 'skills' | 'experience' | 'projects';
  field: string;
  before: string;
  after: string;
  reason: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface AtsReport {
  overallScore: number;
  keywordMatchScore: number;
  headingsScore: number;
  formattingSafetyScore: number;
  lengthScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  wordCount: number;
  suggestions: string[];
}

export interface CommonAnswerItem {
  question: string;
  answer: string;
}

@Entity('resume_versions')
export class ResumeVersion {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_resume_versions_user_id')
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'base_resume_id', type: 'uuid', nullable: true })
  baseResumeId: string | null;

  @ManyToOne(() => Resume, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'base_resume_id' })
  baseResume?: Resume | null;

  @Column({ name: 'job_id', type: 'uuid', nullable: true })
  jobId: string | null;

  @ManyToOne(() => Job, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'job_id' })
  job?: Job | null;

  @Column({ type: 'varchar', length: 200 })
  label: string;

  @Column({ name: 'job_title', type: 'varchar', length: 255, nullable: true })
  jobTitle: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  company: string | null;

  @Column({ name: 'job_description', type: 'text', default: '' })
  jobDescription: string;

  @Column({ name: 'tailored_data', type: 'jsonb', default: () => `'{}'::jsonb` })
  tailoredData: ParsedResumeData;

  @Column({ type: 'jsonb', default: () => `'[]'::jsonb` })
  changes: TailorChangeItem[];

  @Column({ name: 'ats_report', type: 'jsonb', nullable: true })
  atsReport: AtsReport | null;

  @Column({ name: 'cover_letter', type: 'text', nullable: true })
  coverLetter: string | null;

  @Column({ name: 'common_answers', type: 'jsonb', default: () => `'[]'::jsonb` })
  commonAnswers: CommonAnswerItem[];

  @Column({ name: 'tailor_mode', type: 'varchar', length: 32, default: 'rule-based' })
  tailorMode: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

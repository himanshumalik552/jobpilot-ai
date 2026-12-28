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
import { User } from '../../users/entities/user.entity';

export interface ResumeContact {
  fullName?: string;
  email?: string;
  phone?: string;
  location?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  githubUrl?: string;
}

export interface ResumeExperienceItem {
  company: string;
  title: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  bullets: string[];
}

export interface ResumeEducationItem {
  institution: string;
  degree: string;
  field?: string;
  startDate?: string;
  endDate?: string;
  grade?: string;
}

export interface ResumeProjectItem {
  name: string;
  description: string;
  technologies?: string[];
  url?: string;
}

export interface ResumeCertificationItem {
  name: string;
  issuer?: string;
  date?: string;
}

export interface ParsedResumeData {
  contact: ResumeContact;
  summary: string;
  skills: string[];
  experience: ResumeExperienceItem[];
  education: ResumeEducationItem[];
  projects: ResumeProjectItem[];
  certifications: ResumeCertificationItem[];
}

export enum ResumeParseStatus {
  PENDING = 'pending',
  PARSED_AI = 'parsed_ai',
  PARSED_FALLBACK = 'parsed_fallback',
  FAILED = 'failed',
}

@Entity('resumes')
export class Resume {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_resumes_user_id')
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'varchar', length: 180 })
  title: string;

  @Column({ name: 'is_primary', type: 'boolean', default: false })
  isPrimary: boolean;

  @Column({ name: 'file_name', type: 'varchar', length: 255 })
  fileName: string;

  @Column({ name: 'mime_type', type: 'varchar', length: 160 })
  mimeType: string;

  @Column({ name: 'file_size', type: 'integer' })
  fileSize: number;

  @Column({ name: 'storage_key', type: 'varchar', length: 512 })
  storageKey: string;

  @Column({ name: 'raw_text', type: 'text', default: '' })
  rawText: string;

  @Column({ name: 'parsed_data', type: 'jsonb', default: () => `'{}'::jsonb` })
  parsedData: ParsedResumeData;

  @Column({
    name: 'parse_status',
    type: 'enum',
    enum: ResumeParseStatus,
    enumName: 'resume_parse_status_enum',
    default: ResumeParseStatus.PENDING,
  })
  parseStatus: ResumeParseStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

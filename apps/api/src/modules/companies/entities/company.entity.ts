import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum AtsType {
  GREENHOUSE = 'greenhouse',
  LEVER = 'lever',
  WORKABLE = 'workable',
  ASHBY = 'ashby',
  SMARTRECRUITERS = 'smartrecruiters',
  JSON_LD = 'json_ld',
  UNKNOWN = 'unknown',
}

@Entity('companies')
export class Company {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Index('UQ_companies_slug', { unique: true })
  @Column({ type: 'varchar', length: 200, unique: true })
  slug: string;

  @Column({ name: 'website_url', type: 'varchar', length: 512, nullable: true })
  websiteUrl: string | null;

  @Column({ name: 'careers_url', type: 'varchar', length: 512, nullable: true })
  careersUrl: string | null;

  @Column({
    name: 'ats_type',
    type: 'enum',
    enum: AtsType,
    enumName: 'ats_type_enum',
    default: AtsType.UNKNOWN,
  })
  atsType: AtsType;

  @Column({ name: 'ats_identifier', type: 'varchar', length: 200, nullable: true })
  atsIdentifier: string | null;

  @Column({ name: 'logo_url', type: 'varchar', length: 512, nullable: true })
  logoUrl: string | null;

  @Column({ name: 'last_crawled_at', type: 'timestamptz', nullable: true })
  lastCrawledAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

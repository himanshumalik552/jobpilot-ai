import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import type { Repository } from 'typeorm';
import { StorageService } from '../../common/storage/storage.service';
import { AiService } from '../ai/ai.service';
import type { ResumeResponseDto, UpdateResumeDto } from './dto/resume.dto';
import { type ParsedResumeData, Resume, ResumeParseStatus } from './entities/resume.entity';
import { fallbackParseResumeText } from './resume-parser.util';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

@Injectable()
export class ResumesService {
  private readonly logger = new Logger(ResumesService.name);

  constructor(
    @InjectRepository(Resume)
    private readonly resumesRepository: Repository<Resume>,
    private readonly storageService: StorageService,
    private readonly aiService: AiService,
  ) {}

  async listForUser(userId: string): Promise<ResumeResponseDto[]> {
    const resumes = await this.resumesRepository.find({
      where: { userId },
      order: { isPrimary: 'DESC', updatedAt: 'DESC' },
    });
    return resumes.map((r) => this.toDto(r));
  }

  async getByIdForUser(userId: string, id: string): Promise<Resume> {
    const resume = await this.resumesRepository.findOne({ where: { id, userId } });
    if (!resume) {
      throw new NotFoundException('Resume not found');
    }
    return resume;
  }

  async getDtoByIdForUser(userId: string, id: string): Promise<ResumeResponseDto> {
    const resume = await this.getByIdForUser(userId, id);
    return this.toDto(resume);
  }

  async getPrimaryForUser(userId: string): Promise<Resume | null> {
    const primary = await this.resumesRepository.findOne({
      where: { userId, isPrimary: true },
    });
    if (primary) return primary;
    return this.resumesRepository.findOne({
      where: { userId },
      order: { updatedAt: 'DESC' },
    });
  }

  async uploadResume(
    userId: string,
    file: Express.Multer.File,
    title?: string,
  ): Promise<ResumeResponseDto> {
    if (!file) {
      throw new BadRequestException('Please attach a PDF or DOCX resume file');
    }

    const lowerName = file.originalname.toLowerCase();
    const isPdf = file.mimetype === 'application/pdf' || lowerName.endsWith('.pdf');
    const isDocx =
      file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      lowerName.endsWith('.docx');

    if (!isPdf && !isDocx) {
      throw new BadRequestException('Only PDF and DOCX files are supported');
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) && !isPdf && !isDocx) {
      throw new BadRequestException('Unsupported resume file MIME type');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException('Resume file must be 10 MB or smaller');
    }

    const normalizedMime = isPdf
      ? 'application/pdf'
      : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const ext = isPdf ? 'pdf' : 'docx';
    const storageKey = `resumes/${userId}/${randomUUID()}.${ext}`;
    await this.storageService.putObject(storageKey, file.buffer, normalizedMime);

    const rawText = await this.extractText(file.buffer, isPdf ? 'pdf' : 'docx');
    const { parsedData, status } = await this.parseWithAiOrFallback(rawText);

    const existingCount = await this.resumesRepository.count({ where: { userId } });
    const cleanTitle =
      title?.trim() || file.originalname.replace(/\.(pdf|docx)$/i, '').slice(0, 180) || 'My Resume';

    const resume = this.resumesRepository.create({
      userId,
      title: cleanTitle,
      isPrimary: existingCount === 0,
      fileName: file.originalname.slice(0, 255),
      mimeType: normalizedMime,
      fileSize: file.size,
      storageKey,
      rawText,
      parsedData,
      parseStatus: status,
    });
    const saved = await this.resumesRepository.save(resume);
    return this.toDto(saved);
  }

  async reparseResume(userId: string, id: string): Promise<ResumeResponseDto> {
    const resume = await this.getByIdForUser(userId, id);
    const { parsedData, status } = await this.parseWithAiOrFallback(resume.rawText);
    resume.parsedData = parsedData;
    resume.parseStatus = status;
    const saved = await this.resumesRepository.save(resume);
    return this.toDto(saved);
  }

  async updateResume(
    userId: string,
    id: string,
    dto: UpdateResumeDto,
  ): Promise<ResumeResponseDto> {
    const resume = await this.getByIdForUser(userId, id);

    if (dto.isPrimary === true) {
      await this.resumesRepository.update({ userId }, { isPrimary: false });
      resume.isPrimary = true;
    } else if (dto.isPrimary === false) {
      resume.isPrimary = false;
    }

    if (dto.title !== undefined) resume.title = dto.title.trim();
    if (dto.parsedData !== undefined) {
      resume.parsedData = {
        contact: dto.parsedData.contact ?? {},
        summary: dto.parsedData.summary ?? '',
        skills: dto.parsedData.skills ?? [],
        experience: dto.parsedData.experience ?? [],
        education: dto.parsedData.education ?? [],
        projects: dto.parsedData.projects ?? [],
        certifications: dto.parsedData.certifications ?? [],
      };
    }

    const saved = await this.resumesRepository.save(resume);
    return this.toDto(saved);
  }

  async deleteResume(userId: string, id: string): Promise<void> {
    const resume = await this.getByIdForUser(userId, id);
    await this.storageService.deleteObject(resume.storageKey);
    await this.resumesRepository.remove(resume);
  }

  async downloadResumeFile(
    userId: string,
    id: string,
  ): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
    const resume = await this.getByIdForUser(userId, id);
    const buffer = await this.storageService.getObject(resume.storageKey);
    return {
      buffer,
      fileName: resume.fileName,
      mimeType: resume.mimeType,
    };
  }

  async deleteAllFilesForUser(userId: string): Promise<void> {
    const resumes = await this.resumesRepository.find({ where: { userId } });
    for (const resume of resumes) {
      await this.storageService.deleteObject(resume.storageKey);
    }
  }

  private async extractText(buffer: Buffer, kind: 'pdf' | 'docx'): Promise<string> {
    try {
      if (kind === 'pdf') {
        const parser = new PDFParse({ data: buffer });
        try {
          const result = await parser.getText();
          return (result.text ?? '').trim();
        } finally {
          await parser.destroy();
        }
      }
      const result = await mammoth.extractRawText({ buffer });
      return (result.value ?? '').trim();
    } catch (error) {
      this.logger.warn(`Text extraction failed for ${kind}: ${(error as Error).message}`);
      return '';
    }
  }

  private async parseWithAiOrFallback(
    rawText: string,
  ): Promise<{ parsedData: ParsedResumeData; status: ResumeParseStatus }> {
    if (!rawText.trim()) {
      return {
        parsedData: {
          contact: {},
          summary: '',
          skills: [],
          experience: [],
          education: [],
          projects: [],
          certifications: [],
        },
        status: ResumeParseStatus.FAILED,
      };
    }

    if (this.aiService.isConfigured()) {
      try {
        const parsedData = await this.aiService.parseResumeText(rawText);
        return { parsedData, status: ResumeParseStatus.PARSED_AI };
      } catch (error) {
        this.logger.warn(`AI resume parse failed, falling back: ${(error as Error).message}`);
      }
    }

    return {
      parsedData: fallbackParseResumeText(rawText),
      status: ResumeParseStatus.PARSED_FALLBACK,
    };
  }

  private toDto(resume: Resume): ResumeResponseDto {
    const data = resume.parsedData ?? ({} as ParsedResumeData);
    return {
      id: resume.id,
      title: resume.title,
      isPrimary: resume.isPrimary,
      fileName: resume.fileName,
      mimeType: resume.mimeType,
      fileSize: resume.fileSize,
      parseStatus: resume.parseStatus,
      rawText: resume.rawText,
      parsedData: {
        contact: data.contact ?? {},
        summary: data.summary ?? '',
        skills: data.skills ?? [],
        experience: data.experience ?? [],
        education: data.education ?? [],
        projects: data.projects ?? [],
        certifications: data.certifications ?? [],
      },
      createdAt: resume.createdAt.toISOString(),
      updatedAt: resume.updatedAt.toISOString(),
    };
  }
}

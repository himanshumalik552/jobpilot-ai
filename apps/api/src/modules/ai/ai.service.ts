import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { ParsedResumeData } from '../resumes/entities/resume.entity';
import { AI_PROVIDER_TOKEN, type AiProvider } from './interfaces/ai-provider.interface';
import { ANTI_HALLUCINATION_RULE } from './providers/gemini-ai.provider';

export const parsedResumeSchema = z.object({
  contact: z
    .object({
      fullName: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      location: z.string().optional(),
      linkedinUrl: z.string().optional(),
      portfolioUrl: z.string().optional(),
      githubUrl: z.string().optional(),
    })
    .default({}),
  summary: z.string().default(''),
  skills: z.array(z.string()).default([]),
  experience: z
    .array(
      z.object({
        company: z.string(),
        title: z.string(),
        location: z.string().optional(),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        bullets: z.array(z.string()).default([]),
      }),
    )
    .default([]),
  education: z
    .array(
      z.object({
        institution: z.string(),
        degree: z.string(),
        field: z.string().optional(),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        grade: z.string().optional(),
      }),
    )
    .default([]),
  projects: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
        technologies: z.array(z.string()).optional(),
        url: z.string().optional(),
      }),
    )
    .default([]),
  certifications: z
    .array(
      z.object({
        name: z.string(),
        issuer: z.string().optional(),
        date: z.string().optional(),
      }),
    )
    .default([]),
});

export const tailorResultSchema = z.object({
  requiredKeywords: z.array(z.string()).default([]),
  changes: z
    .array(
      z.object({
        id: z.string(),
        section: z.enum(['summary', 'skills', 'experience', 'projects']),
        field: z.string(),
        before: z.string(),
        after: z.string(),
        reason: z.string(),
      }),
    )
    .default([]),
});

export const coverLetterResultSchema = z.object({
  coverLetter: z.string(),
  commonAnswers: z
    .array(
      z.object({
        question: z.string(),
        answer: z.string(),
      }),
    )
    .default([]),
});

@Injectable()
export class AiService {
  constructor(
    @Inject(AI_PROVIDER_TOKEN)
    private readonly provider: AiProvider,
  ) {}

  isConfigured(): boolean {
    return this.provider.isConfigured();
  }

  getProviderName(): string {
    return this.provider.providerName;
  }

  async parseResumeText(rawText: string): Promise<ParsedResumeData> {
    return this.provider.generateStructured({
      systemInstruction: `Parse the candidate resume text into JSON with keys: contact (fullName, email, phone, location, linkedinUrl, portfolioUrl, githubUrl), summary (string), skills (string[]), experience ({company, title, location?, startDate?, endDate?, bullets: string[]}[]), education ({institution, degree, field?, startDate?, endDate?, grade?}[]), projects ({name, description, technologies?, url?}[]), certifications ({name, issuer?, date?}[]). ${ANTI_HALLUCINATION_RULE}`,
      userPrompt: rawText.slice(0, 24_000),
      schema: parsedResumeSchema,
      temperature: 0.1,
    });
  }

  async tailorResume(params: {
    resume: ParsedResumeData;
    jobTitle: string;
    company: string;
    jobDescription: string;
  }): Promise<z.output<typeof tailorResultSchema>> {
    return this.provider.generateStructured({
      systemInstruction: `Extract required skills and keywords from the job description, then propose honest, ATS-friendly rewrites ONLY for summary, skills ordering, experience bullets, or project descriptions to align phrasing with the role. ${ANTI_HALLUCINATION_RULE} Never add a skill the candidate does not already have in their resume. Return JSON { requiredKeywords: string[], changes: [{ id, section, field, before, after, reason }] }.`,
      userPrompt: JSON.stringify({
        jobTitle: params.jobTitle,
        company: params.company,
        jobDescription: params.jobDescription.slice(0, 12_000),
        candidateResume: params.resume,
      }),
      schema: tailorResultSchema,
      temperature: 0.2,
    });
  }

  async generateCoverLetterAndAnswers(params: {
    resume: ParsedResumeData;
    jobTitle: string;
    company: string;
    jobDescription: string;
    tone: string;
    noticePeriodDays?: number | null;
    salaryExpectation?: string | null;
  }): Promise<z.output<typeof coverLetterResultSchema>> {
    return this.provider.generateStructured({
      systemInstruction: `Write a concise, authentic cover letter (under 260 words) and 4 common application answers in a "${params.tone}" tone. ${ANTI_HALLUCINATION_RULE} Return JSON { coverLetter: string, commonAnswers: [{ question, answer }] }.`,
      userPrompt: JSON.stringify({
        jobTitle: params.jobTitle,
        company: params.company,
        jobDescription: params.jobDescription.slice(0, 10_000),
        candidateResume: params.resume,
        noticePeriodDays: params.noticePeriodDays ?? null,
        salaryExpectation: params.salaryExpectation ?? null,
      }),
      schema: coverLetterResultSchema,
      temperature: 0.35,
    });
  }

  async detectCareersPage(companyName: string, searchResults: Array<{ title: string; url: string; snippet: string }>) {
    const schema = z.object({
      careersUrl: z.string().nullable(),
      websiteUrl: z.string().nullable(),
      atsType: z
        .enum(['greenhouse', 'lever', 'workable', 'ashby', 'smartrecruiters', 'json_ld', 'unknown'])
        .default('unknown'),
      atsIdentifier: z.string().nullable().default(null),
    });

    return this.provider.generateStructured({
      systemInstruction: `From the provided web search results for "${companyName}", identify the official company website, official careers page URL, ATS type if visible (greenhouse, lever, workable, ashby, smartrecruiters, json_ld, or unknown), and ATS identifier/board slug. ${ANTI_HALLUCINATION_RULE} Only pick URLs that appear in the search results.`,
      userPrompt: JSON.stringify({ companyName, searchResults }),
      schema,
      temperature: 0.1,
    });
  }
}

import { Injectable } from '@nestjs/common';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import PDFDocument from 'pdfkit';
import type { ParsedResumeData } from '../resumes/entities/resume.entity';
import { resumeDataToPlainText } from '../resumes/resume-parser.util';
import { ResumeVersionsService } from '../resume-versions/resume-versions.service';
import type { CopyPackResponseDto } from './dto/copy-pack.dto';

@Injectable()
export class ExportsService {
  constructor(private readonly versionsService: ResumeVersionsService) {}

  async exportPdf(
    userId: string,
    versionId: string,
  ): Promise<{ buffer: Buffer; fileName: string }> {
    const version = await this.versionsService.getByIdForUser(userId, versionId);
    const buffer = await this.renderSingleColumnPdf(version.tailoredData);
    const slug = this.safeFileSlug(version.label);
    return { buffer, fileName: `${slug}.pdf` };
  }

  async exportDocx(
    userId: string,
    versionId: string,
  ): Promise<{ buffer: Buffer; fileName: string }> {
    const version = await this.versionsService.getByIdForUser(userId, versionId);
    const buffer = await this.renderSingleColumnDocx(version.tailoredData);
    const slug = this.safeFileSlug(version.label);
    return { buffer, fileName: `${slug}.docx` };
  }

  async getCopyPack(userId: string, versionId: string): Promise<CopyPackResponseDto> {
    const version = await this.versionsService.getByIdForUser(userId, versionId);
    return {
      label: version.label,
      resumePlainText: resumeDataToPlainText(version.tailoredData),
      coverLetter: version.coverLetter ?? null,
      commonAnswers: version.commonAnswers ?? [],
    };
  }

  // Strictly single-column, standard fonts (Helvetica), zero tables, images, or text boxes.
  private renderSingleColumnPdf(data: ParsedResumeData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 48, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const c = data.contact ?? {};
      doc.font('Helvetica-Bold').fontSize(18).text(c.fullName || 'Resume', { align: 'left' });
      const contactLine = [c.email, c.phone, c.location].filter(Boolean).join(' | ');
      if (contactLine) {
        doc.font('Helvetica').fontSize(10).fillColor('#333333').text(contactLine);
      }
      const linksLine = [c.linkedinUrl, c.githubUrl, c.portfolioUrl].filter(Boolean).join(' | ');
      if (linksLine) {
        doc.font('Helvetica').fontSize(9.5).fillColor('#333333').text(linksLine);
      }
      doc.fillColor('#000000');

      const sectionTitle = (title: string) => {
        doc.moveDown(0.8);
        doc.font('Helvetica-Bold').fontSize(11).text(title.toUpperCase());
        doc
          .moveTo(doc.page.margins.left, doc.y + 2)
          .lineTo(doc.page.width - doc.page.margins.right, doc.y + 2)
          .strokeColor('#888888')
          .lineWidth(0.5)
          .stroke();
        doc.moveDown(0.35);
      };

      if (data.summary?.trim()) {
        sectionTitle('Summary');
        doc.font('Helvetica').fontSize(10).text(data.summary.trim(), { lineGap: 2 });
      }

      if (data.skills?.length) {
        sectionTitle('Skills');
        doc.font('Helvetica').fontSize(10).text(data.skills.join(', '), { lineGap: 2 });
      }

      if (data.experience?.length) {
        sectionTitle('Experience');
        for (const item of data.experience) {
          const titleLine = [item.title, item.company].filter(Boolean).join(' — ');
          doc.font('Helvetica-Bold').fontSize(10.5).text(titleLine);
          const metaLine = [item.location, [item.startDate, item.endDate].filter(Boolean).join(' - ')]
            .filter(Boolean)
            .join(' | ');
          if (metaLine) {
            doc.font('Helvetica').fontSize(9.5).fillColor('#444444').text(metaLine);
            doc.fillColor('#000000');
          }
          for (const bullet of item.bullets ?? []) {
            doc.font('Helvetica').fontSize(10).text(`- ${bullet}`, { indent: 12, lineGap: 1.5 });
          }
          doc.moveDown(0.4);
        }
      }

      if (data.projects?.length) {
        sectionTitle('Projects');
        for (const proj of data.projects) {
          const tech = proj.technologies?.length ? ` (${proj.technologies.join(', ')})` : '';
          doc.font('Helvetica-Bold').fontSize(10.5).text(`${proj.name}${tech}`);
          doc.font('Helvetica').fontSize(10).text(proj.description, { lineGap: 1.5 });
          if (proj.url) doc.font('Helvetica').fontSize(9).fillColor('#444444').text(proj.url);
          doc.fillColor('#000000').moveDown(0.35);
        }
      }

      if (data.education?.length) {
        sectionTitle('Education');
        for (const edu of data.education) {
          const degreeLine = [edu.degree, edu.field].filter(Boolean).join(' in ');
          doc.font('Helvetica-Bold').fontSize(10.5).text(`${degreeLine} — ${edu.institution}`);
          const meta = [[edu.startDate, edu.endDate].filter(Boolean).join(' - '), edu.grade]
            .filter(Boolean)
            .join(' | ');
          if (meta) doc.font('Helvetica').fontSize(9.5).text(meta);
          doc.moveDown(0.25);
        }
      }

      if (data.certifications?.length) {
        sectionTitle('Certifications');
        for (const cert of data.certifications) {
          doc
            .font('Helvetica')
            .fontSize(10)
            .text([cert.name, cert.issuer, cert.date].filter(Boolean).join(' — '));
        }
      }

      doc.end();
    });
  }

  // Strictly single-column, standard font (Calibri), standard Heading styles, zero tables/images.
  private async renderSingleColumnDocx(data: ParsedResumeData): Promise<Buffer> {
    const children: Paragraph[] = [];
    const c = data.contact ?? {};

    children.push(
      new Paragraph({
        text: c.fullName || 'Resume',
        heading: HeadingLevel.TITLE,
      }),
    );

    const contactLine = [c.email, c.phone, c.location].filter(Boolean).join(' | ');
    if (contactLine) {
      children.push(new Paragraph({ children: [new TextRun({ text: contactLine, font: 'Calibri', size: 20 })] }));
    }
    const linksLine = [c.linkedinUrl, c.githubUrl, c.portfolioUrl].filter(Boolean).join(' | ');
    if (linksLine) {
      children.push(new Paragraph({ children: [new TextRun({ text: linksLine, font: 'Calibri', size: 20 })] }));
    }

    const pushHeading = (title: string) => {
      children.push(
        new Paragraph({
          text: title,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 220, after: 80 },
        }),
      );
    };

    if (data.summary?.trim()) {
      pushHeading('Summary');
      children.push(new Paragraph({ children: [new TextRun({ text: data.summary.trim(), font: 'Calibri', size: 21 })] }));
    }

    if (data.skills?.length) {
      pushHeading('Skills');
      children.push(new Paragraph({ children: [new TextRun({ text: data.skills.join(', '), font: 'Calibri', size: 21 })] }));
    }

    if (data.experience?.length) {
      pushHeading('Experience');
      for (const item of data.experience) {
        children.push(
          new Paragraph({
            spacing: { before: 120 },
            children: [
              new TextRun({
                text: [item.title, item.company].filter(Boolean).join(' — '),
                bold: true,
                font: 'Calibri',
                size: 22,
              }),
            ],
          }),
        );
        const meta = [item.location, [item.startDate, item.endDate].filter(Boolean).join(' - ')]
          .filter(Boolean)
          .join(' | ');
        if (meta) {
          children.push(new Paragraph({ children: [new TextRun({ text: meta, font: 'Calibri', size: 20, italics: true })] }));
        }
        for (const bullet of item.bullets ?? []) {
          children.push(
            new Paragraph({
              text: bullet,
              bullet: { level: 0 },
            }),
          );
        }
      }
    }

    if (data.projects?.length) {
      pushHeading('Projects');
      for (const proj of data.projects) {
        const tech = proj.technologies?.length ? ` (${proj.technologies.join(', ')})` : '';
        children.push(
          new Paragraph({
            children: [new TextRun({ text: `${proj.name}${tech}`, bold: true, font: 'Calibri', size: 21 })],
          }),
        );
        children.push(new Paragraph({ children: [new TextRun({ text: proj.description, font: 'Calibri', size: 21 })] }));
      }
    }

    if (data.education?.length) {
      pushHeading('Education');
      for (const edu of data.education) {
        const degreeLine = [edu.degree, edu.field].filter(Boolean).join(' in ');
        children.push(
          new Paragraph({
            children: [new TextRun({ text: `${degreeLine} — ${edu.institution}`, bold: true, font: 'Calibri', size: 21 })],
          }),
        );
      }
    }

    if (data.certifications?.length) {
      pushHeading('Certifications');
      for (const cert of data.certifications) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: [cert.name, cert.issuer, cert.date].filter(Boolean).join(' — '),
                font: 'Calibri',
                size: 21,
              }),
            ],
          }),
        );
      }
    }

    const document = new Document({
      styles: {
        default: {
          document: {
            run: { font: 'Calibri', size: 21 },
          },
        },
      },
      sections: [{ children }],
    });

    return Packer.toBuffer(document);
  }

  private safeFileSlug(label: string): string {
    return (
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || 'tailored-resume'
    );
  }
}

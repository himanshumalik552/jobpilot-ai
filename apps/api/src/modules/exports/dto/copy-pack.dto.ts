import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CopyPackAnswerDto {
  @ApiProperty() question: string;
  @ApiProperty() answer: string;
}

export class CopyPackResponseDto {
  @ApiProperty() label: string;
  @ApiProperty() resumePlainText: string;
  @ApiPropertyOptional({ nullable: true }) coverLetter: string | null;
  @ApiProperty({ type: [CopyPackAnswerDto] }) commonAnswers: CopyPackAnswerDto[];
}

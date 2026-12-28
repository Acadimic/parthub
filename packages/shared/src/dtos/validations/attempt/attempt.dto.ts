import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type { AnswerableKind } from '../../../interfaces/attempt.interface';
import { BaseOwnedDto } from '../base-owned.dto';

/**
 * One answer as sent. A check carries `option`; a problem carries `values` and `response`. The
 * server narrows this to `AttemptAnswer` and grades it itself (`gradeAnswer`), so nothing here is
 * trusted beyond its shape.
 */
export class AttemptAnswerDto {
  @IsIn(['check', 'problem'])
  kind: AnswerableKind;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  option?: number;

  @IsOptional()
  @IsObject()
  values?: Record<string, number>;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  response?: string;
}

/** One try at one block, as the reader sends it. `_id` is client-minted, so a resend is a no-op. */
export class AttemptItemDto {
  @IsNotEmpty()
  @IsMongoId()
  _id: string;

  /** From `listAnswerableBlocks`: a hash of the question, `#n` for a repeat. */
  @IsString()
  @Matches(/^(check|problem)-[a-z0-9]{1,8}(#\d{1,3})?$/)
  blockId: string;

  @ValidateNested()
  @Type(() => AttemptAnswerDto)
  answer: AttemptAnswerDto;

  /** 1 for the first try at this block in this sitting; mastery reads only first tries. */
  @IsInt()
  @Min(1)
  @Max(100)
  try: number;

  @IsBoolean()
  hintUsed: boolean;

  @IsInt()
  @Min(0)
  @Max(86_400_000)
  timeMs: number;
}

/** The tries made on one lesson since the last send. */
export class AttemptBatchDto {
  @IsMongoId()
  course: string;

  @IsMongoId()
  courseModule: string;

  @IsMongoId()
  material: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => AttemptItemDto)
  attempts: AttemptItemDto[];
}

/** A stored try, graded by the server; what the learning app reads back. */
export class AttemptDto extends BaseOwnedDto {
  course: string;
  courseModule: string;
  material: string;
  blockId: string;
  kind: AnswerableKind;
  /** `''` when the author named no skill. */
  skill: string;
  isCorrect: boolean;
  try: number;
  hintUsed: boolean;
  timeMs: number;
}

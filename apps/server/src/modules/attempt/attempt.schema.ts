import { BaseSchema } from '@database/base.schema';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type AnswerableKind } from '@repo/shared/interfaces';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

export type AttemptDocument = HydratedDocument<Attempt>;

/** One graded try at one answerable block in a lesson (LEARN_BY_DOING §5a). */
@Schema({ timestamps: true })
export class Attempt extends BaseSchema {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Course', required: true })
  course: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'CourseModule', required: true })
  courseModule: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Material', required: true })
  material: string;

  @Prop({ type: String, required: true })
  blockId: string;

  @Prop({ type: String, enum: ['check', 'problem'], required: true })
  kind: AnswerableKind;

  @Prop({ type: String, default: '' })
  skill: string;

  @Prop({ type: Boolean, required: true })
  isCorrect: boolean;

  @Prop({ type: Number, required: true })
  try: number;

  @Prop({ type: Boolean, default: false })
  hintUsed: boolean;

  @Prop({ type: Number, default: 0 })
  timeMs: number;
}

export const AttemptSchema = SchemaFactory.createForClass(Attempt);

AttemptSchema.index({ org: 1, _deleted: 1 });
// AttemptService.getByCourse and getMastery: one learner's tries on one course, newest first.
AttemptSchema.index({ createdBy: 1, course: 1, createdAt: -1 });
// AttemptService.getSummary: one learner's answers across courses, newest first.
AttemptSchema.index({ createdBy: 1, createdAt: -1 });

import { CourseModule } from '@modules/course/course.module';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AttemptController } from './attempt.controller';
import { Attempt, AttemptSchema } from './attempt.schema';
import { AttemptService } from './attempt.service';

@Module({
  imports: [MongooseModule.forFeature([{ name: Attempt.name, schema: AttemptSchema }]), CourseModule],
  controllers: [AttemptController],
  providers: [AttemptService],
})
export class AttemptModule {}

import { Permissions } from '@decorators/permissions.decorator';
import { Subdomains } from '@decorators/subdomains.decorator';
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { type AttemptDto } from '@repo/shared/contracts';
import { PermissionItem, Subdomain } from '@repo/shared/enums';
import { type ISkillMastery } from '@repo/shared/interfaces';
import { type IProgressSummary } from '@repo/shared/utils';
import { AttemptBatchDto } from '@repo/shared/validations';
import { RequestContextService } from '../../context/request-context.service';
import { AttemptService } from './attempt.service';

/** A learner's answers inside lessons. Reading a lesson is what earns the right to answer it. */
@Controller('attempt')
export class AttemptController {
  constructor(
    private readonly attemptService: AttemptService,
    private readonly requestContextService: RequestContextService,
  ) {}

  @Post('record')
  @Subdomains(Subdomain.LEARN)
  @Permissions(PermissionItem.VIEW_MATERIAL)
  async record(@Body() payload: AttemptBatchDto): Promise<AttemptDto[]> {
    const { requestContextService: context } = this;
    return this.attemptService.record(context.getOrgId(), context.getUserId(), payload);
  }

  /** XP, streak and review for the learner's day, in their timezone. */
  @Get('summary')
  @Subdomains(Subdomain.LEARN)
  @Permissions(PermissionItem.VIEW_MATERIAL)
  async getSummary(): Promise<IProgressSummary> {
    const { requestContextService: context } = this;
    return this.attemptService.getSummary(context.getUserId(), context.getTimezone());
  }

  @Get('course/:courseId')
  @Subdomains(Subdomain.LEARN)
  @Permissions(PermissionItem.VIEW_MATERIAL)
  async getByCourse(@Param('courseId') courseId: string): Promise<AttemptDto[]> {
    return this.attemptService.getByCourse(this.requestContextService.getUserId(), courseId);
  }

  @Get('mastery/:courseId')
  @Subdomains(Subdomain.LEARN)
  @Permissions(PermissionItem.VIEW_MATERIAL)
  async getMastery(@Param('courseId') courseId: string): Promise<ISkillMastery[]> {
    return this.attemptService.getMastery(this.requestContextService.getUserId(), courseId);
  }
}

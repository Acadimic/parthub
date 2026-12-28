import { type AttemptBatchDto, type AttemptDto } from '@repo/shared/contracts';
import { type ISkillMastery } from '@repo/shared/interfaces';
import { type IProgressSummary } from '@repo/shared/utils';
import { API } from '../enums';
import { callAuthApi, sendAuthOnLeave } from './http.service';

class AttemptService {
  record = async (payload: AttemptBatchDto) => callAuthApi<AttemptDto[]>('attempt/record', API.POST, payload);

  /** The same, sent so it survives the tab closing; nothing comes back. */
  recordOnLeave = (payload: AttemptBatchDto) => sendAuthOnLeave('attempt/record', payload);

  getByCourse = async (courseId: string) => callAuthApi<AttemptDto[]>(`attempt/course/${courseId}`, API.GET);

  getSummary = async () => callAuthApi<IProgressSummary>('attempt/summary', API.GET);

  getMastery = async (courseId: string) => callAuthApi<ISkillMastery[]>(`attempt/mastery/${courseId}`, API.GET);
}

export default new AttemptService();

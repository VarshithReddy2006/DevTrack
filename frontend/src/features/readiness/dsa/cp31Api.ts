import axiosClient from '../../../utils/axiosClient';
import type { Cp31ProblemSyncResponse, Cp31SheetResponse } from './cp31Types';

export const cp31Api = {
  async getSheet(): Promise<Cp31SheetResponse> {
    const res = await axiosClient.get<{ success: boolean; data: Cp31SheetResponse }>(
      '/readiness/dsa/cp31'
    );
    return res.data.data;
  },
  async syncProblem(problemKey: string): Promise<Cp31ProblemSyncResponse> {
    const res = await axiosClient.post<{ success: boolean; data: Cp31ProblemSyncResponse }>(
      `/readiness/dsa/cp31/problems/${encodeURIComponent(problemKey)}/sync`
    );
    return res.data.data;
  },
};

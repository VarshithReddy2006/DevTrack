import axiosClient from '../../../utils/axiosClient';
import type { Cp31SheetResponse } from './cp31Types';

export const cp31Api = {
  async getSheet(): Promise<Cp31SheetResponse> {
    const res = await axiosClient.get<{ success: boolean; data: Cp31SheetResponse }>(
      '/readiness/dsa/cp31'
    );
    return res.data.data;
  },
};

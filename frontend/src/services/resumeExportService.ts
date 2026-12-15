import axiosClient from '../utils/axiosClient';

export type TypstTemplate = 'classic-academic' | 'modern-tech' | 'minimal-single-column';

export interface CompileResumeInput {
  name: string;
  title?: string;
  email?: string;
  summary?: string;
  skills?: string[];
  experience?: Array<{
    role: string;
    company: string;
    startDate: string;
    endDate: string;
    bullets: string[];
  }>;
  projects?: Array<{
    name: string;
    description?: string;
    bullets: string[];
  }>;
  template?: TypstTemplate;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadDossierPdf(sessionId: string, filename = 'devtrack-dossier.pdf'): Promise<void> {
  const { data } = await axiosClient.post<Blob>(
    '/resume-intelligence/dossier-pdf',
    { sessionId },
    { responseType: 'blob' },
  );
  triggerBlobDownload(data, filename);
}

export async function compileResumePdf(
  input: CompileResumeInput,
  filename = 'devtrack-resume.pdf',
): Promise<void> {
  const email = input.email && /\S+@\S+\.\S+/.test(input.email) ? input.email : 'engineer@devtrack.app';
  const { data } = await axiosClient.post<Blob>(
    '/resume-intelligence/compile',
    {
      resumeData: {
        header: {
          name: input.name || 'Software Engineer',
          ...(input.title ? { title: input.title } : {}),
          email,
        },
        ...(input.summary ? { summary: input.summary } : {}),
        ...(input.experience?.length ? { experience: input.experience } : {}),
        ...(input.projects?.length ? { projects: input.projects } : {}),
        ...(input.skills?.length ? { skills: input.skills } : {}),
      },
      options: {
        template: input.template ?? 'modern-tech',
        targetPages: 1,
        paperSize: 'a4',
      },
    },
    { responseType: 'blob' },
  );
  triggerBlobDownload(data, filename);
}

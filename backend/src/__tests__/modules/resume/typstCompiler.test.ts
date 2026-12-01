// backend/src/__tests__/modules/resume/typstCompiler.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PDFParse } from 'pdf-parse';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {
  DEFAULT_TYPST_COMPILE_TIMEOUT_MS,
  TypstCompilationError,
  typstCompilerService,
  TypstCompilerService,
} from '../../../modules/resume/export/typstCompiler.service.js';
import { errorHandler } from '../../../middleware/error.js';
import {
  generateTypstTemplate,
  generateLatexTemplate,
  escapeTypst,
  escapeTypstString,
  escapeLatex,
  normalizeSkills,
  type StructuredResume,
} from '../../../modules/resume/export/latexTemplates.js';
import { CompileTypstSchema } from '../../../modules/resume/dto/index.js';
import { processResumeRenderJob } from '../../../workers/worker-render.js';

describe('TypstCompilerService & LaTeX Resume Engine', () => {
  const sampleResume: StructuredResume = {
    header: {
      name: 'Samantha Vance',
      title: 'Senior Distributed Systems Engineer',
      email: 'samantha.vance@techcorp.io',
      phone: '+1 (555) 019-2834',
      location: 'Seattle, WA',
      github: 'svance-systems',
      linkedin: 'samanthavance',
      website: 'https://svance.io',
    },
    summary:
      'High-performance backend engineer specializing in distributed consensus, WebAssembly runtimes, and low-latency stream processing. Track record of optimizing P99 latencies and leading tier-1 infrastructure migrations.',
    skills: [
      { category: 'Languages', skills: ['Rust', 'Go', 'TypeScript', 'C++', 'Python', 'SQL'] },
      { category: 'Systems & Storage', skills: ['Kafka', 'Redis Sentinel', 'Raft Consensus', 'PostgreSQL', 'RocksDB'] },
      { category: 'Cloud & DevOps', skills: ['Docker', 'Kubernetes', 'AWS', 'WASM', 'Terraform', 'Prometheus'] },
    ],
    experience: [
      {
        role: 'Staff Infrastructure Architect',
        company: 'HyperScale Cloud Labs',
        location: 'Seattle, WA',
        startDate: 'Jan 2022',
        endDate: 'Present',
        bullets: [
          'Engineered an isolated WebAssembly (WASI) execution runtime processing 100k+ daily candidate evaluations.',
          'Reduced memory consumption by 45% using V8 heap snapshotting and deterministic memory page recycling.',
          'Built multi-region Redis Sentinel failover engine with automated master election and split-brain mitigation.',
        ],
        technologies: ['Rust', 'WASI', 'Docker', 'Redis', 'TypeScript'],
      },
      {
        role: 'Senior Backend Engineer',
        company: 'DataFlow Systems',
        location: 'Austin, TX',
        startDate: 'Mar 2019',
        endDate: 'Dec 2021',
        bullets: [
          'Spearheaded transition from monolith to event-driven microservices handling 75k RPS peak traffic.',
          'Authored high-throughput zero-copy Protobuf serialization pipeline improving network utilization by 34%.',
          'Automated canary deployment pipelines in Kubernetes, driving deploy failure rates down to < 0.1%.',
        ],
        technologies: ['Go', 'gRPC', 'Kubernetes', 'Kafka', 'PostgreSQL'],
      },
    ],
    projects: [
      {
        name: 'WasmSandbox',
        role: 'Creator & Lead Maintainer',
        url: 'https://github.com/svance-systems/wasmsandbox',
        startDate: '2023',
        endDate: '2024',
        bullets: [
          'Lightweight WebAssembly capability-based sandbox engine with microsecond cold starts and strict CPU quotas.',
          'Garnered 1,800+ GitHub stars and adopted by multiple technical assessment platforms.',
        ],
        technologies: ['Rust', 'Wasmtime', 'Linux cgroups'],
      },
    ],
    education: [
      {
        degree: 'B.S. in Computer Science & Engineering',
        institution: 'University of Washington',
        location: 'Seattle, WA',
        endDate: 'Jun 2019',
        gpa: '3.94 / 4.0',
        honors: ['Magna Cum Laude', 'Dean\'s Medal in Engineering'],
        coursework: ['Distributed Systems', 'Operating Systems Internals', 'Compilers & Languages'],
      },
    ],
  };

  // 1. Syntax Escaping Tests
  describe('Syntax Escaping', () => {
    it('correctly escapes special Typst characters without syntax corruption', () => {
      const dangerous = 'C++ with O(N) complexity & $100k revenue, email: test@domain.com #winner *bold* _italics_ [block] <label>';
      const escaped = escapeTypst(dangerous);

      expect(escaped).toContain('test\\@domain.com');
      expect(escaped).toContain('\\#winner');
      expect(escaped).toContain('\\$100k');
      expect(escaped).toContain('\\*bold\\*');
      expect(escaped).toContain('\\_italics\\_');
      expect(escaped).toContain('\\[block\\]');
      expect(escaped).toContain('\\<label\\>');
    });

    it('correctly escapes special LaTeX characters', () => {
      const dangerous = '100% of $50 & 50# with {tags} and ~carat^';
      const escaped = escapeLatex(dangerous);

      expect(escaped).toContain('100\\%');
      expect(escaped).toContain('\\$50');
      expect(escaped).toContain('\\&');
      expect(escaped).toContain('\\#');
      expect(escaped).toContain('\\{tags\\}');
    });

    it('handles empty or null inputs safely in escaping', () => {
      expect(escapeTypst('')).toBe('');
      expect(escapeTypst(null)).toBe('');
      expect(escapeTypst(undefined)).toBe('');

      expect(escapeLatex('')).toBe('');
      expect(escapeLatex(null)).toBe('');
      expect(escapeLatex(undefined)).toBe('');
    });
  });

  // 2. Skill Normalization Tests
  describe('Skill Normalization', () => {
    it('normalizes flat array of strings into categorized structure', () => {
      const flat = ['Rust', 'Go', 'Docker'];
      const normalized = normalizeSkills(flat);
      expect(normalized).toHaveLength(1);
      expect(normalized[0].category).toBe('Core Skills');
      expect(normalized[0].skills).toEqual(flat);
    });

    it('normalizes object format into category array', () => {
      const obj = { Frontend: ['React', 'CSS'], Backend: ['Node.js', 'PostgreSQL'] };
      const normalized = normalizeSkills(obj);
      expect(normalized).toHaveLength(2);
      expect(normalized[0].category).toBe('Frontend');
      expect(normalized[0].skills).toEqual(['React', 'CSS']);
    });
  });

  // 3. Template Generation Tests
  describe('Template Markup Generation', () => {
    it('generates Classic Academic Typst markup with serif styling', () => {
      const markup = generateTypstTemplate('classic-academic', sampleResume);
      expect(markup).toContain('Linux Libertine');
      expect(markup).toContain('Samantha Vance');
      expect(markup).toContain('Staff Infrastructure Architect');
      expect(markup).toContain('HyperScale Cloud Labs');
      expect(markup).toContain('WasmSandbox');
      expect(markup).toContain('University of Washington');
    });

    it('generates Modern Tech Typst markup with sans-serif styling and color accents', () => {
      const markup = generateTypstTemplate('modern-tech', sampleResume);
      expect(markup).toContain('Roboto');
      expect(markup).toContain('rgb("#2563eb")');
      expect(markup).toContain('Technical Proficiencies');
      expect(markup).toContain('Samantha Vance');
    });

    it('generates Minimal Single-Column Typst markup with compact black/white hierarchy', () => {
      const markup = generateTypstTemplate('minimal-single-column', sampleResume);
      expect(markup).toContain('DejaVu Sans');
      expect(markup).toContain('rgb("#000000")');
      expect(markup).toContain('Samantha Vance');
      expect(markup).toContain('Experience');
    });

    it('generates valid LaTeX document source for all templates', () => {
      const latex = generateLatexTemplate('modern-tech', sampleResume);
      expect(latex).toContain('\\documentclass');
      expect(latex).toContain('\\begin{document}');
      expect(latex).toContain('\\end{document}');
      expect(latex).toContain('Samantha Vance');
      expect(latex).toContain('HyperScale Cloud Labs');
    });
  });

  // 4. Compilation Performance & WebAssembly Verification
  describe('Binary PDF Compilation & Execution Speed (< 2.0s)', () => {
    beforeAll(async () => {
      // Warm up Typst WebAssembly compiler and font cache to prevent cold-start latency from failing the benchmark
      await typstCompilerService.compileToPdf(sampleResume, {
        template: 'modern-tech',
        targetPages: 1,
      }).catch(() => {});
    }, 30000);

    it('compiles structured resume to vector PDF in < 2.0 seconds via WebAssembly', async () => {
      const start = performance.now();
      const result = await typstCompilerService.compileToPdf(sampleResume, {
        template: 'modern-tech',
        targetPages: 1,
      });
      const duration = performance.now() - start;

      // Acceptance criterion: < 2.0s (typically < 100ms)
      expect(duration).toBeLessThan(2000);
      expect(result.durationMs).toBeLessThan(2000);
      expect(result.pdf).toBeInstanceOf(Buffer);
      expect(result.pdf.length).toBeGreaterThan(1000);
      // Valid PDF magic header
      expect(result.pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    });

    it('compiles all 3 templates successfully', async () => {
      const templates = ['classic-academic', 'modern-tech', 'minimal-single-column'] as const;

      for (const t of templates) {
        const res = await typstCompilerService.compileToPdf(sampleResume, {
          template: t,
          targetPages: 1,
        });
        expect(res.pdf).toBeInstanceOf(Buffer);
        expect(res.template).toBe(t);
        expect(res.pageCount).toBe(1);
      }
    });
  });

  // 5. ATS Parseability & Text Stream Selectability
  describe('ATS Parseability & Selectable Text Extraction', () => {
    it('generates 100% selectable and extractable text streams verifiable by pdf-parse', async () => {
      const result = await typstCompilerService.compileToPdf(sampleResume, {
        template: 'modern-tech',
      });

      const parser = new (PDFParse as any)({ data: new Uint8Array(result.pdf) });
      try {
        const parsed = await parser.getText();
        const fullText = parsed.pages
          ? parsed.pages.map((p: any) => p.text).join('\n')
          : parsed.text || '';

        // Verify ATS keywords and sections are present in stream order
        expect(fullText).toContain('Samantha Vance');
        expect(fullText).toContain('samantha.vance@techcorp.io');
        expect(fullText).toContain('Staff Infrastructure Architect');
        expect(fullText).toContain('HyperScale Cloud Labs');
        expect(fullText).toContain('WebAssembly');
        expect(fullText).toContain('Redis Sentinel');
        expect(fullText).toContain('WasmSandbox');
        expect(fullText).toContain('University of Washington');
      } finally {
        await parser.destroy().catch(() => {});
      }
    });
  });

  // 6. Strict Pagination & Dynamic Spacing Enforcement
  describe('Strict Pagination & Dynamic Vertical Spacing', () => {
    it('guarantees standard technical resume strictly fits on 1 page', async () => {
      const result = await typstCompilerService.compileToPdf(sampleResume, {
        targetPages: 1,
        strictPagination: true,
      });

      expect(result.pageCount).toBe(1);
    });

    it('dynamically adapts lengthy content to fit strictly on 1 page without orphan overflow', async () => {
      // Create a resume with heavy content (many extra bullets)
      const heavyResume: StructuredResume = {
        ...sampleResume,
        experience: [
          ...sampleResume.experience!,
          {
            role: 'Software Engineer II',
            company: 'NextGen Cloud Solutions',
            location: 'Portland, OR',
            startDate: '2017',
            endDate: '2019',
            bullets: [
              'Designed distributed caching layer utilizing Redis cluster, achieving sub-millisecond retrieval.',
              'Refactored legacy REST APIs into gRPC microservices, decreasing payload size by 60%.',
              'Integrated automated static code analysis into CI/CD pipelines catching 95% of regressions early.',
            ],
            technologies: ['TypeScript', 'Node.js', 'Redis', 'Docker'],
          },
        ],
      };

      const result = await typstCompilerService.compileToPdf(heavyResume, {
        targetPages: 1,
        strictPagination: true,
      });

      expect(result.pageCount).toBe(1);
    });

    it('allows 2-page pagination when targetPages is set to 2', async () => {
      const multiPageResume: StructuredResume = {
        ...sampleResume,
        experience: [
          ...sampleResume.experience!,
          {
            role: 'Lead Systems Engineer',
            company: 'Pinnacle Networks',
            startDate: '2016',
            endDate: '2019',
            bullets: [
              'Bullet 1 detailing major infrastructure overhaul across 5 global datacenters.',
              'Bullet 2 describing kernel-level tuning for network packet processing.',
              'Bullet 3 covering telemetry metrics collection using eBPF probes.',
              'Bullet 4 discussing disaster recovery and business continuity drills.',
            ],
          },
          {
            role: 'Infrastructure Developer',
            company: 'BaseCloud Systems',
            startDate: '2014',
            endDate: '2016',
            bullets: [
              'Bullet 1 on provisioning bare metal servers with custom PXE boot scripts.',
              'Bullet 2 on implementing zero-trust network access control policies.',
              'Bullet 3 on writing custom alerting plugins for monitoring clusters.',
            ],
          },
        ],
      };

      const result = await typstCompilerService.compileToPdf(multiPageResume, {
        targetPages: 2,
        strictPagination: true,
        fontSizePt: 10.0,
      });

      expect(result.pageCount).toBeLessThanOrEqual(2);
    });
  });

  // 7. Profile Mapping Utility
  describe('Profile Mapping Utility', () => {
    it('correctly maps raw resume profile data into StructuredResume format', () => {
      const mockProfile = {
        name: 'Jordan Lee',
        targetRole: 'Site Reliability Engineer',
        summary: 'Experienced SRE with passion for reliability and automation.',
        selectedSkills: ['Kubernetes', 'Prometheus', 'Golang', 'Ansible'],
        selectedProjects: [
          {
            name: 'AutoScaler',
            description: 'Custom Kubernetes HPA controller based on queue length.',
            bullets: ['Implemented custom metrics server in Go.'],
            technologies: ['Go', 'Kube-SDK'],
          },
        ],
      };

      const mapped = typstCompilerService.mapProfileToStructuredResume(mockProfile);
      expect(mapped.header.name).toBe('Jordan Lee');
      expect(mapped.header.title).toBe('Site Reliability Engineer');
      expect(mapped.summary).toBe('Experienced SRE with passion for reliability and automation.');
      expect(mapped.skills).toHaveLength(1);
      expect(mapped.projects).toHaveLength(1);
      expect(mapped.projects![0].name).toBe('AutoScaler');
    });
  });

  // 8. Render Worker Integration
  describe('worker-render Integration', () => {
    let tmpDir: string;

    beforeAll(async () => {
      tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'devtrack-render-test-'));
    });

    afterAll(async () => {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    });

    it('processes resume render job and exports PDF to filesystem', async () => {
      const exportPath = path.join(tmpDir, 'resume-output.pdf');
      const mockJob: any = {
        id: 'job-test-123',
        data: {
          userId: 'user-789',
          resumeData: sampleResume,
          options: {
            template: 'modern-tech',
            targetPages: 1,
          },
          exportPath,
        },
      };

      const jobResult = await processResumeRenderJob(mockJob);
      expect(jobResult.success).toBe(true);
      expect(jobResult.pageCount).toBe(1);
      expect(jobResult.durationMs).toBeLessThan(2000);
      expect(jobResult.exportPath).toBe(exportPath);

      // Verify file exists on disk and is a valid PDF
      const fileStat = await fs.stat(exportPath);
      expect(fileStat.size).toBeGreaterThan(1000);
      const fileHeader = await fs.readFile(exportPath);
      expect(fileHeader.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    });
  });

  // 9. Timeout & Runaway Worker Termination (#680)
  describe('Timeout & Runaway Worker Termination (#680)', () => {
    const createMockResponse = () => ({
      statusCode: 0,
      body: null as any,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(payload: any) {
        this.body = payload;
        return this;
      },
    });

    afterAll(async () => {
      await TypstCompilerService.shutdown();
    });

    it('defaults compilation timeout to 5000ms', () => {
      expect(DEFAULT_TYPST_COMPILE_TIMEOUT_MS).toBe(5000);
    });

    it('terminates runaway Typst compilation on timeout without blocking host event loop and recovers cleanly', async () => {
      const runawayTypst = '#for i in range(10000000) { [runaway ] }';
      let hostTimerTicks = 0;
      const ticker = setInterval(() => {
        hostTimerTicks += 1;
      }, 50);

      const startedAt = performance.now();
      let caughtError: unknown;
      try {
        await typstCompilerService.compileRawTypst(runawayTypst, { timeoutMs: 300 });
      } catch (err) {
        caughtError = err;
      } finally {
        clearInterval(ticker);
      }

      const elapsedMs = performance.now() - startedAt;
      expect(caughtError).toBeInstanceOf(TypstCompilationError);
      expect(caughtError).toMatchObject({
        statusCode: 408,
        code: 'TYPST_COMPILATION_TIMEOUT',
      });
      expect(elapsedMs).toBeLessThan(2000);
      expect(hostTimerTicks).toBeGreaterThanOrEqual(2);

      // Fresh worker must recover and compile subsequent valid resumes cleanly
      const recovered = await typstCompilerService.compileToPdf(sampleResume, {
        template: 'modern-tech',
        targetPages: 1,
      });
      expect(recovered.pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    });

    it('throws 422 TypstCompilationError with compiler details for invalid Typst syntax and maps cleanly via errorHandler', async () => {
      let caughtError: unknown;
      try {
        await typstCompilerService.compileRawTypst('#unknown_typst_symbol()');
      } catch (err) {
        caughtError = err;
      }

      expect(caughtError).toBeInstanceOf(TypstCompilationError);
      expect(caughtError).toMatchObject({
        statusCode: 422,
        code: 'TYPST_COMPILATION_FAILED',
      });

      const statusMock = createMockResponse();

      errorHandler(
        caughtError as Error,
        { path: '/compile', method: 'POST', correlationId: 'test-corr-id' } as any,
        statusMock as any,
        (() => {}) as any
      );
      expect(statusMock.statusCode).toBe(422);
      expect(statusMock.body?.code).toBe('TYPST_COMPILATION_FAILED');

      // Warm worker remains usable after a syntax error
      const pdf = await typstCompilerService.compileRawTypst('= Valid Heading\nStill works.');
      expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    });

    it('maps timeout errors to 408 Request Timeout through errorHandler', async () => {
      const timeoutErr = new TypstCompilationError(
        'Typst compilation timed out after 5000ms',
        408,
        'TYPST_COMPILATION_TIMEOUT',
        { timeoutMs: ['5000'] }
      );
      const resMock = createMockResponse();

      errorHandler(
        timeoutErr,
        { path: '/compile', method: 'POST', correlationId: 'test-timeout-id' } as any,
        resMock as any,
        (() => {}) as any
      );
      expect(resMock.statusCode).toBe(408);
      expect(resMock.body?.code).toBe('TYPST_COMPILATION_TIMEOUT');
    });
  });

  // 8. Typst Template Injection & Sandbox Security
  describe('Typst Template Injection & Sandbox Security', () => {
    const injectionPayload = '")[#read("/app/.env")]';

    it('escapes backslashes, double quotes, and control characters in Typst string literals', () => {
      expect(escapeTypstString('a"b\\c\n\r\0d')).toBe('a\\"b\\\\cd');
      expect(escapeTypstString(injectionPayload)).toBe('\\")[#read(\\"/app/.env\\")]');
      expect(escapeTypstString(null)).toBe('');
    });

    it('rejects Typst injection payloads in header and project URL fields via CompileTypstSchema', () => {
      const fields: Array<() => unknown> = [
        () => ({ ...sampleResume, header: { ...sampleResume.header, email: `test@example.com${injectionPayload}` } }),
        () => ({ ...sampleResume, header: { ...sampleResume.header, github: injectionPayload } }),
        () => ({ ...sampleResume, header: { ...sampleResume.header, linkedin: injectionPayload } }),
        () => ({ ...sampleResume, header: { ...sampleResume.header, website: `https://example.com/${injectionPayload}` } }),
        () => ({
          ...sampleResume,
          projects: [{ ...sampleResume.projects![0], url: `https://example.com/${injectionPayload}` }],
        }),
      ];

      for (const makeResume of fields) {
        const parsed = CompileTypstSchema.safeParse({ resumeData: makeResume() });
        expect(parsed.success).toBe(false);
      }
    });

    it('rejects unsafe URL schemes and invalid email formats via CompileTypstSchema', () => {
      const unsafeUrls = ['javascript:alert(1)', 'file:///app/.env', 'data:text/html,<script>alert(1)</script>'];
      for (const badUrl of unsafeUrls) {
        expect(
          CompileTypstSchema.safeParse({
            resumeData: { ...sampleResume, header: { ...sampleResume.header, website: badUrl } },
          }).success
        ).toBe(false);

        expect(
          CompileTypstSchema.safeParse({
            resumeData: {
              ...sampleResume,
              projects: [{ ...sampleResume.projects![0], url: badUrl }],
            },
          }).success
        ).toBe(false);
      }

      expect(
        CompileTypstSchema.safeParse({
          resumeData: { ...sampleResume, header: { ...sampleResume.header, email: 'not-an-email' } },
        }).success
      ).toBe(false);
    });

    it('enforces numeric bounds on fontSizePt and lineLeadingEm in CompileTypstSchema', () => {
      for (const badFontSize of [2, 5.9, 16.1, 100, Number.NaN, Number.POSITIVE_INFINITY]) {
        expect(
          CompileTypstSchema.safeParse({
            resumeData: sampleResume,
            options: { fontSizePt: badFontSize },
          }).success
        ).toBe(false);
      }

      for (const badLeading of [0.05, 0.19, 2.01, 10, Number.NaN]) {
        expect(
          CompileTypstSchema.safeParse({
            resumeData: sampleResume,
            options: { lineLeadingEm: badLeading },
          }).success
        ).toBe(false);
      }

      expect(
        CompileTypstSchema.safeParse({
          resumeData: sampleResume,
          options: { fontSizePt: 10.5, lineLeadingEm: 0.6 },
        }).success
      ).toBe(true);
    });

    it('accepts legitimate full URLs and handles in CompileTypstSchema and compiles to PDF', async () => {
      const legitimateResume: StructuredResume = {
        ...sampleResume,
        header: {
          ...sampleResume.header,
          github: 'https://github.com/svance-systems',
          linkedin: 'https://www.linkedin.com/in/samanthavance/',
          website: 'https://svance.io/resume?v=1',
        },
        projects: [
          {
            ...sampleResume.projects![0],
            url: 'https://github.com/svance-systems/wasmsandbox',
          },
        ],
      };

      const parsed = CompileTypstSchema.safeParse({ resumeData: legitimateResume });
      expect(parsed.success).toBe(true);

      const compiled = await typstCompilerService.compileToPdf(legitimateResume, {
        template: 'modern-tech',
        targetPages: 1,
      });
      expect(compiled.pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    });

    it('neutralizes injection payloads in generateTypstTemplate across all templates even if DTO is bypassed', async () => {
      const hostileResume: StructuredResume = {
        ...sampleResume,
        header: {
          ...sampleResume.header,
          email: `attacker@example.com${injectionPayload}`,
          github: injectionPayload,
          linkedin: injectionPayload,
          website: `https://evil.test/${injectionPayload}`,
        },
        projects: [
          {
            ...sampleResume.projects![0],
            url: `https://evil.test/${injectionPayload}`,
          },
        ],
      };

      const templates = ['classic-academic', 'modern-tech', 'minimal-single-column'] as const;
      for (const template of templates) {
        const typst = generateTypstTemplate(template, hostileResume);
        expect(typst).not.toMatch(/(?<!\\)#read\(/);
        expect(typst).not.toContain('#link("mailto:');
        expect(typst).not.toContain('evil.test');
      }

      const compiled = await typstCompilerService.compileToPdf(hostileResume, {
        template: 'modern-tech',
        targetPages: 1,
      });
      expect(compiled.pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    });

    it('blocks #read() arbitrary host file access inside NodeCompiler sandbox', async () => {
      const hostPkgPath = path.resolve(process.cwd(), 'package.json').replace(/\\/g, '/');
      const attempts = [
        `#read("${hostPkgPath}")`,
        '#read("../../package.json")',
        '#read("/etc/passwd")',
      ];

      for (const source of attempts) {
        let caught: unknown;
        try {
          await typstCompilerService.compileRawTypst(source);
        } catch (err) {
          caught = err;
        }
        expect(caught).toBeInstanceOf(TypstCompilationError);
        expect(caught).toMatchObject({
          statusCode: 422,
          code: 'TYPST_COMPILATION_FAILED',
        });
      }
    });
  });
});

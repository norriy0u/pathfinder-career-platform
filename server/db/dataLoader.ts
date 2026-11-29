import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AssessmentItem, CuratedRole, FreeResource } from '../../shared/types.js';
import type { CuratedPortalSeed } from '../domain/opportunityService.js';
import type { RawProjectTemplate, ResearchSourceItem } from '../domain/gapEngine.js';

const requireJson = createRequire(import.meta.url);
const DATA_DIR_REL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data');

function loadDataJson<T>(fileName: string, requireFn: () => T): T {
  try {
    return requireFn();
  } catch {
    const candidates = [
      path.resolve(process.cwd(), 'data', fileName),
      path.join(DATA_DIR_REL, fileName),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return JSON.parse(fs.readFileSync(candidate, 'utf8')) as T;
      }
    }
    throw new Error(`Unable to locate curated data file: ${fileName}`);
  }
}

export interface SamplePersonaBundle {
  advancePersona: {
    email: string;
    fullName: string;
    journeyMode: 'advance';
    stageLabel: string;
    location: string;
    bio: string;
    hobbies: string[];
    interests: string[];
    learningPreferences: string[];
    weeklyHours: number;
    budgetPreference: 'free_only' | 'low_cost' | 'flexible';
    timelineWeeks: number;
    constraints: string;
    longTermGoal: string;
    education: {
      level: string;
      degree: string;
      institution: string;
      yearLabel: string;
      stream: string;
      coursework: string[];
    }[];
    skills: {
      name: string;
      category: 'technical' | 'non_technical' | 'domain';
      level: 'beginner' | 'intermediate' | 'advanced';
      evidenceStatus: 'not_assessed' | 'self_reported' | 'inferred' | 'assessed' | 'demonstrated' | 'project_supported';
      source: string;
      confidence: number;
    }[];
    sampleTargetGoal: {
      roleId: string;
      roleTitle: string;
      companyName: string;
      industry: string;
      rawJdText: string;
    };
  };
  discoverPersona: {
    email: string;
    fullName: string;
    journeyMode: 'discover';
    stageLabel: string;
    location: string;
    bio: string;
    hobbies: string[];
    interests: string[];
    learningPreferences: string[];
    weeklyHours: number;
    budgetPreference: 'free_only' | 'low_cost' | 'flexible';
    timelineWeeks: number;
    constraints: string;
    longTermGoal: string;
  };
}

let cachedBundle: {
  roles: CuratedRole[];
  resources: FreeResource[];
  assessmentItems: AssessmentItem[];
  projectTemplates: RawProjectTemplate[];
  researchSources: ResearchSourceItem[];
  opportunityPortals: CuratedPortalSeed[];
  samplePersonas: SamplePersonaBundle;
} | null = null;

export function getCuratedData() {
  if (!cachedBundle) {
    cachedBundle = {
      roles: loadDataJson<CuratedRole[]>('roles.json', () => requireJson('../../data/roles.json') as CuratedRole[]),
      resources: loadDataJson<FreeResource[]>('resources.json', () => requireJson('../../data/resources.json') as FreeResource[]),
      assessmentItems: loadDataJson<AssessmentItem[]>('assessment_banks.json', () => requireJson('../../data/assessment_banks.json') as AssessmentItem[]),
      projectTemplates: loadDataJson<RawProjectTemplate[]>('project_templates.json', () => requireJson('../../data/project_templates.json') as RawProjectTemplate[]),
      researchSources: loadDataJson<ResearchSourceItem[]>('research_sources.json', () => requireJson('../../data/research_sources.json') as ResearchSourceItem[]),
      opportunityPortals: loadDataJson<CuratedPortalSeed[]>('opportunity_portals.json', () => requireJson('../../data/opportunity_portals.json') as CuratedPortalSeed[]),
      samplePersonas: loadDataJson<SamplePersonaBundle>('sample_persona.json', () => requireJson('../../data/sample_persona.json') as SamplePersonaBundle),
    };
  }
  return cachedBundle;
}

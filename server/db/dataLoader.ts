import fs from 'node:fs';
import path from 'node:path';
import type { AssessmentItem, CuratedRole, FreeResource } from '../../shared/types.js';
import type { CuratedPortalSeed } from '../domain/opportunityService.js';
import type { RawProjectTemplate, ResearchSourceItem } from '../domain/gapEngine.js';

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

function readJson<T>(relativePath: string): T {
  const full = path.resolve(process.cwd(), relativePath);
  return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
}

export function getCuratedData() {
  if (!cachedBundle) {
    cachedBundle = {
      roles: readJson<CuratedRole[]>('data/roles.json'),
      resources: readJson<FreeResource[]>('data/resources.json'),
      assessmentItems: readJson<AssessmentItem[]>('data/assessment_banks.json'),
      projectTemplates: readJson<RawProjectTemplate[]>('data/project_templates.json'),
      researchSources: readJson<ResearchSourceItem[]>('data/research_sources.json'),
      opportunityPortals: readJson<CuratedPortalSeed[]>('data/opportunity_portals.json'),
      samplePersonas: readJson<SamplePersonaBundle>('data/sample_persona.json'),
    };
  }
  return cachedBundle;
}

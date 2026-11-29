import rolesData from '../../data/roles.json' with { type: 'json' };
import resourcesData from '../../data/resources.json' with { type: 'json' };
import assessmentItemsData from '../../data/assessment_banks.json' with { type: 'json' };
import projectTemplatesData from '../../data/project_templates.json' with { type: 'json' };
import researchSourcesData from '../../data/research_sources.json' with { type: 'json' };
import opportunityPortalsData from '../../data/opportunity_portals.json' with { type: 'json' };
import samplePersonasData from '../../data/sample_persona.json' with { type: 'json' };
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

export function getCuratedData() {
  if (!cachedBundle) {
    cachedBundle = {
      roles: rolesData as unknown as CuratedRole[],
      resources: resourcesData as unknown as FreeResource[],
      assessmentItems: assessmentItemsData as unknown as AssessmentItem[],
      projectTemplates: projectTemplatesData as unknown as RawProjectTemplate[],
      researchSources: researchSourcesData as unknown as ResearchSourceItem[],
      opportunityPortals: opportunityPortalsData as unknown as CuratedPortalSeed[],
      samplePersonas: samplePersonasData as unknown as SamplePersonaBundle,
    };
  }
  return cachedBundle;
}

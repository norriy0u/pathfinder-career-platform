import { z } from 'zod';

export const SkillLevelZ = z.enum(['beginner', 'intermediate', 'advanced']);
export const ImportanceZ = z.enum(['essential', 'desirable']);

export const JDExtractionAISchema = z.object({
  roleTitle: z.string().min(2).max(120),
  companyName: z.string().max(120).optional().default(''),
  domain: z.string().min(2).max(80),
  experienceLevel: z.string().min(2).max(80),
  responsibilities: z
    .array(
      z.object({
        text: z.string().min(5).max(300),
        sourceQuote: z.string().min(3).max(240),
      }),
    )
    .min(1)
    .max(12),
  requirements: z
    .array(
      z.object({
        skillName: z.string().min(1).max(80),
        category: z.enum(['technical', 'non_technical', 'domain', 'tool', 'qualification']),
        importance: ImportanceZ,
        importanceReason: z.string().min(4).max(200),
        targetLevel: SkillLevelZ,
        sourceQuote: z.string().min(3).max(240),
      }),
    )
    .min(2)
    .max(18),
  toolsAndTech: z.array(z.string().max(60)).max(20),
  qualifications: z.array(z.string().max(180)).max(8),
  softSkills: z.array(z.string().max(80)).max(10),
  companySpecificAvailable: z.boolean(),
  companyEvidenceNote: z.string().min(10).max(320),
});

export const ProjectAdaptationAISchema = z.object({
  projects: z
    .array(
      z.object({
        title: z.string().min(4).max(140),
        problemStatement: z.string().min(15).max(400),
        whyItMatters: z.string().min(15).max(350),
        targetRequirementsDemonstrated: z.array(z.string().max(80)).min(1).max(8),
        roleRelevance: z.string().min(10).max(320),
        companyRelevanceNote: z.string().min(10).max(320),
        skillsDeveloped: z.array(z.string().max(80)).min(1).max(8),
        tools: z.array(z.string().max(60)).min(1).max(8),
        deliverable: z.string().min(10).max(300),
        portfolioPresentationGuide: z.string().min(10).max(300),
        difficulty: SkillLevelZ,
        variants: z.object({
          beginner: z.string().min(10).max(240),
          intermediate: z.string().min(10).max(240),
          advanced: z.string().min(10).max(240),
        }),
        estimatedHours: z.number().int().min(2).max(40),
      }),
    )
    .min(1)
    .max(4),
});

export const RoadmapEnrichmentAISchema = z.object({
  taskUpdates: z
    .array(
      z.object({
        taskId: z.string().min(1),
        whyThisTask: z.string().min(10).max(280),
        practicalExercise: z.string().min(10).max(280),
      }),
    )
    .min(1)
    .max(25),
});

export const InterviewFeedbackAISchema = z.object({
  strengths: z.array(z.string().min(4).max(240)).min(1).max(5),
  missingPoints: z.array(z.string().min(4).max(240)).min(1).max(5),
  improvedStructureTip: z.string().min(10).max(350),
});

export const PortfolioPolishAISchema = z.object({
  polishedSummary: z.string().min(20).max(700),
  roleRelevanceStatement: z.string().min(15).max(350),
  honestyCheckNote: z.string().min(10).max(240),
});

export const DiscoverAIEnrichmentSchema = z.object({
  careerFamilies: z
    .array(
      z.object({
        name: z.string().min(3).max(90),
        whyFits: z.string().min(15).max(320),
        matchingSignals: z.array(z.string().max(120)).min(1).max(5),
      }),
    )
    .min(1)
    .max(4),
  inferredSkills: z
    .array(
      z.object({
        skillName: z.string().min(2).max(80),
        derivedFromHobbyOrActivity: z.string().min(2).max(120),
        rationale: z.string().min(10).max(240),
        suggestedCategory: z.enum(['technical', 'non_technical', 'domain']),
      }),
    )
    .max(8),
  roleRationales: z
    .array(
      z.object({
        roleId: z.string().min(2),
        whyItMayFit: z.string().min(15).max(320),
        supportingUserInputs: z.array(z.string().max(120)).min(1).max(5),
        whatRemainsUncertain: z.array(z.string().max(160)).min(1).max(4),
      }),
    )
    .min(1)
    .max(6),
});

export const ChatResponseAISchema = z.object({
  reply: z.string().min(5).max(2000),
  referencedContextFields: z.array(z.string().max(80)).max(8),
  missingInfoRequest: z.string().max(240).optional(),
});

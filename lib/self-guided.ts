import { makeRoadmap, PRESET_DAYS } from "./roadmap";
import { inferRoleFamily, roleFamilyDetails } from "./role-families";
import { rolePracticeSamples } from "./role-practice";
import type { PrepWorkspace, Profile, Question, StudyDay } from "./types";

/** Convert a sample prompt and checklist into the question format used by the workspace practice tools. */
function practiceQuestion(id: string, topic: string, prompt: string, checks: string[],
  category: Question["category"] = "technical", format: Question["format"] = "short"): Question {
  return {
    id, topic, category, format, difficulty: "Foundation", question: prompt, scenario: "",
    answer: checks.join(" "), signals: checks, followUps: ["How would you tell whether your approach worked?"],
    why: "Use the checklist to review the evidence, decisions, and outcomes in your answer.",
    confidence: "role-aligned practice", estimatedMinutes: 4,
  };
}

/** Build a local plan from the role, skills, and practice preferences, with explicit self-guided provenance. */
export function makeSelfGuidedWorkspace(input: Profile): PrepWorkspace {
  const profile = { ...input, company: input.company.trim(), role: input.role.trim() };
  const family = roleFamilyDetails(profile.roleFamily || inferRoleFamily(profile.role));
  const sample = rolePracticeSamples[family.id];
  const preferences = { technical: true, behavioral: true, spokenMock: true, panelQuestions: true, ...profile.preferences };
  const skills = [...new Map([...profile.stack, ...family.topics].map((skill) => [skill.toLowerCase(), skill])).values()].slice(0, 6);
  const questions: Question[] = [];
  if (preferences.technical) {
    if (profile.questionStyle !== "short") {
      questions.push(practiceQuestion("self-guided-scenario", family.topics[0], sample.prompt, sample.checks, "technical", "scenario"));
    }
    for (const [index, skill] of skills.entries()) {
      const scenario = profile.questionStyle === "scenario";
      const prompt = scenario
        ? `Imagine your team asks you to improve a workflow involving ${skill}. What would you clarify, what would you try first, and how would you measure the result?`
        : `How would you use ${skill} in a ${profile.role} role? Explain one trade-off and give a concrete example.`;
      questions.push(practiceQuestion(`self-guided-skill-${index}`, skill, prompt,
        ["Define the problem and the constraints.", "Explain the approach and why you chose it.", "Describe how you would validate the result."],
        "technical", scenario ? "scenario" : "short"));
    }
  }
  if (preferences.behavioral || preferences.spokenMock) {
    questions.push(practiceQuestion("self-guided-story", "Handling change", rolePracticeSamples.custom.prompt,
      rolePracticeSamples.custom.checks, "behavioral", "scenario"));
  }

  const studyPlan: StudyDay[] = [
    {
      day: 1, title: "Understand the role", focus: profile.role,
      tasks: [
        profile.jobDescription.trim() ? "Mark the three most important requirements in your job description" : "Find the job listing and identify three day-to-day responsibilities",
        ...skills.slice(0, 3).map((skill) => `Prepare a concrete example involving ${skill}`),
      ],
    },
    {
      day: 2, title: "Rehearse your examples", focus: "Interview practice",
      tasks: [
        profile.background.trim() ? "Choose two accomplishments from your résumé and rehearse what you personally contributed" : "Write one true example of a challenge you handled and the outcome",
        ...(preferences.spokenMock ? ["Time a spoken answer and remove details that do not support your point"] : []),
        ...(preferences.panelQuestions ? ["Write questions about expectations and current priorities"] : []),
      ],
    },
  ];
  const now = new Date().toISOString();
  const workspace: PrepWorkspace = {
    id: crypto.randomUUID(), profile, createdAt: now, updatedAt: now,
    completed: {}, bookmarks: {}, answers: {}, feedbacks: {},
    research: {
      narrative: "This workspace uses the role, skills and preferences you provided. Company research has not been run.",
      searchedAt: now, searchPerformed: false, sources: [], verification: "self-guided",
    },
    data: {
      overview: `A self-guided ${profile.role} interview plan for ${profile.company}, based on your role and priorities.`,
      keyFindings: [], techSignals: [], culturalSignals: [],
      unknowns: ["Employer interview questions and hiring practices have not been verified."],
      questions, quiz: [],
      askInterviewer: preferences.panelQuestions ? [{
        id: "self-guided-panel", theme: "Success in the role",
        question: `What would success look like in the first 90 days as a ${profile.role}?`,
        why: "Learn how the team defines the role's priorities.", followUp: "Which of those priorities is most urgent today?",
      }] : [],
      studyPlan,
    },
  };
  // Schedule against UTC calendar days and use the seven-day default when the interview date is missing.
  const untilInterview = Math.ceil((Date.parse(profile.interviewDate) - Date.parse(now.slice(0, 10))) / 86_400_000);
  const days = Number.isFinite(untilInterview) ? Math.max(1, Math.min(30, untilInterview)) : 7;
  const plan = makeRoadmap(workspace, days, profile.interviewStyle, PRESET_DAYS.some((day) => day === days) ? "recommended" : "custom");
  return { ...workspace, activeRoadmapId: plan.id, roadmaps: { [plan.id]: plan } };
}

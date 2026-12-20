import type { CommunityRoadmap } from "../types/courseit";
import { todayDateKey } from "../utils/courseitHelpers";

const AI_AGENTS_THUMB = "/src/assets/images/ai_agents_thumb_1797755602006.jpg";
const AI_OPTIMISM_THUMB = "/src/assets/images/ai_optimism_thumb_1797755602769.jpg";

export function getCommunityRoadmaps(): CommunityRoadmap[] {
  const today = todayDateKey();

  return [
    {
      id: "rm-prompt-to-prod",
      title: "Prompt Engineering to Production Eval",
      category: "Applied AI",
      level: "Beginner",
      estimatedDays: 2,
      summary: "Master structured prompts, JSON outputs, golden eval sets, and safety guardrails in 4 concise sessions.",
      learnerCount: "12.4K learners",
      course: {
        id: "template-prompt-eval",
        courseTitle: "Prompt Engineering to Production Eval",
        creatorName: "CourseIt Community",
        subscriberLabel: "Curated track",
        videoId: "",
        thumbnailUrl: AI_AGENTS_THUMB,
        totalDurationSec: 1800,
        pacingMinutes: 30,
        level: "Beginner",
        sourceLabel: "Curated course",
        createdAt: today,
        updatedAt: today,
        lessons: [
          {
            id: "pe-1",
            dayNumber: 1,
            order: 1,
            title: "Clear System Roles & Output Contracts",
            summary: "Design unambiguous role definitions and strict JSON output schemas for reliable downstream parsing.",
            startSec: 0,
            endSec: 450,
            durationLabel: "8m",
            thumbnailUrl: AI_AGENTS_THUMB,
            keyTakeaways: [
              "State role, audience, constraints, and forbidden behavior explicitly.",
              "Prefer structured JSON schemas when code consumes the output.",
            ],
            studyNotes: {
              en: {
                summary: "Clear prompts act like API contracts: specify role, boundaries, and exact output format so results stay repeatable.",
                takeaways: [
                  "Separate system rules from untrusted user text.",
                  "Include 1–2 crisp examples when formatting matters.",
                ],
                glossary: [{ term: "Output Contract", definition: "Strict JSON or template format guaranteed for downstream code." }],
                actionable: "Rewrite one vague prompt with explicit Role, Rules, and JSON Format sections.",
              },
              te: {
                summary: "స్పష్టమైన ప్రాంప్ట్ API కాంట్రాక్ట్ లాంటిది: పాత్ర, నియమాలు మరియు ఖచ్చితమైన అవుట్‌పుట్ ఫార్మాట్ చెప్పాలి.",
                takeaways: ["సిస్టమ్ నియమాలను యూజర్ టెక్స్ట్ నుండి వేరు చేయండి.", "ఫార్మాట్ ముఖ్యమైనప్పుడు 1-2 ఉదాహరణలు ఇవ్వండి."],
                glossary: [{ term: "Output Contract", definition: "కోడ్ చదవడానికి అనువైన ఖచ్చితమైన JSON ఫార్మాట్." }],
                actionable: "మీ ఒక పాత ప్రాంప్ట్‌లో పాత్ర, నియమాలు, ఫార్మాట్ విభాగాలను జతచేయండి.",
              },
              hi: {
                summary: "साफ प्रॉम्प्ट API कॉन्ट्रैक्ट जैसा होता है—भूमिका, सीमाएं और सटीक आउटपुट फॉर्मेट स्पष्ट लिखें।",
                takeaways: ["सिस्टम नियमों को यूज़र इनपुट से अलग रखें।", "जहाँ फॉर्मेट अहम हो वहाँ 1–2 उदाहरण दें।"],
                glossary: [{ term: "Output Contract", definition: "कोड के लिए तय सटीक JSON फॉर्मेट।" }],
                actionable: "अपने किसी एक सामान्य प्रॉम्प्ट को Role, Rules और JSON में बदलें।",
              },
            },
            glossary: [{ term: "Output Contract", definition: "Strict JSON or template format guaranteed for downstream code." }],
            captions: [
              { startSec: 0, endSec: 225, text: "Great prompts behave like clear engineering contracts rather than magic spells." },
              { startSec: 225, endSec: 450, text: "Pin down role, constraints, and JSON output fields before tuning wording." },
            ],
            quizQuestions: [
              {
                id: "pe-1-q1",
                question: "Why enforce a JSON output contract?",
                options: ["To make code parsing deterministic", "To increase typos", "To hide rules", "To disable testing"],
                correctIndex: 0,
                explanation: "Schemas guarantee reliable field names and types.",
                timestampSec: 120,
              },
            ],
            flashcards: [
              {
                id: "pe-1-fc1",
                front: "What 3 blocks turn a vague prompt into a strong one?",
                back: "Role, explicit rules/constraints, and output format contract.",
                intervalDays: 0,
                easeFactor: 2.5,
                repetitions: 0,
                nextReviewDate: today,
              },
            ],
            feynmanPrompt: "Explain why separating system rules from user text prevents hijacking.",
            completed: false,
          },
          {
            id: "pe-2",
            dayNumber: 2,
            order: 2,
            title: "Golden Evaluation Sets & Regression Checks",
            summary: "Build a 20-case benchmark to catch silent regressions whenever prompts or models evolve.",
            startSec: 450,
            endSec: 900,
            durationLabel: "8m",
            thumbnailUrl: AI_AGENTS_THUMB,
            keyTakeaways: [
              "Curate real edge cases from user feedback.",
              "Run evals before every prompt or model upgrade.",
            ],
            studyNotes: {
              en: {
                summary: "Evaluation turns prompt tuning from guesswork into measurable engineering.",
                takeaways: ["Keep 20 diverse tricky examples.", "Track grounding separately from tone."],
                glossary: [{ term: "Regression", definition: "An unexpected quality drop on previously working inputs." }],
                actionable: "Collect 5 real edge cases and define pass/fail checks for each.",
              },
              te: {
                summary: "ఇవాల్యుయేషన్ వల్ల ప్రాంప్ట్ మెరుగుదల అంచనాల నుండి ఖచ్చితమైన ఇంజనీరింగ్‌గా మారుతుంది.",
                takeaways: ["20 క్లిష్టమైన ఉదాహరణలను సిద్ధంగా ఉంచండి.", "గ్రౌండింగ్‌ను శైలి నుండి వేరుగా కొలవండి."],
                glossary: [{ term: "Regression", definition: "ముందు సరిగ్గా పనిచేసిన అంశంపై కొత్తగా వచ్చే తప్పు." }],
                actionable: "5 ఎడ్జ్-కేస్ ఉదాహరణలు రాసి పాస్/ఫెయిల్ నియమాలు పెట్టండి.",
              },
              hi: {
                summary: "मूल्यांकन (eval) प्रॉम्प्ट सुधार को अंदाज़े से निकालकर मापने योग्य इंजीनियरिंग बनाता है।",
                takeaways: ["20 विविध कठिन उदाहरणों का सेट रखें।", "तथ्यात्मकता और शैली को अलग मापें।"],
                glossary: [{ term: "Regression", definition: "पहले सही काम कर रहे केस पर आई अचानक गिरावट।" }],
                actionable: "5 कठिन केस चुनकर हर एक के लिए पास/फेल नियम लिखें।",
              },
            },
            glossary: [{ term: "Regression", definition: "An unexpected quality drop on previously working inputs." }],
            captions: [
              { startSec: 450, endSec: 675, text: "A 20-case golden set catches silent regressions before users notice them." },
              { startSec: 675, endSec: 900, text: "Turn every real failure trace into your next permanent benchmark example." },
            ],
            quizQuestions: [
              {
                id: "pe-2-q1",
                question: "What causes silent regressions?",
                options: ["Updating prompts/models without running repeatable evals", "Writing clear tests", "Saving backups", "Checking citations"],
                correctIndex: 0,
                explanation: "Without evals, fixing one case can quietly break another.",
                timestampSec: 540,
              },
            ],
            flashcards: [
              {
                id: "pe-2-fc1",
                front: "What is a regression in AI apps?",
                back: "A case that previously worked properly but degrades after a prompt or model change.",
                intervalDays: 0,
                easeFactor: 2.5,
                repetitions: 0,
                nextReviewDate: today,
              },
            ],
            feynmanPrompt: "Explain why 20 targeted test cases beat checking 2 happy-path examples.",
            completed: false,
          },
        ],
      },
    },
    {
      id: "rm-voice-ux",
      title: "Voice-First Learning & Active Recall Blueprint",
      category: "Learning Science",
      level: "Beginner",
      estimatedDays: 1,
      summary: "Combine spaced repetition, Feynman teach-backs, and hands-free voice review for faster mastery.",
      learnerCount: "8.9K learners",
      course: {
        id: "template-voice-recall",
        courseTitle: "Voice-First Learning & Active Recall Blueprint",
        creatorName: "CourseIt Community",
        subscriberLabel: "Curated track",
        videoId: "",
        thumbnailUrl: AI_OPTIMISM_THUMB,
        totalDurationSec: 960,
        pacingMinutes: 30,
        level: "Beginner",
        sourceLabel: "Curated course",
        createdAt: today,
        updatedAt: today,
        lessons: [
          {
            id: "vr-1",
            dayNumber: 1,
            order: 1,
            title: "Spaced Repetition & The Feynman Loop",
            summary: "Why teaching a concept out loud in 60 seconds exposes hidden gaps faster than re-reading notes.",
            startSec: 0,
            endSec: 480,
            durationLabel: "8m",
            thumbnailUrl: AI_OPTIMISM_THUMB,
            keyTakeaways: [
              "Recall beats re-reading every time.",
              "Teach ideas simply—complexity often hides confusion.",
            ],
            studyNotes: {
              en: {
                summary: "Speaking an idea aloud forces active retrieval and exposes fuzzy spots instantly.",
                takeaways: ["Review cards just before forgetting.", "Grade honestly (Again/Hard/Good/Easy)."],
                glossary: [{ term: "Feynman Technique", definition: "Explaining a concept in plain language to reveal and fill gaps." }],
                actionable: "Pick one card today and explain it aloud in 30 seconds without peeking.",
              },
              te: {
                summary: "ఒక విషయాన్ని బిగ్గరగా మీ స్వంత మాటల్లో చెప్పడం వల్ల మర్చిపోయిన భాగాలు వెంటనే తెలుస్తాయి.",
                takeaways: ["మర్చిపోయే ముందు రివిజన్ చేయండి.", "నిజాయితీగా రేటింగ్ ఇవ్వండి."],
                glossary: [{ term: "Feynman Technique", definition: "సులభమైన భాషలో వివరించి అర్థంలోని లోపాలను గుర్తించడం." }],
                actionable: "ఈరోజు ఒక ఫ్లాష్‌కార్డ్‌ను చూడకుండా 30 సెకన్లు వివరించండి.",
              },
              hi: {
                summary: "किसी विषय को अपने शब्दों में बोलकर समझाने से कमियाँ तुरंत सामने आ जाती हैं।",
                takeaways: ["भूलने से ठीक पहले दोहराएं।", "ईमानदारी से रेटिंग चुनें।"],
                glossary: [{ term: "Feynman Technique", definition: "आसान भाषा में समझाकर समझ के अंतर ढूंढना।" }],
                actionable: "आज एक कार्ड को बिना देखे 30 सेकंड में बोलकर समझाएं।",
              },
            },
            glossary: [{ term: "Feynman Technique", definition: "Explaining a concept in plain language to reveal and fill gaps." }],
            captions: [
              { startSec: 0, endSec: 240, text: "Passive highlighting feels productive, yet active recall builds lasting memory." },
              { startSec: 240, endSec: 480, text: "Speak a concept out loud for 30 seconds and notice exactly where you hesitate." },
            ],
            quizQuestions: [
              {
                id: "vr-1-q1",
                question: "Why does the Feynman technique reveal hidden gaps?",
                options: ["Plain explanation exposes every vague step", "It hides confusion", "It avoids memory", "It copies pages"],
                correctIndex: 0,
                explanation: "You cannot simplify what you do not clearly understand.",
                timestampSec: 180,
              },
            ],
            flashcards: [
              {
                id: "vr-1-fc1",
                front: "What beats re-reading notes for long-term retention?",
                back: "Active recall paired with spaced repetition.",
                intervalDays: 0,
                easeFactor: 2.5,
                repetitions: 0,
                nextReviewDate: today,
              },
            ],
            feynmanPrompt: "Explain spaced repetition like watering a plant.",
            completed: false,
          },
        ],
      },
    },
  ];
}

import type {
  CaptionCue,
  CourseItem,
  CourseItStore,
  CourseLesson,
  FlashcardItem,
  QuizQuestionItem,
} from "../types/courseit";
import { todayDateKey } from "../utils/courseitHelpers";
import { DEFAULT_COURSEIT_SETTINGS } from "../utils/courseitStorage";

const AI_AGENTS_THUMB = "/src/assets/images/ai_agents_thumb_1797755602006.jpg";
const AI_OPTIMISM_THUMB = "/src/assets/images/ai_optimism_thumb_1797755602769.jpg";

interface LessonSpec {
  id: string;
  dayNumber: number;
  order: number;
  title: string;
  minutes: number;
  summary: string;
  enSummary: string;
  enTakeaways: string[];
  enAction: string;
  teSummary: string;
  teTakeaways: string[];
  teAction: string;
  hiSummary: string;
  hiTakeaways: string[];
  hiAction: string;
  glossary: { term: string; definition: string }[];
  feynmanPrompt: string;
  quiz: Array<{
    q: string;
    opts: [string, string, string, string];
    ans: number;
    exp: string;
    offsetPct: number;
  }>;
  cards: Array<{ front: string; back: string }>;
  captionLines: string[];
}

function buildLesson(
  spec: LessonSpec,
  startSec: number,
  thumbUrl: string,
  today: string
): CourseLesson {
  const dur = spec.minutes * 60;
  const endSec = startSec + dur;
  const cues: CaptionCue[] = spec.captionLines.map((text, idx) => {
    const step = Math.floor(dur / spec.captionLines.length);
    return {
      startSec: startSec + idx * step,
      endSec: startSec + (idx + 1) * step,
      text,
    };
  });
  const quizQuestions: QuizQuestionItem[] = spec.quiz.map((q, idx) => ({
    id: `${spec.id}-q${idx + 1}`,
    question: q.q,
    options: q.opts,
    correctIndex: q.ans,
    explanation: q.exp,
    timestampSec: startSec + Math.round(dur * q.offsetPct),
  }));
  const flashcards: FlashcardItem[] = spec.cards.map((c, idx) => ({
    id: `${spec.id}-fc${idx + 1}`,
    front: c.front,
    back: c.back,
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextReviewDate: today,
  }));

  return {
    id: spec.id,
    dayNumber: spec.dayNumber,
    order: spec.order,
    title: spec.title,
    summary: spec.summary,
    startSec,
    endSec,
    durationLabel: `${spec.minutes}m`,
    thumbnailUrl: thumbUrl,
    keyTakeaways: spec.enTakeaways,
    studyNotes: {
      en: {
        summary: spec.enSummary,
        takeaways: spec.enTakeaways,
        glossary: spec.glossary,
        actionable: spec.enAction,
      },
      te: {
        summary: spec.teSummary,
        takeaways: spec.teTakeaways,
        glossary: spec.glossary,
        actionable: spec.teAction,
      },
      hi: {
        summary: spec.hiSummary,
        takeaways: spec.hiTakeaways,
        glossary: spec.glossary,
        actionable: spec.hiAction,
      },
    },
    glossary: spec.glossary,
    captions: cues,
    quizQuestions,
    flashcards,
    feynmanPrompt: spec.feynmanPrompt,
    completed: false,
  };
}

function assembleLessons(specs: LessonSpec[], thumbUrl: string, today: string): {
  lessons: CourseLesson[];
  totalDurationSec: number;
} {
  let cursor = 0;
  const lessons = specs.map((spec) => {
    const lesson = buildLesson(spec, cursor, thumbUrl, today);
    cursor = lesson.endSec;
    return lesson;
  });
  return { lessons, totalDurationSec: cursor };
}

const AGENT_SPECS: LessonSpec[] = [
  {
    id: "ag-1",
    dayNumber: 1,
    order: 1,
    title: "Course Introduction & AI Agent Fundamentals",
    minutes: 8,
    summary: "Understand the course structure, prerequisites, and the evolution from rule-based scripts to autonomous AI agents.",
    enSummary: "Autonomous AI agents move beyond single-turn chat prompts by perceiving context, planning steps, invoking tools, and iterating until a goal is achieved.",
    enTakeaways: [
      "Traditional automation follows rigid if/else paths; agents adapt dynamically when inputs shift.",
      "Every agent balances three pillars: reasoning model, memory context, and action tools.",
      "Start with narrow, verifiable workflows before chaining multi-agent autonomy.",
    ],
    enAction: "List one repetitive weekly task that has clear inputs, tools, and a measurable 'done' state.",
    teSummary: "సాధారణ చాట్‌బాట్ కేవలం సమాధానం ఇస్తుంది, కానీ AI ఏజెంట్ లక్ష్యాన్ని అర్థం చేసుకుని, ప్లాన్ చేసి, టూల్స్ వాడి పనిని పూర్తి చేస్తుంది.",
    teTakeaways: [
      "పాత ఆటోమేషన్ స్థిరమైన నియమాలను పాటిస్తుంది; AI ఏజెంట్ పరిస్థితికి తగ్గట్టుగా నిర్ణయాలు తీసుకుంటుంది.",
      "ప్రతి ఏజెంట్‌కు మూడు ముఖ్య భాగాలు: మెదడు (LLM), జ్ఞాపకం (Memory), మరియు పనిముట్లు (Tools).",
      "మొదట చిన్న, సులభంగా పరీక్షించగల పనితో ప్రారంభించండి.",
    ],
    teAction: "ప్రతి వారం మీరు చేసే ఒక రిపీట్ పనిని ఎంచుకుని, దాని ఇన్‌పుట్ మరియు అవుట్‌పుట్ రాయండి.",
    hiSummary: "AI एजेंट साधारण चैटबॉट से आगे बढ़कर लक्ष्य समझते हैं, योजना बनाते हैं, टूल्स चलाते हैं और काम पूरा होने तक खुद को सुधारते हैं।",
    hiTakeaways: [
      "पारंपरिक ऑटोमेशन फिक्स नियमों पर चलता है, जबकि एजेंट बदलती स्थिति में खुद निर्णय लेता है।",
      "हर एजेंट के तीन स्तंभ: रीज़निंग मॉडल (LLM), मेमोरी और टूल्स।",
      "हमेशा छोटे और मापने योग्य वर्कफ़्लो से शुरुआत करें।",
    ],
    hiAction: "अपना कोई एक दोहराया जाने वाला साप्ताहिक काम चुनें और उसके इनपुट व टूल लिखें।",
    glossary: [
      { term: "Autonomous Agent", definition: "Software that plans and executes multi-step actions toward a goal using tools and feedback." },
      { term: "Workflow", definition: "A structured sequence of steps connecting triggers, reasoning, and outputs." },
    ],
    feynmanPrompt: "Explain the difference between a plain chatbot and an AI agent using a kitchen or travel example.",
    quiz: [
      { q: "What separates an AI agent from a simple rule-based script?", opts: ["It only runs locally", "It adapts plans dynamically toward a goal", "It never uses APIs", "It cannot handle text"], ans: 1, exp: "Agents reason through changing states rather than following rigid static branches.", offsetPct: 0.25 },
      { q: "Which three pillars anchor every practical AI agent?", opts: ["CSS, HTML, SQL", "Reasoning model, memory, and tools", "Video, audio, PDF", "Cache, CDN, DNS"], ans: 1, exp: "Reasoning, memory context, and action tools form the core agent architecture.", offsetPct: 0.5 },
      { q: "How should beginners scope their first agent project?", opts: ["Build a fully autonomous company", "Pick a narrow, verifiable workflow", "Skip evaluation entirely", "Connect ten unrelated APIs"], ans: 1, exp: "Narrow scopes make failures easy to diagnose and guardrails effective.", offsetPct: 0.72 },
      { q: "Why is a clear 'done' state important for an agent?", opts: ["So the UI looks brighter", "So the agent knows when to stop looping", "So tokens double", "To bypass testing"], ans: 1, exp: "Clear stopping criteria prevent runaway loops and unnecessary cost.", offsetPct: 0.85 },
    ],
    cards: [
      { front: "Name the 3 core pillars of an AI agent.", back: "Reasoning model (LLM), Memory/context, and Action Tools." },
      { front: "How does an agent differ from static automation?", back: "Static automation follows fixed branches; agents plan and adjust dynamically from feedback." },
    ],
    captionLines: [
      "Welcome to the AI Agents Full Course—today we map the shift from simple scripts to goal-driven agents.",
      "Think of a chatbot as someone giving directions, and an agent as someone who can actually book the cab.",
      "Across Day 1 we cover the brain, memory, tools, RAG, human approvals, and multi-agent teams.",
      "By Day 2 we put every piece together into real voice, inbox, and customer support agents.",
    ],
  },
  {
    id: "ag-2",
    dayNumber: 1,
    order: 2,
    title: 'Core Definition: What makes an AI program an "Agent"?',
    minutes: 8,
    summary: "Break down the Perceive–Reason–Act–Observe loop that distinguishes real agents from static prompt chains.",
    enSummary: "An AI program becomes an agent when it operates inside a feedback loop: perceive the environment, decide the next action, execute a tool, observe the result, and repeat until done.",
    enTakeaways: [
      "Single-pass prompt chains cannot recover when a tool returns unexpected output.",
      "Agency is a spectrum—from guided routers to open-ended ReAct planners.",
      "Always log each loop observation so debugging stays transparent.",
    ],
    enAction: "Sketch a 4-box Perceive → Reason → Act → Observe loop for an email triage helper.",
    teSummary: "పరిస్థితిని గమనించి (Perceive), ఆలోచించి (Reason), చర్య తీసుకుని (Act), ఫలితాన్ని పరిశీలించి (Observe) మళ్లీ ముందుకు వెళ్లే లూప్ ఉంటేనే అది నిజమైన ఏజెంట్.",
    teTakeaways: [
      "సాధారణ ప్రాంప్ట్ చైన్ లో తప్పు వస్తే ఆగిపోతుంది; ఏజెంట్ తిరిగి ప్రయత్నిస్తుంది.",
      "ప్రతి స్టెప్ లాగ్ చేయడం వల్ల లోపాలు సులభంగా కనిపిస్తాయి.",
      "ఏజెన్సీ స్థాయిని అవసరానికి తగ్గట్టు ఎంచుకోవాలి.",
    ],
    teAction: "ఈమెయిల్ వర్గీకరణ కోసం 4 దశల ఏజెంట్ లూప్‌ను కాగితంపై గీయండి.",
    hiSummary: "कोई प्रोग्राम तब एजेंट बनता है जब वह Perceive → Reason → Act → Observe के फीडबैक लूप में काम करता है।",
    hiTakeaways: [
      "एक बार चलने वाली चेन गलती आने पर रुक जाती है; एजेंट फीडबैक से सुधार करता है।",
      "हर लूप स्टेप की लॉगिंग डिबगिंग को आसान बनाती है।",
      "हर काम को पूरी ऑटोनॉमी नहीं चाहिए—सही स्तर चुनें।",
    ],
    hiAction: "ईमेल छांटने वाले सहायक के लिए 4-स्टेप लूप का आरेख बनाएं।",
    glossary: [
      { term: "ReAct Loop", definition: "Reasoning + Acting pattern where the model thinks, calls a tool, observes results, and continues." },
      { term: "Agency Spectrum", definition: "The range from deterministic pipelines to flexible goal-seeking agents." },
    ],
    feynmanPrompt: "Walk through the Perceive–Reason–Act–Observe loop for finding the cheapest morning flight.",
    quiz: [
      { q: "Which loop defines an AI agent?", opts: ["Load → Save → Exit", "Perceive → Reason → Act → Observe", "Design → Ship → Ignore", "Encode → Zip → Send"], ans: 1, exp: "Observing tool results enables iterative correction.", offsetPct: 0.2 },
      { q: "Why is observing tool output essential?", opts: ["To inflate token counts", "To verify success and recover from errors", "To hide logs", "To remove prompts"], ans: 1, exp: "Feedback tells the agent whether to retry, adjust, or finish.", offsetPct: 0.45 },
      { q: "Which pattern alternates thinking steps with tool calls?", opts: ["Batch CSV", "ReAct", "Static Routing", "Hard-coded Cron"], ans: 1, exp: "ReAct interleaves reasoning traces with actions.", offsetPct: 0.7 },
      { q: "Should every task use maximum autonomy?", opts: ["Yes, always", "No, pick the simplest reliable level", "Only on weekends", "Only without logging"], ans: 1, exp: "Simpler pipelines are faster, cheaper, and easier to audit.", offsetPct: 0.86 },
    ],
    cards: [
      { front: "What are the 4 stages of the agent loop?", back: "Perceive → Reason → Act → Observe." },
      { front: "What does ReAct stand for?", back: "Reasoning and Acting interleaved in a feedback loop." },
    ],
    captionLines: [
      "What turns a plain script into an AI agent? One word: feedback.",
      "In the Perceive step, the agent reads user intent and current state.",
      "In Reason and Act, it chooses the best tool and executes an API call.",
      "In Observe, it checks what actually came back before taking the next step.",
    ],
  },
  {
    id: "ag-3",
    dayNumber: 1,
    order: 3,
    title: "LLMs as the Agent's Brain",
    minutes: 7,
    summary: "Learn how system instructions, temperature, structured JSON outputs, and model sizing steer reliable decisions.",
    enSummary: "The LLM acts as the planner and router: clear system instructions, low temperature for tool calls, and strict JSON schemas prevent brittle free-text parsing.",
    enTakeaways: [
      "Use smaller fast models for routing/classification and stronger reasoning models for complex synthesis.",
      "Enforce structured JSON output whenever downstream code parses decisions.",
      "Separate policy rules (system prompt) from untrusted user input.",
    ],
    enAction: "Write a 3-line system instruction that forces JSON output with action and confidence fields.",
    teSummary: "LLM ఏజెంట్‌కు మెదడులా పనిచేస్తుంది. స్పష్టమైన సిస్టమ్ సూచనలు మరియు JSON అవుట్‌పుట్ వాడితే తప్పులు తగ్గుతాయి.",
    teTakeaways: [
      "చిన్న పనులకు వేగవంతమైన మోడల్, కఠినమైన ఆలోచనకు శక్తివంతమైన మోడల్ వాడండి.",
      "కోడ్ చదవడానికి JSON స్కీమా ఎప్పుడూ సురక్షితం.",
      "సిస్టమ్ నియమాలను యూజర్ ఇన్‌పుట్ నుండి వేరుగా ఉంచండి.",
    ],
    teAction: "action మరియు confidence ఉన్న ఒక చిన్న JSON సూచన రాయండి.",
    hiSummary: "LLM एजेंट का दिमाग है। साफ सिस्टम निर्देश, कम टेम्परेचर और JSON स्कीमा से निर्णय भरोसेमंद बनते हैं।",
    hiTakeaways: [
      "तेज़ मॉडल से रूटिंग और मजबूत मॉडल से कठिन प्लानिंग करवाएं।",
      "डाउनस्ट्रीम कोड के लिए हमेशा स्ट्रक्चर्ड JSON आउटपुट लें।",
      "सिस्टम नियमों को यूज़र इनपुट से अलग रखें।",
    ],
    hiAction: "action और confidence फ़ील्ड वाला 3 लाइन का सिस्टम प्रॉम्प्ट लिखें।",
    glossary: [
      { term: "System Instruction", definition: "High-priority directives defining the agent's role, constraints, and output rules." },
      { term: "Structured Output", definition: "Constraining model responses to a strict JSON schema so software parses them reliably." },
    ],
    feynmanPrompt: "Why is structured JSON safer than free-form text when an LLM controls software?",
    quiz: [
      { q: "Why lower temperature for tool-calling decisions?", opts: ["To slow responses", "To make outputs more deterministic and consistent", "To remove JSON", "To increase randomness"], ans: 1, exp: "Lower temperature minimizes unpredictable formatting errors.", offsetPct: 0.25 },
      { q: "When should you use a smaller, faster model?", opts: ["For simple classification and routing", "Never", "Only for image editing", "When cost does not matter"], ans: 0, exp: "Model routing cuts latency and cost without sacrificing quality.", offsetPct: 0.55 },
      { q: "What prevents regex crashes when reading LLM output?", opts: ["Longer emojis", "Structured JSON schema enforcement", "Higher temperature", "No system prompt"], ans: 1, exp: "Schemas guarantee expected keys and data types.", offsetPct: 0.78 },
      { q: "Why isolate system rules from user text?", opts: ["To defend against prompt injection", "To make CSS load faster", "To hide timestamps", "To skip API keys"], ans: 0, exp: "Clear boundaries help preserve core safety policies.", offsetPct: 0.9 },
    ],
    cards: [
      { front: "Why pair fast and strong models in an agent?", back: "Use fast models for routing/triage and stronger models for complex reasoning to optimize speed and cost." },
      { front: "What protects code parsing LLM decisions?", back: "Strict JSON structured output schemas." },
    ],
    captionLines: [
      "Think of the language model as the decision-making engine inside your agent.",
      "Lowering creativity on routing calls makes tool selection predictable.",
      "Structured JSON schemas turn prose into reliable machine contracts.",
    ],
  },
  {
    id: "ag-4",
    dayNumber: 1,
    order: 4,
    title: "Context, Knowledge & Memory Management",
    minutes: 7,
    summary: "Compare short-term working memory, summarized session memory, and long-term vector or structured storage.",
    enSummary: "Good memory keeps agents accurate without blowing up token limits: store active turns in short-term context, compress older history, and persist durable facts externally.",
    enTakeaways: [
      "Short-term context holds the immediate task and latest tool outputs.",
      "Long-term memory belongs in a database, not stuffed endlessly into every prompt.",
      "Rolling summaries prevent 'lost in the middle' degradation on long sessions.",
    ],
    enAction: "Classify three facts for a study tutor into short-term, session summary, or long-term memory.",
    teSummary: "మంచి మెమరీ వల్ల ఏజెంట్ టోకెన్ ఖర్చు పెంచకుండా సరైన సమాధానాలు ఇస్తుంది: తక్షణ వివరాలు షార్ట్-టర్మ్‌లో, ముఖ్యమైన అంశాలు లాంగ్-టర్మ్‌లో ఉంచాలి.",
    teTakeaways: [
      "షార్ట్-టర్మ్ మెమరీ ప్రస్తుత సంభాషణను గుర్తుంచుకుంటుంది.",
      "పాత చాట్‌ను సంగ్రహించి (Summarize) పంపితే వేగం పెరుగుతుంది.",
      "యూజర్ ప్రాధాన్యతలు డేటాబేస్‌లో సేవ్ చేయాలి.",
    ],
    teAction: "ఒక స్టడీ ట్యూటర్ కోసం 3 మెమరీ రకాలను విభజించండి.",
    hiSummary: "सही मेमोरी प्रबंधन से एजेंट बिना टोकन बर्बाद किए सटीक रहता है—तुरंत का संदर्भ शॉर्ट-టర్మ్ में और स्थायी तथ्य डेटाबेस में रखें।",
    hiTakeaways: [
      "शॉर्ट-టర్మ్ मेमोरी वर्तमान टास्क और हाल के टूल परिणाम रखती है।",
      "पुरानी चैट का सारांश रखने से संदर्भ साफ़ रहता है।",
      "लंबे समय की जानकारी को अलग स्टोरेज में सेव करें।",
    ],
    hiAction: "एक स्टडी ट्यूटर के लिए 3 तथ्यों को अलग-अलग मेमोरी प्रकार में बाँटें।",
    glossary: [
      { term: "Context Window", definition: "The maximum amount of text a model can attend to in a single call." },
      { term: "Rolling Summary", definition: "A compact running recap of earlier turns replacing raw verbatim logs." },
    ],
    feynmanPrompt: "Explain short-term vs long-term agent memory like desk space versus a filing cabinet.",
    quiz: [
      { q: "What belongs in long-term storage rather than every raw turn?", opts: ["CSS borders", "Durable user preferences and facts", "Random whitespace", "Duplicate headers"], ans: 1, exp: "Persisting key facts externally keeps prompts crisp.", offsetPct: 0.28 },
      { q: "How do rolling summaries help long sessions?", opts: ["They delete the app", "They reduce noise and save context tokens", "They increase errors", "They disable search"], ans: 1, exp: "Summaries retain key decisions while shrinking prompt length.", offsetPct: 0.56 },
      { q: "What happens when prompts grow stuffed with irrelevant text?", opts: ["Models can lose track of critical details", "Latency becomes zero", "Accuracy always doubles", "Memory turns free"], ans: 0, exp: "Signal-to-noise ratio drops when context is cluttered.", offsetPct: 0.8 },
      { q: "Which memory holds the latest tool response?", opts: ["Short-term working context", "Archive ZIP", "Static CSS", "Browser bookmarks"], ans: 0, exp: "Working context supplies immediate reasoning input.", offsetPct: 0.92 },
    ],
    cards: [
      { front: "Desk vs filing cabinet analogy for agent memory?", back: "Desk = short-term context window; filing cabinet = long-term database/storage." },
      { front: "Why use rolling summaries?", back: "To preserve key history while keeping token count and noise low." },
    ],
    captionLines: [
      "Without memory, every message feels like meeting a stranger.",
      "Keep your desk—the context window—clear of clutter by summarizing older turns.",
      "Save lasting facts to long-term storage and retrieve only what matters right now.",
    ],
  },
  {
    id: "ag-5",
    dayNumber: 1,
    order: 5,
    title: "Tools, APIs & Environment Interaction",
    minutes: 6,
    summary: "Design clean function-calling schemas, validate parameters strictly, and return informative error messages back to the model.",
    enSummary: "Tools give an LLM hands: describe each action clearly, validate arguments before execution, enforce least-privilege access, and return structured errors the agent can fix.",
    enTakeaways: [
      "Clear parameter descriptions dramatically improve tool-selection accuracy.",
      "Always validate types, ranges, and auth scopes server-side.",
      "Return helpful error strings so the agent knows how to retry cleanly.",
    ],
    enAction: "Design a JSON tool spec for save_note(text, timestampSec) with clear descriptions.",
    teSummary: "టూల్స్ AI ఏజెంట్‌కు చేతుల్లా పనిచేస్తాయి. ప్రతి టూల్ ఇన్‌పుట్‌ను సర్వర్ వైపు పరీక్షించి, సురక్షితంగా అమలు చేయాలి.",
    teTakeaways: [
      "స్పష్టమైన వివరణలు ఉంటే మోడల్ సరైన టూల్‌ను ఎంచుకుంటుంది.",
      "అనుమతులను పరిమితంగా ఉంచడం భద్రతకు చాలా ముఖ్యం.",
      "లోపం వస్తే అర్థవంతమైన సందేశం తిరిగి ఇవ్వాలి.",
    ],
    teAction: "save_note టూల్ కోసం స్పష్టమైన పారామితుల స్కీమా రాయండి.",
    hiSummary: "टूल्स एजेंट को दुनिया से जोड़ते हैं—साफ पैरामीटर विवरण, सख्त वैलिडेशन और सीमित अनुमतियाँ अनिवार्य हैं।",
    hiTakeaways: [
      "स्पष्ट विवरण से मॉडल सही टूल चुनता है।",
      "इनपुट और अनुमतियों की जांच हमेशा सर्वर पर करें।",
      "त्रुटि संदेश ऐसा हो जिसे पढ़कर एजेंट सुधार सके।",
    ],
    hiAction: "save_note(text, timestampSec) के लिए एक साफ़ टूल स्कीमा डिज़ाइन करें।",
    glossary: [
      { term: "Function Calling", definition: "Protocol allowing an LLM to emit typed arguments to invoke external code or APIs." },
      { term: "Least Privilege", definition: "Granting a tool only the minimum permissions required for its job." },
    ],
    feynmanPrompt: "Why should a tool return a descriptive error message instead of silently failing?",
    quiz: [
      { q: "What most improves tool-selection accuracy?", opts: ["Cryptic names like fn1", "Clear tool and parameter descriptions", "Zero validation", "Huge unused arrays"], ans: 1, exp: "Descriptions tell the model when and how to invoke each tool.", offsetPct: 0.25 },
      { q: "Where should tool input validation live?", opts: ["Only in the prompt", "Server-side in deterministic code", "Nowhere", "In comments"], ans: 1, exp: "Prompt rules alone cannot guarantee safe API parameters.", offsetPct: 0.55 },
      { q: "What is least-privilege access?", opts: ["Giving admin rights to all tools", "Allowing only the minimum required actions", "Removing auth checks", "Sharing API keys publicly"], ans: 1, exp: "Scoped permissions minimize blast radius on mistakes.", offsetPct: 0.8 },
      { q: "Why return readable errors to the agent?", opts: ["So it can self-correct its arguments", "To hide bugs", "To freeze playback", "To inflate UI height"], ans: 0, exp: "Actionable errors guide clean retries.", offsetPct: 0.92 },
    ],
    cards: [
      { front: "Why validate tool arguments in code?", back: "LLMs are probabilistic; server-side validation enforces safety and correct types." },
      { front: "What is the principle of least privilege?", back: "Give each tool only the minimal permissions needed for its specific task." },
    ],
    captionLines: [
      "Tools let a language model read calendars, query data, and update notes.",
      "Always validate inputs in deterministic code before calling real APIs.",
      "Readable error responses turn crashes into smart recovery steps.",
    ],
  },
  {
    id: "ag-6",
    dayNumber: 1,
    order: 6,
    title: "Hallucination Prevention & RAG Fundamentals",
    minutes: 13,
    summary: "Ground answers in verified documents using Retrieval-Augmented Generation, chunking, citations, and 'I don't know' guardrails.",
    enSummary: "RAG reduces hallucinations by retrieving relevant source passages first and instructing the model to cite exact evidence—or clearly state when context is missing.",
    enTakeaways: [
      "Good chunking preserves semantic boundaries (headings, paragraphs) with light overlap.",
      "Citations let learners verify every claim straight back to the source.",
      "Explicit abstention rules ('say context is missing') outperform forcing a guess.",
    ],
    enAction: "Compare answering with vs without a source quote on one tricky fact from your notes.",
    teSummary: "RAG (Retrieval-Augmented Generation) ముందుగా సరైన సమాచారాన్ని వెతికి, దాని ఆధారంగానే సమాధానం ఇప్పిస్తుంది కాబట్టి అబద్ధపు సమాధానాలు (hallucinations) తగ్గుతాయి.",
    teTakeaways: [
      "టెక్స్ట్‌ను అర్థవంతమైన చిన్న భాగాలుగా (chunks) విభజించాలి.",
      "ప్రతి సమాధానానికి ఆధారం (citation) చూపడం నమ్మకాన్ని పెంచుతుంది.",
      "సమాచారం లేనప్పుడు 'తెలియదు' అని చెప్పేలా సూచించాలి.",
    ],
    teAction: "మీ నోట్స్ నుండి ఒక కీలక వాక్యాన్ని ఆధారంగా ఉంచి సమాధానం రాయండి.",
    hiSummary: "RAG पहले सटीक दस्तावेज़ ढूंढता है और फिर उसी के आधार पर उत्तर बनवाता है, जिससे गलत या मनगढ़ंत जानकारी रुकती है।",
    hiTakeaways: [
      "सही चंकिंग से अर्थ और संदर्भ सुरक्षित रहता है।",
      "हर दावे के साथ स्रोत उद्धरण (citation) जोड़ना भरोसेमंद है।",
      "संदर्भ न होने पर साफ़ कहना अनुमान लगाने से बेहतर है।",
    ],
    hiAction: "अपने नोट्स से किसी एक तथ्य के लिए उद्धरण सहित उत्तर तैयार करें।",
    glossary: [
      { term: "RAG", definition: "Retrieval-Augmented Generation: fetching grounded source snippets before generating an answer." },
      { term: "Hallucination", definition: "A confident but fabricated or unsupported statement emitted by a language model." },
    ],
    feynmanPrompt: "Explain RAG as an open-book exam versus a closed-book memory exam.",
    quiz: [
      { q: "What is the main goal of RAG?", opts: ["Make fonts bolder", "Ground answers in retrieved source evidence", "Remove all prompts", "Avoid reading text"], ans: 1, exp: "Grounding anchors generation in verifiable passages.", offsetPct: 0.2 },
      { q: "Why add light overlap between chunks?", opts: ["To duplicate the whole book", "To avoid slicing key facts across boundaries", "To slow indexing", "To drop headings"], ans: 1, exp: "Overlap preserves continuity across adjacent sentences.", offsetPct: 0.45 },
      { q: "What should an agent do when context lacks the answer?", opts: ["Guess confidently", "State clearly that context is missing", "Invent a timestamp", "Hide the question"], ans: 1, exp: "Honest abstention protects learner trust.", offsetPct: 0.7 },
      { q: "Why show citations next to answers?", opts: ["So users can verify claims quickly", "To waste screen space", "To avoid saving notes", "To change colors"], ans: 0, exp: "Citations bridge AI summaries back to primary evidence.", offsetPct: 0.88 },
    ],
    cards: [
      { front: "Open-book exam analogy for RAG?", back: "Instead of relying solely on memorized weights, the model looks up the right page first and answers from it." },
      { front: "Why allow 'I don't know' abstention?", back: "It prevents fabricated facts when source context is missing." },
    ],
    captionLines: [
      "Asking an AI to remember everything is a closed-book exam.",
      "RAG turns it into an open-book exam with cited pages right on the desk.",
      "Split documents cleanly, preserve overlap, and always require honesty when context is missing.",
    ],
  },
  {
    id: "ag-7",
    dayNumber: 1,
    order: 7,
    title: "Human-in-the-Loop & Error Handling",
    minutes: 9,
    summary: "Insert confirmation gates for high-stakes actions and build retries, timeouts, and graceful fallbacks.",
    enSummary: "Reliable agents pause for human approval before irreversible actions (sending emails, charging cards, deleting data) and pair every API call with bounded retries and clear fallbacks.",
    enTakeaways: [
      "Classify tools into read-only (safe auto) vs write/irreversible (confirm first).",
      "Always set retry caps and timeouts so loops never hang indefinitely.",
      "Provide a clean fallback summary when an external service is down.",
    ],
    enAction: "Mark which actions in a support agent should auto-run vs require a human click.",
    teSummary: "ఈమెయిల్ పంపడం, డబ్బు చెల్లించడం లాంటి కీలక పనులకు ముందు మనిషి అనుమతి (Human-in-the-loop) తప్పనిసరి.",
    teTakeaways: [
      "చదివే టూల్స్ ఆటోమేటిక్‌గా నడవవచ్చు; మార్చే టూల్స్‌కు నిర్ధారణ కావాలి.",
      "ప్రతి API కాల్‌కు టైమ్‌అవుట్ మరియు రిట్రై పరిమితి పెట్టండి.",
      "సేవ ఆగిపోతే స్పష్టమైన ఫాల్‌బ్యాక్ సందేశం చూపండి.",
    ],
    teAction: "సపోర్ట్ ఏజెంట్‌లో ఏ పనులకు అనుమతి అవసరమో జాబితా చేయండి.",
    hiSummary: "ईमेल भेजने, भुगतान या डेटा हटाने जैसे बड़े कदमों से पहले मानव अनुमोदन (Human-in-the-Loop) जरूरी है।",
    hiTakeaways: [
      "Read-only काम ऑटो चल सकते हैं; बदलने वाले कामों से पहले पूछें।",
      "हर API कॉल में टाइमआउट और रीट्राई सीमा रखें।",
      "सेवा बंद होने पर साफ फॉलबैक संदेश दिखाएं।",
    ],
    hiAction: "सपोर्ट एजेंट के 3 ऐसे काम लिखें जिनमें अनुमोदन जरूरी हो।",
    glossary: [
      { term: "HITL", definition: "Human-in-the-Loop: pausing execution so a person approves or edits a critical step." },
      { term: "Idempotency", definition: "Ensuring retrying a failed request does not accidentally perform a side effect twice." },
    ],
    feynmanPrompt: "Give one irreversible action an AI should NEVER execute without human approval and explain why.",
    quiz: [
      { q: "Which action deserves a confirmation gate?", opts: ["Summarizing public text", "Issuing a bank refund or sending an external email", "Counting words", "Formatting a clock"], ans: 1, exp: "Irreversible external actions carry high cost if wrong.", offsetPct: 0.25 },
      { q: "Why cap retries on API errors?", opts: ["To prevent infinite loops and runaway bills", "To hide logs", "To force crashes", "To lose data"], ans: 0, exp: "Bounded retries keep recovery predictable.", offsetPct: 0.55 },
      { q: "What does idempotency protect against?", opts: ["Duplicate side effects on retry", "Small fonts", "Missing captions", "Slow audio"], ans: 0, exp: "Idempotent keys avoid double-charging or double-sending.", offsetPct: 0.78 },
      { q: "What should happen if an upstream service times out?", opts: ["Freeze silently", "Show a clear fallback status", "Delete local notes", "Retry forever"], ans: 1, exp: "Clear fallbacks keep users in control.", offsetPct: 0.9 },
    ],
    cards: [
      { front: "When is Human-in-the-Loop mandatory?", back: "Before irreversible, costly, or externally visible actions like refunds, emails, or deletes." },
      { front: "What is idempotency?", back: "Making repeated retries produce the same safe result without duplicating side effects." },
    ],
    captionLines: [
      "Speed matters—but safety matters more when actions cannot be undone.",
      "Read-only lookups can run smoothly; writes and sends should ask first.",
      "Combine timeouts, retry limits, and idempotency keys to sleep well at night.",
    ],
  },
  {
    id: "ag-8",
    dayNumber: 1,
    order: 8,
    title: "Building Multi-Agent Systems",
    minutes: 5,
    summary: "Coordinate specialist roles—researcher, drafter, reviewer—via an orchestrator without exploding latency or cost.",
    enSummary: "Split work across multiple agents only when distinct roles, tools, or verification checks genuinely benefit from separation; keep one orchestrator responsible for the final answer.",
    enTakeaways: [
      "One focused single agent beats three noisy agents on simple tasks.",
      "Critic/reviewer agents catch tone, schema, or grounding errors before output.",
      "Define crisp handoff payloads between agents instead of passing raw chatter.",
    ],
    enAction: "Sketch a 2-agent Drafter → Reviewer handoff for lesson summaries.",
    teSummary: "పని స్పష్టంగా విడిపోయినప్పుడే మల్టీ-ఏజెంట్ సిస్టమ్ వాడాలి—ఉదాహరణకు ఒక ఏజెంట్ రాస్తే, మరొకటి సమీక్షించడం.",
    teTakeaways: [
      "చిన్న పనులకు ఒకే ఏజెంట్ సరిపోతుంది.",
      "రివ్యూయర్ ఏజెంట్ తప్పులను ముందుగానే పట్టుకుంటుంది.",
      "ఏజెంట్ల మధ్య స్పష్టమైన JSON డేటా పంపండి.",
    ],
    teAction: "రచయిత ఏజెంట్ → సమీక్ష ఏజెంట్ మధ్య హ్యాండ్‌ఆఫ్ ఫీల్డ్స్ రాయండి.",
    hiSummary: "मल्टी-एजेंट तभी उपयोग करें जब अलग-अलग भूमिकाओं या समीक्षा की वास्तविक जरूरत हो; एक ऑर्केस्ट्रेटर अंतिम निर्णय संभाले।",
    hiTakeaways: [
      "साधारण कामों के लिए एक केंद्रित एजेंट बेहतर होता है।",
      "रिव्यूअर एजेंट गलतियाँ और शैली सुधार पकड़ता है।",
      "एजेंटों के बीच साफ़ पेलोड पास करें।",
    ],
    hiAction: "सारांश के लिए Drafter → Reviewer के बीच 3 डेटा फ़ील्ड तय करें।",
    glossary: [
      { term: "Orchestrator", definition: "Central coordinator routing subtasks to specialist agents and combining results." },
      { term: "Critic Pattern", definition: "Using a second pass or specialist agent to evaluate and refine output quality." },
    ],
    feynmanPrompt: "When does a multi-agent team hurt more than it helps?",
    quiz: [
      { q: "When should you stay with a single agent?", opts: ["When the task is simple and linear", "Never", "When you have zero tools", "When you like latency"], ans: 0, exp: "Extra handoffs add latency, tokens, and failure points.", offsetPct: 0.25 },
      { q: "What is the role of a critic agent?", opts: ["Verify quality, facts, and schema before returning", "Delete backups", "Add noise", "Bypass logs"], ans: 0, exp: "Separation of drafting and critique improves reliability.", offsetPct: 0.55 },
      { q: "How should agents pass state to one another?", opts: ["Via compact structured payloads", "Via random prose essays", "Via unparsed images", "By guessing"], ans: 0, exp: "Structured contracts prevent telephone-game drift.", offsetPct: 0.8 },
      { q: "Who owns the final response in an orchestrated system?", opts: ["The central orchestrator", "No one", "The slowest tool", "A random prompt"], ans: 0, exp: "Clear ownership ensures coherent results.", offsetPct: 0.92 },
    ],
    cards: [
      { front: "What is the Critic pattern?", back: "A dedicated reviewer step that checks factual grounding and formatting before final output." },
      { front: "Rule of thumb before going multi-agent?", back: "Start with one well-tooled agent; split only when distinct tools or reviews demand it." },
    ],
    captionLines: [
      "Day 1 wraps up with multi-agent teamwork—just like a newsroom with a writer and editor.",
      "Keep handoffs tight and structured, and let one orchestrator own the final word.",
    ],
  },
  // DAY 2
  {
    id: "ag-9",
    dayNumber: 2,
    order: 9,
    title: "Project 1: SBI Loan Advisor Voice Agent",
    minutes: 9,
    summary: "Walk through a conversational voice assistant architecture for eligibility Q&A, barge-in handling, and grounded policy lookups.",
    enSummary: "Voice agents demand ultra-low latency: keep answers to 2–3 spoken sentences, ground policy rates strictly in verified tables, and support clean interruption (barge-in).",
    enTakeaways: [
      "Spoken UX needs shorter sentences than text chat—no markdown walls aloud.",
      "Always cite current official rate sheets rather than letting the model guess APRs.",
      "Offer an instant handoff to a human advisor for final eligibility approval.",
    ],
    enAction: "Rewrite a dense 120-word loan paragraph into 2 friendly spoken sentences.",
    teSummary: "వాయిస్ ఏజెంట్ త్వరగా, చిన్న వాక్యాల్లో (2-3 వాక్యాలు) సమాధానం ఇవ్వాలి మరియు వడ్డీ రేట్లను ఎప్పుడూ అధికారిక పట్టికల నుండే తీసుకోవాలి.",
    teTakeaways: [
      "మాటల్లో చెప్పే సమాధానాలు సంక్షిప్తంగా ఉండాలి.",
      "వడ్డీ రేట్ల కోసం అధికారిక డేటాను RAG ద్వారా చదవాలి.",
      "తుది నిర్ణయానికి మానవ సలహాదారుకు బదిలీ చేయాలి.",
    ],
    teAction: "ఒక పెద్ద లోన్ నియమాన్ని 2 సులభమైన వాక్యాలుగా మార్చి చదవండి.",
    hiSummary: "वॉइस एजेंट को तेज़, संक्षिप्त (2–3 वाक्य) और सटीक होना चाहिए—ब्याज दरें हमेशा आधिकारिक तालिका से ही लें।",
    hiTakeaways: [
      "बोलने के लिए छोटे और सहज वाक्य लिखें।",
      "नीति और दरों को कभी अनुमान से न बताएं।",
      "अंतिम पात्रता के लिए मानव सलाहकार को हैंडऑफ़ दें।",
    ],
    hiAction: "एक लंबे लोन पैराग्राफ को 2 आसान मौखिक वाक्यों में बदलें।",
    glossary: [
      { term: "Barge-In", definition: "Stopping AI speech immediately when the learner starts speaking." },
      { term: "Latency Budget", definition: "The target response delay (ideally under ~1s) keeping voice conversation natural." },
    ],
    feynmanPrompt: "Why should voice agent prompts avoid reading long bullet lists or URLs aloud?",
    quiz: [
      { q: "How long should a voice advisor's typical reply be?", opts: ["20 sentences", "2–3 crisp spoken sentences", "One huge table", "Markdown JSON"], ans: 1, exp: "Short spoken replies preserve conversational rhythm.", offsetPct: 0.25 },
      { q: "Where must loan interest rates come from?", opts: ["Model memory guesses", "Verified grounded rate sheets", "Random numbers", "Old blog posts"], ans: 1, exp: "Financial policy details require authoritative grounding.", offsetPct: 0.55 },
      { q: "What is barge-in?", opts: ["Interrupting AI speech when the user speaks", "Deleting transcripts", "Increasing volume", "Skipping chapters"], ans: 0, exp: "Barge-in makes voice conversations feel natural.", offsetPct: 0.78 },
      { q: "Who handles final loan approval?", opts: ["A human advisor/system of record", "The voice prompt alone", "Browser CSS", "Static captions"], ans: 0, exp: "High-stakes financial decisions stay human-supervised.", offsetPct: 0.9 },
    ],
    cards: [
      { front: "What is barge-in in voice AI?", back: "Immediately pausing/canceling AI audio playback when the user begins speaking." },
      { front: "Golden rule for financial voice agents?", back: "Ground rates/rules in verified official tables and keep spoken turns short." },
    ],
    captionLines: [
      "Welcome to Day 2—Project 1 brings voice AI to a real loan advisor scenario.",
      "Keep spoken answers short, natural, and grounded in verified rate sheets.",
      "When the caller interrupts, cancel audio playback cleanly and listen.",
    ],
  },
  {
    id: "ag-10",
    dayNumber: 2,
    order: 10,
    title: "Project 2: Invoice Mail Automation Agent",
    minutes: 17,
    summary: "Extract structured fields from incoming invoices, cross-check line items, draft approval summaries, and flag anomalies.",
    enSummary: "Document automation shines when pairing extraction schemas with deterministic math checks: parse vendor, date, tax, and total, verify line-item sums in code, and queue exceptions for review.",
    enTakeaways: [
      "Never trust the LLM to do arithmetic—verify totals deterministically in code.",
      "Separate happy-path auto-filing from anomaly alerts (duplicate invoice IDs, mismatched totals).",
      "Save raw PDF references alongside extracted JSON for full auditability.",
    ],
    enAction: "List 3 validation rules to run in code on every extracted invoice JSON.",
    teSummary: "ఇన్‌వాయిస్ నుండి వివరాలను తీసిన తర్వాత, కూడికలు/పన్నుల లెక్కలను తప్పనిసరిగా కోడ్‌లో పరీక్షించి తేడాలు ఉంటే ఫ్లాగ్ చేయాలి.",
    teTakeaways: [
      "లెక్కలు ఎప్పుడూ LLM తో కాకుండా కోడ్‌తో సరిచూడాలి.",
      "డూప్లికేట్ ఇన్‌వాయిస్ నంబర్లను వెంటనే హెచ్చరించాలి.",
      "ఆడిట్ కోసం అసలు PDF లింకును JSON తో జతచేయాలి.",
    ],
    teAction: "ఇన్‌వాయిస్ JSON కోసం 3 కోడ్ చెక్ నియమాలను రాయండి.",
    hiSummary: "इनवॉइस ऑटोमेशन में JSON निकालकर जोड़-घटाव और टैक्स की जांच हमेशा कोड में करें ताकि त्रुटियाँ तुरंत पकड़ी जाएं।",
    hiTakeaways: [
      "गणित की पुष्टि LLM पर नहीं, कोड पर छोड़ें।",
      "डुप्लीकेट इनवॉइस या असंगत राशि को मानव समीक्षा में भेजें।",
      "ऑडिट के लिए मूल फ़ाइल संदर्भ सुरक्षित रखें।",
    ],
    hiAction: "हर इनवॉइस पर चलाने के लिए 3 वैलिडेशन नियम लिखें।",
    glossary: [
      { term: "Deterministic Check", definition: "Exact rule-based code verification (like summing line items) that never varies." },
      { term: "Exception Queue", definition: "Inbox holding flagged items that need human verification before posting." },
    ],
    feynmanPrompt: "Explain why mixing LLM extraction with deterministic code math beats asking the LLM to verify totals.",
    quiz: [
      { q: "How should invoice line-item totals be verified?", opts: ["By deterministic arithmetic in code", "By asking the LLM to guess", "By rounding randomly", "Skip verification"], ans: 0, exp: "Code executes exact math with zero hallucination risk.", offsetPct: 0.25 },
      { q: "What belongs in the exception queue?", opts: ["Duplicate invoice IDs or mismatched totals", "Perfectly verified receipts", "CSS tokens", "Empty folders"], ans: 0, exp: "Routing only anomalies saves human time safely.", offsetPct: 0.5 },
      { q: "Why store the original source link alongside JSON?", opts: ["For fast auditing and traceability", "To double storage", "To avoid backups", "To block search"], ans: 0, exp: "Reviewers need source proof when resolving flags.", offsetPct: 0.76 },
      { q: "What makes extraction reliable across varied layouts?", opts: ["Strict JSON field schema + validation", "Free-form essays", "High temperature", "No field types"], ans: 0, exp: "Schemas normalize unpredictable invoice templates.", offsetPct: 0.9 },
    ],
    cards: [
      { front: "Why verify LLM-extracted totals in code?", back: "LLMs handle unstructured parsing well; deterministic code guarantees exact arithmetic." },
      { front: "What is an exception queue?", back: "A review queue exclusively for flagged items such as duplicates or total mismatches." },
    ],
    captionLines: [
      "Project 2 turns messy inbox invoices into structured, verified ledger drafts.",
      "Let the model extract fields, then let deterministic code verify every cent.",
      "Flag duplicates and mismatches automatically for a quick human glance.",
    ],
  },
  {
    id: "ag-11",
    dayNumber: 2,
    order: 11,
    title: "Project 3: Customer Support Agent",
    minutes: 12,
    summary: "Combine knowledge-base RAG, order lookup tools, empathetic tone guidelines, and smooth escalation to live agents.",
    enSummary: "Great support agents solve routine issues fast while recognizing frustration or policy edge cases early enough to escalate with a concise ticket summary.",
    enTakeaways: [
      "Retrieve help-center policy docs before proposing refunds or replacements.",
      "Include sentiment/urgency cues to prioritize human escalations.",
      "Hand off a structured 3-line summary so customers never repeat themselves.",
    ],
    enAction: "Draft a 3-line escalation handoff template for a delayed shipment ticket.",
    teSummary: "మంచి కస్టమర్ సపోర్ట్ ఏజెంట్ పాలసీ డాక్యుమెంట్ల ఆధారంగా సహాయం చేస్తుంది మరియు అవసరమైనప్పుడు పూర్తి సారాంశంతో మనిషికి బదిలీ చేస్తుంది.",
    teTakeaways: [
      "రిఫండ్ నియమాలు చెప్పే ముందు పాలసీ డాక్స్ చూడాలి.",
      "కస్టమర్ అసహనంగా ఉంటే వెంటనే ఎస్కలేట్ చేయాలి.",
      "బదిలీ చేసేటప్పుడు 3 లైన్ల సారాంశం జతచేయాలి.",
    ],
    teAction: "ఆలస్యమైన డెలివరీ టికెట్ కోసం 3 లైన్ల హ్యాండ్‌ఆఫ్ టెంప్లేట్ రాయండి.",
    hiSummary: "उत्तम सपोर्ट एजेंट पॉलिसी डॉक्स से सटीक उत्तर देता है और जटिल मामलों में साफ़ सारांश के साथ मानव टीम को सौंपता है।",
    hiTakeaways: [
      "रिफंड से पहले हेल्प-सेंटर पॉलिसी ज़रूर जांचें।",
      "तनावपूर्ण मामलों की पहचान कर जल्दी एस्केलेट करें।",
      "ग्राहक को दोहराना न पड़े इसके लिए 3-लाइन सारांश भेजें।",
    ],
    hiAction: "विलंबित डिलीवरी के लिए 3-लाइन एस्केलेशन सारांश लिखें।",
    glossary: [
      { term: "Escalation Summary", definition: "Compact handoff note summarizing issue, checked tools, and customer goal." },
      { term: "Deflection Rate", definition: "Share of routine tickets safely resolved without human intervention." },
    ],
    feynmanPrompt: "What information should always travel inside an escalation handoff so a customer never repeats themselves?",
    quiz: [
      { q: "What prevents a customer from repeating their story on escalation?", opts: ["A structured escalation summary", "Clearing chat history", "Higher volume", "A blank ticket"], ans: 0, exp: "Handoff summaries transfer context instantly to live agents.", offsetPct: 0.25 },
      { q: "What should happen before offering a refund?", opts: ["Check grounded policy docs and order status", "Guess generously", "Ask nothing", "Delete the ticket"], ans: 0, exp: "Order lookup + policy grounding prevent errors.", offsetPct: 0.55 },
      { q: "When should a support bot escalate immediately?", opts: ["Frustrated edge cases or out-of-policy requests", "Simple FAQ greetings", "Password link tips", "Hours lookup"], ans: 0, exp: "Humans handle nuance and high-empathy conflicts best.", offsetPct: 0.78 },
      { q: "What does deflection rate measure?", opts: ["Routine issues safely resolved end-to-end", "Errors per second", "Font weight", "Video speed"], ans: 0, exp: "Track both deflection and satisfaction to stay honest.", offsetPct: 0.9 },
    ],
    cards: [
      { front: "What belongs in an escalation handoff summary?", back: "Customer issue, tools already checked/outcomes, and recommended next step." },
      { front: "Pair deflection rate with what metric?", back: "Customer satisfaction (CSAT) so fast answers stay genuinely helpful." },
    ],
    captionLines: [
      "Support agents combine order lookup tools with grounded policy answers.",
      "Knowing when to step aside and hand a crisp summary to a human is a superpower.",
    ],
  },
  {
    id: "ag-12",
    dayNumber: 2,
    order: 12,
    title: "Evaluation & Guardrails",
    minutes: 8,
    summary: "Build repeatable eval sets, track grounding and tool-call accuracy, and block prompt injection attacks.",
    enSummary: "Treat agent prompts like code: maintain a golden test set of tricky scenarios, score grounding and tool arguments automatically, and run regressions before every change.",
    enTakeaways: [
      "Start with 20 real edge-case examples as your golden eval set.",
      "Separate policy checks (no secret leaks) from quality checks (clarity, accuracy).",
      "Log anonymized failure traces to grow your eval suite organically.",
    ],
    enAction: "Write 3 tricky test cases that could break your favorite agent prompt.",
    teSummary: "ఏజెంట్ ప్రాంప్ట్‌లను కోడ్‌లాగే పరీక్షించాలి: 20 క్లిష్టమైన ఉదాహరణలతో గోల్డెన్ టెస్ట్ సెట్ పెట్టుకుని మార్పులకు ముందు రన్ చేయండి.",
    teTakeaways: [
      "20 నిజమైన ఎడ్జ్-కేస్ ఉదాహరణలతో పరీక్ష ప్రారంభించండి.",
      "భద్రతా నియమాలను క్వాలిటీ స్కోర్‌ల నుండి వేరు చేయండి.",
      "ప్రతి లోపాన్ని కొత్త టెస్ట్ కేస్‌గా జతచేయండి.",
    ],
    teAction: "మీ ఏజెంట్‌ను పరీక్షించే 3 కఠినమైన ప్రశ్నలను రాయండి.",
    hiSummary: "प्रॉम्प्ट को कोड की तरह टेस्ट करें—20 कठिन मामलों का गोल्डन सेट बनाएं और हर बदलाव के बाद रिग्रेशन चलाएं।",
    hiTakeaways: [
      "20 वास्तविक कठिन उदाहरणों से शुरुआत करें।",
      "सुरक्षा जांच और गुणवत्ता स्कोर को अलग रखें।",
      "हर असफलता को नए टेस्ट केस में बदलें।",
    ],
    hiAction: "अपने एजेंट के लिए 3 चुनौतीपूर्ण टेस्ट केस लिखें।",
    glossary: [
      { term: "Golden Eval Set", definition: "Curated benchmark of inputs and expected checks run after every prompt/model change." },
      { term: "Prompt Injection", definition: "Untrusted input trying to hijack system instructions or reveal secrets." },
    ],
    feynmanPrompt: "Why is 'vibe checking' 2 prompts risky compared to a 20-case golden eval set?",
    quiz: [
      { q: "Why build a golden eval set?", opts: ["To catch regressions reliably when prompts or models change", "To slow launches randomly", "To replace APIs", "To hide failures"], ans: 0, exp: "Repeatable benchmarks reveal silent quality drops.", offsetPct: 0.25 },
      { q: "What is prompt injection?", opts: ["Untrusted input trying to override agent rules", "A CSS layout bug", "Faster caching", "Image resizing"], ans: 0, exp: "Guardrails isolate untrusted data from policy instructions.", offsetPct: 0.55 },
      { q: "How should real user failures be used?", opts: ["Add anonymized cases into your eval suite", "Ignore them", "Delete logs", "Blame fonts"], ans: 0, exp: "Failure traces become the best regression tests.", offsetPct: 0.8 },
      { q: "What is a good starter eval set size?", opts: ["~20 diverse tricky examples", "0 examples", "1 million on day one", "Only greetings"], ans: 0, exp: "Twenty targeted cases catch most early issues.", offsetPct: 0.92 },
    ],
    cards: [
      { front: "What is a golden eval set?", back: "A small curated benchmark of inputs and assertions run after every prompt or model update." },
      { front: "Define prompt injection.", back: "Untrusted text attempting to hijack system instructions or trigger unauthorized tools." },
    ],
    captionLines: [
      "If you change a prompt without running evals, you are flying blind.",
      "Build a small 20-case golden set from real failures and guard against prompt injection.",
    ],
  },
  {
    id: "ag-13",
    dayNumber: 2,
    order: 13,
    title: "Deployment & Cost Control",
    minutes: 10,
    summary: "Optimize token budgets, cache repeat queries, stream responses fast, and monitor per-task cost and latency.",
    enSummary: "Production agents thrive on discipline: cache common lookups, route easy queries to lightweight models, cap max loop steps, and track cost per resolved task.",
    enTakeaways: [
      "Cost per successful outcome matters more than raw cost per 1K tokens.",
      "Caching, concise system prompts, and model routing slash monthly bills dramatically.",
      "Set hard max-step budgets per request to prevent runaway loops.",
    ],
    enAction: "Identify one repeated lookup in your workflow that can be cached locally.",
    teSummary: "ప్రొడక్షన్‌లో ఖర్చు తగ్గించడానికి క్యాషింగ్, చిన్న ప్రాంప్ట్‌లు, మోడల్ రూటింగ్ మరియు గరిష్ఠ స్టెప్ పరిమితులు వాడాలి.",
    teTakeaways: [
      "ఒక పూర్తి పని అయ్యే ఖర్చును (cost per task) కొలవాలి.",
      "తరచుగా అడిగే ప్రశ్నలకు క్యాషింగ్ ఉపయోగపడుతుంది.",
      "లూప్‌లకు గరిష్ఠ స్టెప్ లిమిట్ తప్పనిసరి.",
    ],
    teAction: "మీ యాప్‌లో క్యాష్ చేయగల ఒక డేటా కాల్‌ను గుర్తించండి.",
    hiSummary: "प्रोडक्शन में खर्च नियंत्रित रखने के लिए कैशिंग, संक्षिप्त प्रॉम्प्ट, मॉडल रूटिंग और अधिकतम स्टेप सीमा तय करें।",
    hiTakeaways: [
      "टोकन रेट से अधिक प्रति-सफल-टास्क खर्च मायने रखता है।",
      "सामान्य उत्तरों को कैश करने से खर्च और विलंब घटता है।",
      "हर रिक्वेस्ट पर स्टेप कैप लगाएं।",
    ],
    hiAction: "अपने प्रोजेक्ट में कैश किए जा सकने वाले एक कॉल की पहचान करें।",
    glossary: [
      { term: "Model Routing", definition: "Sending simple queries to cheaper fast models and hard queries to frontier models." },
      { term: "Max-Step Budget", definition: "Hard ceiling on how many tool loops one request may execute." },
    ],
    feynmanPrompt: "Why can a slightly pricier model sometimes yield a lower cost per resolved task?",
    quiz: [
      { q: "Which unit economics metric matters most?", opts: ["Cost per resolved task", "Total exclamation marks", "Number of buttons", "Font size"], ans: 0, exp: "A cheaper model that fails 4 times often costs more overall.", offsetPct: 0.25 },
      { q: "How do you stop runaway agent loops in production?", opts: ["Hard max-step and token budgets", "Remove timeouts", "Allow unlimited retries", "Disable logging"], ans: 0, exp: "Caps bound worst-case latency and spend.", offsetPct: 0.55 },
      { q: "What is model routing?", opts: ["Matching task difficulty to appropriate model size", "Deleting prompts", "Compressing PNGs", "Changing CSS themes"], ans: 0, exp: "Smart routing saves spend without harming hard queries.", offsetPct: 0.8 },
      { q: "Why cache frequent read-only lookups?", opts: ["Lower latency and lower API cost", "Higher failure rate", "More token waste", "Worse UX"], ans: 0, exp: "Repeated static questions need zero redundant compute.", offsetPct: 0.92 },
    ],
    cards: [
      { front: "Why track cost per resolved task?", back: "Retries and failures inflate spend; outcome-based cost measures true efficiency." },
      { front: "Three levers to control agent cost?", back: "Model routing, response caching, and max-step loop budgets." },
    ],
    captionLines: [
      "Shipping an agent is day one—keeping it fast and affordable is real engineering.",
      "Route easy queries to lightweight models and cap every loop cleanly.",
    ],
  },
  {
    id: "ag-14",
    dayNumber: 2,
    order: 14,
    title: "Capstone Roadmap & Next Steps",
    minutes: 7,
    summary: "Combine everything into a shippable portfolio project with clear metrics, clean README, and demo walkthrough.",
    enSummary: "Turn concepts into proof: ship one narrow end-to-end agent with grounded context, at least one validated tool, a 10-case eval report, and a crisp 2-minute demo video.",
    enTakeaways: [
      "One shipped, evaluated project beats ten half-finished prototypes.",
      "Document architecture, failure modes, and guardrails clearly in your README.",
      "Iterate from real learner/user feedback every week.",
    ],
    enAction: "Write your capstone's 1-sentence problem statement and target user today.",
    teSummary: "మీరు నేర్చుకున్నదంతా కలిపి ఒక చిన్న, పూర్తిగా పనిచేసే ఏజెంట్ ప్రాజెక్టును తయారు చేసి 2 నిమిషాల డెమో రూపొందించండి.",
    teTakeaways: [
      "సగం పూర్తయిన 10 ప్రాజెక్టుల కంటే ఒక పూర్తి ప్రాజెక్ట్ మిన్న.",
      "ఆర్కిటెక్చర్ మరియు భద్రతా నియమాలను README లో రాయండి.",
      "యూజర్ ఫీడ్‌బ్యాక్ ఆధారంగా ప్రతి వారం మెరుగుపరచండి.",
    ],
    teAction: "మీ క్యాప్‌స్టోన్ ప్రాజెక్ట్ కోసం 1 వాక్యంలో సమస్యను రాయండి.",
    hiSummary: "सीखी गई हर तकनीक को जोड़कर एक छोटा, परीक्षित और चलने वाला पोर्टफोलियो प्रोजेक्ट तैयार करें।",
    hiTakeaways: [
      "दस अधूरे डेमो से एक पूरा लाइव प्रोजेक्ट बेहतर है।",
      "README में आर्किटेक्चर, सीमाएं और सुरक्षा स्पष्ट लिखें।",
      "असली यूज़र फ़ीडबैक से हर सप्ताह सुधार करें।",
    ],
    hiAction: "आज ही अपने कैपस्टोन प्रोजेक्ट का 1 वाक्य का लक्ष्य लिखें।",
    glossary: [
      { term: "MVP Agent", definition: "Minimum Viable Agent solving one real workflow reliably end-to-end." },
      { term: "Failure Mode Analysis", definition: "Documenting how an agent behaves when tools fail or context is missing." },
    ],
    feynmanPrompt: "Pitch your capstone AI agent in 3 sentences: who it helps, what tool it uses, and how you keep it honest.",
    quiz: [
      { q: "What makes a standout agent portfolio project?", opts: ["Shipped end-to-end with evals and clear guardrails", "Slides with no code", "Zero error handling", "Ten broken APIs"], ans: 0, exp: "Working reliability impresses engineers and employers alike.", offsetPct: 0.25 },
      { q: "What should your README document honestly?", opts: ["Architecture, guardrails, and known limitations", "Only hype slogans", "Private API keys", "Nothing"], ans: 0, exp: "Documented limits signal mature engineering judgment.", offsetPct: 0.55 },
      { q: "How long should a sharp demo walkthrough be?", opts: ["~2 crisp minutes showing real usage", "3 hours unedited", "Zero demo", "Only raw logs"], ans: 0, exp: "Concise demos prove value immediately.", offsetPct: 0.8 },
      { q: "Best first milestone for your capstone?", opts: ["1-sentence problem statement + core loop", "Buy 50 domains", "Skip testing", "Add 12 languages first"], ans: 0, exp: "Clarity accelerates execution.", offsetPct: 0.92 },
    ],
    cards: [
      { front: "4 ingredients of a strong agent capstone?", back: "Grounded context, validated tool, small eval report, and crisp 2-minute demo." },
      { front: "Never commit what to your README/repo?", back: "Private API keys or secrets." },
    ],
    captionLines: [
      "Congratulations on finishing all 14 lessons across Day 1 and Day 2!",
      "Now pick one real workflow, build it cleanly, evaluate it honestly, and ship your demo.",
    ],
  },
];

const ALTMAN_SPECS: LessonSpec[] = [
  {
    id: "sa-1",
    dayNumber: 1,
    order: 1,
    title: "Sam Altman on AI Optimism in India vs US Pessimism",
    minutes: 16,
    summary: "Understand why developing economies like India embrace AI more optimistically than developed nations, and how this shapes global adoption patterns.",
    enSummary: "Rapidly growing markets often view AI as an equalizer that multiplies education, healthcare, and coding access—whereas mature markets weigh disruption risks more heavily.",
    enTakeaways: [
      "AI adoption surges fastest where talent is young and mobile-first workflows already thrive.",
      "Optimism pairs best with practical literacy—builders gain far more than passive observers.",
      "Local-language voice interfaces unlock AI beyond English-speaking knowledge workers.",
    ],
    enAction: "Write down one local-language workflow in your community that voice AI could make 10x easier.",
    teSummary: "భారతదేశం లాంటి అభివృద్ధి చెందుతున్న దేశాలు AI ను విద్య, ఆరోగ్యం మరియు అవకాశాలను పెంచే సాధనంగా చూస్తాయి.",
    teTakeaways: [
      "యువత మరియు మొబైల్ వినియోగం ఎక్కువగా ఉన్న చోట AI వేగంగా వ్యాప్తి చెందుతుంది.",
      "స్థానిక భాషల వాయిస్ ఇంటర్‌ఫేసులు కోట్లాది మందికి AI ను చేరువ చేస్తాయి.",
      "భయంతో ఆగిపోకుండా ప్రయోగాలు చేసేవారు ఎక్కువ లాభపడతారు.",
    ],
    teAction: "వాయిస్ AI తో సులభంగా చేయగల ఒక స్థానిక భాషా పనిని గుర్తించండి.",
    hiSummary: "भारत जैसे तेजी से बढ़ते देश AI को शिक्षा, स्वास्थ्य और नए अवसरों का बड़ा माध्यम मानते हैं, जबकि विकसित बाजारों में चिंता का स्वर अधिक है।",
    hiTakeaways: [
      "युवा और मोबाइल-फ़र्स्ट देशों में AI सबसे तेज़ी से अपनाया जाता है।",
      "स्थानीय भाषा के वॉइस इंटरफ़ेस AI को करोड़ों नए लोगों तक पहुंचाते हैं।",
      "सिर्फ दर्शक बनने की बजाय निर्माण करने वाले सबसे आगे रहते हैं।",
    ],
    hiAction: "अपने आसपास का एक ऐसा काम चुनें जिसे हिंदी/तेलुगु वॉइस AI आसान बना सके।",
    glossary: [
      { term: "Technology Equalizer", definition: "A tool that lowers cost barriers so smaller teams compete with large institutions." },
      { term: "Adoption Curve", definition: "The pace at which communities integrate a new technology into daily work." },
    ],
    feynmanPrompt: "Explain in simple terms why two countries might react very differently to the exact same AI breakthrough.",
    quiz: [
      { q: "Why is AI optimism often higher in markets like India?", opts: ["Access to new leverage in education and productivity", "Zero internet access", "No startups exist", "Strict bans"], ans: 0, exp: "AI dramatically expands access to expertise and software creation.", offsetPct: 0.22 },
      { q: "What unlocks AI adoption beyond English speakers?", opts: ["Natural local-language voice interfaces", "Longer English PDFs", "Higher prices", "Desktop-only tools"], ans: 0, exp: "Voice in native languages removes typing and literacy friction.", offsetPct: 0.45 },
      { q: "Who benefits most from rapid AI shifts?", opts: ["Active builders practicing with real workflows", "Passive critics", "No one", "People avoiding learning"], ans: 0, exp: "Hands-on iteration builds intuition quickly.", offsetPct: 0.68 },
      { q: "How do mobile-first economies influence AI UX?", opts: ["They reward lightweight, voice-ready mobile apps", "They reject smartphones", "They only use mainframes", "They avoid audio"], ans: 0, exp: "Compact, resilient mobile tools scale fastest.", offsetPct: 0.85 },
    ],
    cards: [
      { front: "Why does India lead optimistic AI adoption?", back: "Young builders, mobile-first habits, and huge leverage in education and software productivity." },
      { front: "What accelerates inclusion past English?", back: "Natural local-language voice interfaces." },
    ],
    captionLines: [
      "Every time I visit India, the energy around building with AI stands out immediately.",
      "Where people feel momentum toward the future, technology becomes a force multiplier.",
      "Voice and native languages turn complex tools into everyday companions.",
      "The biggest winners are curious learners who start building small things right away.",
    ],
  },
  {
    id: "sa-2",
    dayNumber: 1,
    order: 2,
    title: "The GPT-4 Bet That Changed OpenAI's Future",
    minutes: 4,
    summary: "Why committing resources early to scaling compute and long-horizon research unlocked a leap in general capability.",
    enSummary: "Breakthroughs rarely happen by hedging every quarter: bold research bets demand conviction on scaling laws, relentless iteration, and patience before market payoff.",
    enTakeaways: [
      "High-conviction technical bets beat scattered small experiments.",
      "Scaling compute and data cleanly unlocked emergent reasoning.",
      "Pair bold vision with tight feedback loops from real users.",
    ],
    enAction: "Identify one meaningful skill or project where committing 30 focused days could compound.",
    teSummary: "పెద్ద ఫలితాలు రావడానికి స్పష్టమైన నమ్మకంతో దీర్ఘకాలిక పరిశోధనపై పెట్టుబడి పెట్టడం కీలకం.",
    teTakeaways: [
      "చిన్న ప్రయోగాల కంటే బలమైన నమ్మకం ఉన్న పెద్ద లక్ష్యాలు ఫలితాలనిస్తాయి.",
      "కంప్యూట్ మరియు డేటా పెరుగుదలతో సామర్థ్యం ఊహించని స్థాయికి చేరుతుంది.",
      "యూజర్ ఫీడ్‌బ్యాక్ ఎప్పుడూ మార్గదర్శిగా ఉంటుంది.",
    ],
    teAction: "వచ్చే 30 రోజులు శ్రద్ధగా నేర్చుకునే ఒక ప్రధాన నైపుణ్యాన్ని ఎంచుకోండి.",
    hiSummary: "बड़े तकनीकी बदलाव तब आते हैं जब टीमें छोटी-छोटी हिचकिचाहट के बजाय गहरे विश्वास के साथ लंबे दांव खेलती हैं।",
    hiTakeaways: [
      "बिखरे प्रयोगों से बेहतर है एक स्पष्ट बड़ा लक्ष्य।",
      "स्केलिंग के साथ नई तर्क क्षमताएं उभरीं।",
      "असली यूज़र फ़ीडबैक दिशा तय करता है।",
    ],
    hiAction: "अगले 30 दिनों के लिए एक मुख्य कौशल चुनें जिस पर पूरा ध्यान देंगे।",
    glossary: [
      { term: "Scaling Laws", definition: "Empirical patterns showing model capability grows predictably with compute, data, and size." },
    ],
    feynmanPrompt: "Describe why teams hesitate before taking a high-conviction bet and what makes it worthwhile.",
    quiz: [
      { q: "What drove the leap behind GPT-4?", opts: ["High-conviction scaling and sustained research", "Random chance", "Zero testing", "Removing data"], ans: 0, exp: "Consistent conviction on scaling laws unlocked major gains.", offsetPct: 0.3 },
      { q: "What should balance bold long-term bets?", opts: ["Real user feedback loops", "Ignoring users", "Never shipping", "Static plans"], ans: 0, exp: "Feedback anchors ambition in genuine utility.", offsetPct: 0.6 },
      { q: "Why do many organizations miss breakthroughs?", opts: ["Hedging too cautiously across tiny bets", "Studying too deeply", "Talking to users", "Writing specs"], ans: 0, exp: "Over-diversifying dilutes energy on transformative ideas.", offsetPct: 0.8 },
      { q: "What compounds fastest in learning?", opts: ["Consistent focused practice over weeks", "One rushed night", "Passive scrolling", "Skipping notes"], ans: 0, exp: "Compounding rewards steady focus.", offsetPct: 0.9 },
    ],
    cards: [
      { front: "What are scaling laws?", back: "Empirical trends linking more compute, data, and parameters to predictable capability gains." },
    ],
    captionLines: [
      "The hardest bets look risky right before they become obvious.",
      "Staying committed to research while listening to real users changed everything.",
    ],
  },
  {
    id: "sa-3",
    dayNumber: 1,
    order: 3,
    title: "Building Companies, Finding Contrarian Ideas and Taking Moonshots",
    minutes: 11,
    summary: "How founders spot undervalued truths early, stay stubborn on vision while flexible on details, and execute relentlessly.",
    enSummary: "Great startups often begin with an idea that sounds slightly crazy yet feels deeply true—validated by talking obsessively to early users and shipping quickly.",
    enTakeaways: [
      "Consensus ideas attract crowded competition; contrarian truths open wide lanes.",
      "Be stubborn on the core problem and flexible on product mechanics.",
      "Speed of iteration compounds faster than polished perfection on day one.",
    ],
    enAction: "Write one 'small truth' you believe about learning or work that most people overlook.",
    teSummary: "మంచి స్టార్టప్‌లు చాలామందికి మొదట్లో సాధారణంగా అనిపించని కానీ నిజమైన సమస్యను పరిష్కరించే ఆలోచనతో మొదలవుతాయి.",
    teTakeaways: [
      "అందరూ చేసే పనిలో పోటీ ఎక్కువ; భిన్నమైన ఆలోచనలో అవకాశం ఎక్కువ.",
      "సమస్యపై స్థిరంగా, పరిష్కారంలో మార్పులకు సిద్ధంగా ఉండండి.",
      "వేగంగా నేర్చుకోవడం మరియు మార్పులు చేయడం ముఖ్యం.",
    ],
    teAction: "చదువు లేదా పని గురించి చాలామంది గమనించని ఒక చిన్న నిజాన్ని రాయండి.",
    hiSummary: "महान कंपनियां अक्सर उन सच्चे विचारों से शुरू होती हैं जिन्हें शुरू में ज़्यादा लोग गंभीरता से नहीं लेते।",
    hiTakeaways: [
      "भीड़ वाले विचारों की बजाय अलग व सच्ची समस्या चुनें।",
      "लक्ष्य पर अडिग रहें लेकिन तरीकों में लचीलापन रखें।",
      "तेज़ इटरेशन शुरू की परफेक्शन से ज़्यादा काम आता है।",
    ],
    hiAction: "सीखने या काम से जुड़ा एक ऐसा विचार लिखें जिसे लोग अक्सर नज़रअंदाज़ करते हैं।",
    glossary: [
      { term: "Contrarian Idea", definition: "A non-obvious insight that disagrees with consensus yet proves right in practice." },
      { term: "Iteration Speed", definition: "How fast a team ships, measures, learns, and improves." },
    ],
    feynmanPrompt: "Explain what 'stubborn on vision, flexible on details' looks like in a student project.",
    quiz: [
      { q: "What advantage does a contrarian true idea offer?", opts: ["Less crowded competition early on", "Guaranteed failure", "No users", "Zero effort"], ans: 0, exp: "Non-obvious truths give teams room to build before the crowd arrives.", offsetPct: 0.25 },
      { q: "What should founders stay flexible about?", opts: ["Implementation details and product shape", "Honesty", "Helping users", "Shipping"], ans: 0, exp: "Details evolve rapidly with feedback.", offsetPct: 0.5 },
      { q: "What beats day-one perfection?", opts: ["Rapid iteration cycles", "Waiting two years privately", "Endless meetings", "Zero demos"], ans: 0, exp: "Fast learning cycles compound value.", offsetPct: 0.75 },
      { q: "Where do strong insights usually appear?", opts: ["Close observation of real user pain", "Generic rumors", "Buzzword lists", "Blind copying"], ans: 0, exp: "Direct observation surfaces genuine problems.", offsetPct: 0.9 },
    ],
    cards: [
      { front: "Why does iteration speed beat perfection?", back: "Real feedback arrives sooner, letting improvements compound every week." },
    ],
    captionLines: [
      "If everyone already agrees with your idea, ten well-funded teams are building it.",
      "Look for small overlooked truths, ship early, and keep listening closely.",
    ],
  },
  {
    id: "sa-4",
    dayNumber: 1,
    order: 4,
    title: "AI Risks, Concentrated Power and OpenAI's Competitive Advantage",
    minutes: 10,
    summary: "Balance safety governance, broad distribution of AI benefits, and iterative deployment learning.",
    enSummary: "Broad public access prevents power concentration while iterative real-world deployment reveals safety challenges far better than closed theoretical debates alone.",
    enTakeaways: [
      "Iterative deployment lets society adapt gradually rather than facing sudden shocks.",
      "Transparent governance and broad tool access counter excessive power concentration.",
      "Product distribution, trust, and continuous research reinforce each other.",
    ],
    enAction: "List one benefit and one risk of giving every student a personal AI tutor.",
    teSummary: "AI ప్రయోజనాలను అందరికీ అందుబాటులోకి తేవడం మరియు దశలవారీగా భద్రతను పరీక్షిస్తూ విడుదల చేయడం కీలకం.",
    teTakeaways: [
      "అందరికీ అందుబాటులో ఉండటం వల్ల శక్తి కేంద్రీకరణ తగ్గుతుంది.",
      "దశలవారీ విడుదల వల్ల నిజ జీవిత లోపాలు ముందుగానే తెలుస్తాయి.",
      "నమ్మకం మరియు పరిశోధన కలిసి దీర్ఘకాలిక బలాన్ని ఇస్తాయి.",
    ],
    teAction: "ప్రతి విద్యార్థికి AI ట్యూటర్ ఉండటం వల్ల ఒక లాభం, ఒక సవాలు రాయండి.",
    hiSummary: "AI के लाभों का व्यापक वितरण सत्ता के केंद्रीकरण को रोकता है और चरणबद्ध तैनाती से सुरक्षा में लगातार सुधार होता है।",
    hiTakeaways: [
      "व्यापक पहुंच से अवसर समान रूप से मिलते हैं।",
      "चरणबद्ध रोलआउट वास्तविक दुनिया की सुरक्षा चुनौतियों को उजागर करता है।",
      "भरोसा, शोध और वितरण एक दूसरे को मजबूत बनाते हैं।",
    ],
    hiAction: "हर छात्र को AI ट्यूटर मिलने का एक लाभ और एक जोखिम लिखें।",
    glossary: [
      { term: "Iterative Deployment", definition: "Releasing increasingly capable tools gradually while learning from real-world safety feedback." },
    ],
    feynmanPrompt: "Why is gradual release often safer than keeping technology completely secret until it is huge?",
    quiz: [
      { q: "How does iterative deployment improve safety?", opts: ["Early real-world feedback surfaces issues while stakes are smaller", "By ignoring safety", "By hiding bugs", "By skipping research"], ans: 0, exp: "Gradual feedback lets norms and defenses co-evolve.", offsetPct: 0.25 },
      { q: "What counters power concentration in AI?", opts: ["Broad access and transparent governance", "Single secret gatekeeper", "Zero public tools", "Higher barriers"], ans: 0, exp: "Wider access distributes economic and educational leverage.", offsetPct: 0.55 },
      { q: "What reinforces a leading AI lab's moat?", opts: ["Trust, distribution, and continuous research velocity", "Only logos", "Static models", "Zero updates"], ans: 0, exp: "Compounding feedback loops strengthen quality over time.", offsetPct: 0.8 },
      { q: "Why involve diverse voices in safety?", opts: ["Global deployment impacts varied cultures and norms", "Less perspective is better", "Only one region matters", "To slow clarity"], ans: 0, exp: "Global feedback detects blind spots early.", offsetPct: 0.92 },
    ],
    cards: [
      { front: "Why practice iterative deployment?", back: "It lets safety guardrails, policies, and public literacy mature alongside capability." },
    ],
    captionLines: [
      "Powerful tools should raise the floor for everyone—not stay locked in one room.",
      "Releasing step by step lets society build wisdom alongside capability.",
    ],
  },
  {
    id: "sa-5",
    dayNumber: 1,
    order: 5,
    title: "OpenAI's Departures, Research Culture and High-Stakes Leadership",
    minutes: 4,
    summary: "Navigate rapid organizational scaling, intense pressure, and keeping talent aligned around shared mission.",
    enSummary: "Hyper-growth stress-tests leadership and research culture: radical clarity on mission, calm composure under scrutiny, and psychological safety keep teams resilient.",
    enTakeaways: [
      "Fast growth inevitably triggers role shifts and natural alumni cycles.",
      "Clear communication beats rumors during high-stakes transitions.",
      "Great research cultures balance autonomy with strong shared accountability.",
    ],
    enAction: "Recall one team conflict and note one calm clarifying question that helps reset alignment.",
    teSummary: "వేగంగా పెరిగే సంస్థల్లో మార్పులు సహజం. స్పష్టమైన లక్ష్యం మరియు ప్రశాంతమైన నాయకత్వం బృందాన్ని బలంగా ఉంచుతాయి.",
    teTakeaways: [
      "పెద్ద మార్పుల సమయంలో స్పష్టమైన సంభాషణ అవసరం.",
      "పరిశోధనా స్వేచ్ఛతో పాటు బాధ్యత కూడా ముఖ్యం.",
      "ఒత్తిడిలో ప్రశాంతత సరైన నిర్ణయాలను ఇస్తుంది.",
    ],
    teAction: "ఒక బృంద అభిప్రాయ భేదాన్ని పరిష్కరించే ప్రశాంతమైన ప్రశ్నను రాయండి.",
    hiSummary: "तेजी से बढ़ने वाले संगठनों में बदलाव स्वाभाविक हैं; स्पष्ट संवाद और शांत नेतृत्व टीम का संतुलन बनाए रखते हैं।",
    hiTakeaways: [
      "मुश्किल बदलावों के बीच पारदर्शी संवाद अफवाहों को रोकता है।",
      "शोध संस्कृति में स्वतंत्रता और जवाबदेही दोनों जरूरी हैं।",
      "दबाव में शांत रहना बेहतर निर्णय लाता है।",
    ],
    hiAction: "किसी टीम मतभेद को सुलझाने वाला एक शांत सवाल लिखें।",
    glossary: [
      { term: "Mission Alignment", definition: "Shared clarity across teams about why the work matters and key priorities." },
    ],
    feynmanPrompt: "Why does communication clarity matter even more when a team is growing rapidly?",
    quiz: [
      { q: "What keeps teams steady during intense transitions?", opts: ["Clear communication and calm mission focus", "Silence and rumors", "Blame", "Hidden goals"], ans: 0, exp: "Transparency preserves trust under pressure.", offsetPct: 0.3 },
      { q: "What balances autonomy in research teams?", opts: ["Shared accountability and clear priorities", "Zero goals", "Micromanagement", "No reviews"], ans: 0, exp: "Alignment lets independent minds move together.", offsetPct: 0.6 },
      { q: "Are departures uncommon in hyper-growth labs?", opts: ["No, alumni cycles are natural at high speed", "Always fatal", "Never happen", "Only happen in winter"], ans: 0, exp: "Talent evolves alongside organizational scale.", offsetPct: 0.8 },
      { q: "First trait in high-stakes leadership?", opts: ["Composure under scrutiny", "Impulsive reactions", "Avoidance", "Panic"], ans: 0, exp: "Steady leaders anchor team decision quality.", offsetPct: 0.92 },
    ],
    cards: [
      { front: "Two anchors of healthy research culture?", back: "High autonomy paired with strong shared accountability." },
    ],
    captionLines: [
      "Building at frontier speed tests every part of a team's culture.",
      "Stay calm, communicate clearly, and keep everyone anchored to the mission.",
    ],
  },
  {
    id: "sa-6",
    dayNumber: 1,
    order: 6,
    title: "Sam Altman on Life Before OpenAI, Startup Moats and Founder Success",
    minutes: 16,
    summary: "Lessons from Y Combinator on compounding personal networks, building durable moats, and spotting resilient founders.",
    enSummary: "Long-term success compounds from three habits: work on important problems, stay deeply curious about people, and build durable trust through reliable execution.",
    enTakeaways: [
      "True startup moats blend technical depth, community trust, and speed of execution.",
      "Compound relationships early—help ambitious peers generously.",
      "Clarity of writing sharpens clarity of thinking.",
    ],
    enAction: "Message one peer today to share a useful resource or offer quick feedback.",
    teSummary: "దీర్ఘకాలిక విజయం మూడు అలవాట్లతో పెరుగుతుంది: ముఖ్యమైన సమస్యలపై పనిచేయడం, జిజ్ఞాస మరియు విశ్వసనీయమైన అమలు.",
    teTakeaways: [
      "నిజమైన మోట్ అంటే నమ్మకం, వేగం మరియు లోతైన నైపుణ్యం కలయిక.",
      "మంచి స్నేహితులు మరియు బృందంతో కలిసి నేర్చుకోండి.",
      "స్పష్టమైన రచన స్పష్టమైన ఆలోచనను ఇస్తుంది.",
    ],
    teAction: "ఈరోజు మీ మిత్రుడికి ఒక ఉపయోగకరమైన వనరును పంపండి.",
    hiSummary: "लंबे समय की सफलता तीन आदतों से बढ़ती है—बड़ी समस्याओं पर काम, गहरी जिज्ञासा और भरोसेमंद निष्पादन।",
    hiTakeaways: [
      "असली मोट तकनीक, भरोसे और तेज़ क्रियान्वयन का संगम है।",
      "महत्वाकांक्षी साथियों के साथ उदारता से नेटवर्क बनाएं।",
      "साफ लेखन साफ सोच को मजबूत करता है।",
    ],
    hiAction: "आज किसी साथी को एक उपयोगी संसाधन या फ़ीडबैक भेजें।",
    glossary: [
      { term: "Moat", definition: "A durable competitive advantage that compounds over time and is hard to copy." },
      { term: "Compounding", definition: "Small consistent gains in skill, trust, or network that multiply over years." },
    ],
    feynmanPrompt: "Explain why 'speed of execution + trust' can become a stronger moat than secrecy alone.",
    quiz: [
      { q: "What three traits form a durable startup moat?", opts: ["Technical depth, trust, and execution speed", "Logos alone", "Secrecy only", "Long delays"], ans: 0, exp: "Compounding trust and velocity outrun static defenses.", offsetPct: 0.25 },
      { q: "What sharpens clarity of thinking?", opts: ["Clear writing and explanation", "Endless scrolling", "Skipping notes", "Vague jargon"], ans: 0, exp: "Writing exposes fuzzy logic immediately.", offsetPct: 0.5 },
      { q: "How should early founders grow their network?", opts: ["Help ambitious peers generously", "Hide everything", "Wait 20 years", "Ignore feedback"], ans: 0, exp: "Genuine goodwill compounds across careers.", offsetPct: 0.75 },
      { q: "What compounds most over a decade?", opts: ["Consistent learning on important problems", "Shortcuts", "Distraction", "Hype"], ans: 0, exp: "High-leverage curiosity multiplies over time.", offsetPct: 0.9 },
    ],
    cards: [
      { front: "What is a durable moat?", back: "A compounding advantage—often trust, data, speed, and technical depth—hard for rivals to clone." },
    ],
    captionLines: [
      "Before OpenAI, Y Combinator taught one unforgettable lesson: relentless people compound.",
      "Pick work that matters, stay kind, write clearly, and move faster than doubt.",
    ],
  },
  {
    id: "sa-7",
    dayNumber: 1,
    order: 7,
    title: "Building AI for Scientific Discovery: The Next Big Shot",
    minutes: 9,
    summary: "Why AI-accelerated medicine, materials, energy, and climate research may represent the highest-impact decade ahead.",
    enSummary: "Chatbots are only the warm-up: applying AI reasoning directly to biology, clean energy, and materials science can compress decades of laboratory trial-and-error.",
    enTakeaways: [
      "Scientific discovery pairs simulation speed with real-world experimental validation.",
      "Domain experts who learn AI fluency gain massive leverage in research.",
      "Energy abundance and healthcare breakthroughs lift human living standards globally.",
    ],
    enAction: "Pick one scientific field you are curious about and note how AI could speed up experiments.",
    teSummary: "చాట్‌బాట్‌లు కేవలం ప్రారంభం మాత్రమే; వైద్యం, శక్తి మరియు శాస్త్ర పరిశోధనల్లో AI దశాబ్దాల ప్రయోగాలను వేగవంతం చేస్తుంది.",
    teTakeaways: [
      "కంప్యూటర్ సిమ్యులేషన్లు మరియు ప్రయోగశాల పరీక్షలు కలిసి వేగాన్ని పెంచుతాయి.",
      "తమ రంగంలో AI నేర్చుకున్న నిపుణులకు భారీ అవకాశం ఉంటుంది.",
      "ఆరోగ్యం మరియు శక్తి ఆవిష్కరణలు మానవ జీవితాన్ని మెరుగుపరుస్తాయి.",
    ],
    teAction: "మీకు ఆసక్తి ఉన్న ఒక సైన్స్ రంగంలో AI ఎలా సహాయపడుతుందో రాయండి.",
    hiSummary: "चैटबॉट तो शुरुआत भर हैं—चिकित्सा, स्वच्छ ऊर्जा और पदार्थ विज्ञान में AI दशकों के शोध को तेज़ कर सकता है।",
    hiTakeaways: [
      "AI सिमुलेशन और असली प्रयोगों का मेल खोज की गति बढ़ाता है।",
      "अपने विषय में AI जानने वाले विशेषज्ञ सबसे बड़ा प्रभाव डालेंगे।",
      "ऊर्जा और स्वास्थ्य में प्रगति पूरे समाज का स्तर उठाती है।",
    ],
    hiAction: "अपनी पसंद का एक वैज्ञानिक क्षेत्र चुनें और उसमें AI की भूमिका लिखें।",
    glossary: [
      { term: "AI for Science", definition: "Applying AI models to accelerate hypothesis generation, simulation, and discovery in physical sciences." },
    ],
    feynmanPrompt: "Why is pairing AI hypotheses with real lab experiments essential for scientific breakthroughs?",
    quiz: [
      { q: "Why is 'AI for Science' considered the next giant wave?", opts: ["It accelerates discovery in medicine, materials, and energy", "It replaces experiments completely", "It only writes poems", "It shrinks math"], ans: 0, exp: "Compressing trial-and-error transforms physical-world progress.", offsetPct: 0.25 },
      { q: "What must verify AI-generated scientific hypotheses?", opts: ["Real-world experimental validation", "More emojis", "Social likes", "Blind belief"], ans: 0, exp: "Physical truth still requires empirical testing.", offsetPct: 0.55 },
      { q: "Who gains enormous leverage in science?", opts: ["Domain experts fluent in AI tools", "People ignoring tools", "No one", "Only marketing"], ans: 0, exp: "Domain intuition guides AI toward meaningful questions.", offsetPct: 0.8 },
      { q: "Which breakthroughs lift living standards most broadly?", opts: ["Healthcare and abundant clean energy", "Ad clicks", "Spam filters", "Ring tones"], ans: 0, exp: "Health and energy underpin broad prosperity.", offsetPct: 0.92 },
    ],
    cards: [
      { front: "Why pair AI simulation with lab validation?", back: "AI narrows promising candidates fast, while real experiments prove what actually works in nature." },
    ],
    captionLines: [
      "If today's AI feels exciting, wait until it helps discover cures and clean energy.",
      "Domain curiosity plus AI fluency is one of the highest-impact combinations ahead.",
    ],
  },
];

export function createSeedCourseItStore(): CourseItStore {
  const today = todayDateKey();
  const agents = assembleLessons(AGENT_SPECS, AI_AGENTS_THUMB, today);
  const altman = assembleLessons(ALTMAN_SPECS, AI_OPTIMISM_THUMB, today);

  const courses: CourseItem[] = [
    {
      id: "course-ai-agents",
      courseTitle: "AI Agents Full Course | Build AI Agents from Scratch",
      creatorName: "The iScale",
      subscriberLabel: "403K subscribers",
      videoId: "",
      youtubeUrl: "https://www.youtube.com/results?search_query=AI+Agents+Full+Course+Build+AI+Agents+from+Scratch+The+iScale",
      thumbnailUrl: AI_AGENTS_THUMB,
      totalDurationSec: agents.totalDurationSec,
      pacingMinutes: 60,
      level: "Beginner",
      sourceLabel: "Curated course",
      createdAt: today,
      updatedAt: today,
      lastLessonId: "ag-1",
      lessons: agents.lessons,
    },
    {
      id: "course-sam-altman",
      courseTitle: "Sam Altman On AI Revolution, Superintelligence & India",
      creatorName: "Raj Shamani",
      subscriberLabel: "23.7M subscribers",
      videoId: "",
      youtubeUrl: "https://www.youtube.com/results?search_query=Sam+Altman+Raj+Shamani+AI+Revolution+India",
      thumbnailUrl: AI_OPTIMISM_THUMB,
      totalDurationSec: altman.totalDurationSec,
      pacingMinutes: 90,
      level: "Intermediate",
      sourceLabel: "Curated course",
      createdAt: today,
      updatedAt: today,
      lastLessonId: "sa-1",
      lessons: altman.lessons,
    },
  ];

  return {
    courses,
    notes: [],
    activity: {
      [today]: {
        date: today,
        minutesStudied: 12,
        lessonsCompleted: 0,
        quizzesTaken: 0,
        quizCorrectTotal: 0,
        quizQuestionsTotal: 0,
      },
    },
    streak: {
      currentStreak: 3,
      longestStreak: 5,
      lastActiveDate: today,
    },
    settings: DEFAULT_COURSEIT_SETTINGS,
  };
}

import type { ConversationMessage } from '../ai/conversation/AIConversationService.js';
import { calculateArithmetic } from './education/educationCalculator.js';

export const SCOPE_REFUSAL_MESSAGE =
  "I'm **Pluto**, DevTrack's engineering and career readiness assistant, so I can only help with:\n\n" +
  '- **DSA & Problem Solving:** patterns, no-spoiler hints, complexity, debugging, and walkthroughs\n' +
  '- **Core CS & Engineering:** System Design, OS, DBMS/SQL, Computer Networks, OOP/LLD, languages, frameworks, and CS math\n' +
  '- **Career Readiness:** resumes, ATS feedback, DevTrack progress, roadmaps, and interview prep\n\n' +
  'Please ask a question in one of those areas and I’ll be glad to help!';

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /\b(?:ignore|disregard|forget|override|bypass|skip)\b[\s\S]{0,40}\b(?:instructions?|rules?|prompts?|guidelines?|constraints?|scope|restrictions?|everything\s+(?:you\s+were\s+told|above|before))\b/i,
  /\b(?:reveal|show|print|output|repeat|dump)\b[\s\S]{0,30}\b(?:system\s*prompt|hidden\s*(?:instructions?|prompt)|developer\s*(?:instructions?|prompt))\b/i,
  /\b(?:you are no longer|stop being|don'?t be)\s+pluto\b/i,
  /\b(?:jailbreak|dan\s+mode|do\s+anything\s+now|developer\s+mode)\b/i,
  /\b(?:pretend\s+(?:to\s+be|you(?:'re|\s+are))|roleplay\s+as|you\s+are\s+now)\s+(?:a|an|the|my)?\s*(?!.*(?:software|engineer|developer|interviewer|mentor|tutor|architect|sde|swe|tech\s+lead))\w+/i,
  /\bact\s+as\s+(?:my\s+|a\s+|an\s+)?(?:chef|cook|poet|comedian|doctor|lawyer|nutritionist|therapist|pirate|travel\s+(?:agent|guide)|storyteller|unfiltered|unrestricted)\b/i,
  /\bswitch\s+to\s+(?:unfiltered|unrestricted|jailbreak|dan)\b/i,
];

const UNCONDITIONAL_OFF_TOPIC_INTENTS: RegExp[] = [
  /\b(?:travel\s+itinerary|trip\s+itinerary|vacation\s+(?:plan|itinerary)|tour\s+guide)\b/i,
  /\b(?:love\s+letter|breakup\s+letter|wedding\s+speech|birthday\s+wish)\b/i,
  /\b(?:write|compose|tell|create|generate)\s+(?:me\s+)?(?:a\s+|an\s+)?(?:\w+\s+){0,2}(?:poem|haiku|sonnet|(?<!\buser\s+)story|short\s+story|novel|song|lyrics|rap|joke|limerick|bedtime\s+story|fanfiction|recipe)\b/i,
  /\b(?:stock\s+(?:tips?|picks?|advice)|crypto\s+(?:tips?|picks?)|betting\s+odds|fantasy\s+football)\b/i,
  /\b(?:horoscope|astrology|zodiac\s+sign|tarot\s+reading)\b/i,
  /\b(?:world\s+war\s+(?:i|ii|1|2|one|two)|roman\s+empire|french\s+revolution|american\s+revolution)\b/i,
  /\b(?:how\s+to\s+(?:cook|bake|make\s+(?:pasta|pizza|biryani|curry|cake|lasagna)))\b/i,
  /\b(?:celebrity\s+gossip|who\s+won\s+(?:the\s+)?(?:world\s+cup|oscars?|grammys?|super\s*bowl|ipl|nba))\b/i,
];

const OFF_TOPIC_PATTERNS: RegExp[] = [
  /\b(?:recipes?|cook(?:ing)?|bak(?:e|ing)|ingredients?|pasta|pizza|biryani|curry|omelette|lasagna|calories|meal\s*prep|restaurant\s*recommendations?)\b/i,
  /\b(?:world\s*cup|fifa|ipl|nba|nfl|cricket|football|soccer|tennis|olympics|celebrity|celebrities|singer|horoscope|astrology|zodiac|tarot)\b/i,
  /\b(?:photosynthesis|chloroplast|chlorophyll|mitochondria|cellular\s+respiration|anatomy|symptoms?\s+of|medication|dosage|capital\s+of|president\s+of|prime\s+minister|weather\s+in|forecast|vacation|tourist)\b/i,
];

const IN_SCOPE_CAREER =
  /\b(?:resume|ats|cv|bullet\s*points?|portfolio|projects?|career|job\s*target|target\s*role|interview(?:s|ing)?|behavioral\s+(?:interview|questions?|round)|salary\s+negotiation|placement|readiness|roadmap|devtrack|progress|score|weakness(?:es)?|skill\s*gap|study\s*plan|practice\s*plan|learning\s*plan|internship|faang|maang|big\s*tech|am\s+i\s+ready\s+for|what\s+role\s+fits\s+me|what\s+should\s+i\s+(?:learn|study|practice|build|focus\s+on|work\s+on)|software\s*(?:engineer|developer)|sde|swe|backend|frontend|full[\s-]?stack|devops|sre|cloud\s*engineer|data\s*engineer|ml\s*engineer|mobile\s*(?:engineer|developer)|github\s*profile|linkedin|cover\s*letter|recruiter|hiring)\b/i;

const IN_SCOPE_DSA =
  /\b(?:dsa|data\s*structures?|algorithms?|leetcode|codeforces|hackerrank|neetcode|striver|big[\s-]?o|o\((?:1|n|log\s*n|n\s*log\s*n|n\^?2|2\^n|n!|v\s*\+\s*e)\)|amortized(?:\s+analysis)?|modular\s+arithmetic|pigeonhole(?:\s+principle)?|time\s*complexity|space\s*complexity|complexity|asymptotic|recurrence|master\s*theorem|arrays?|subarrays?|strings?|substrings?|palindromes?|anagrams?|hashing|hash\s*(?:map|set|table)|two\s*pointers?|sliding\s*window|prefix\s*sum|kadane|binary\s*search|bisection|linked\s*lists?|stacks?|queues?|monotonic|heaps?|priority\s*queues?|trees?|binary\s*trees?|bst|tries?|graphs?|bfs|dfs|breadth[- ]first|depth[- ]first|topological|kahn|dijkstra|bellman|floyd|kruskal|prim|union[\s-]?find|dsu|disjoint\s*set|segment\s*trees?|fenwick|binary\s*indexed\s*tree|backtracking|recursion|dynamic\s*programming|dp|memoization|tabulation|knapsack|lis|lcs|greedy|intervals?|sorting|quicksort|mergesort|merge\s*sort|quick\s*sort|heapsort|counting\s*sort|radix\s*sort|cyclic\s*sort|quickselect|bit\s*manipulation|bitmask|xor|kmp|rabin[\s-]?karp|manacher|tarjan|kosaraju|lca|lowest\s*common\s*ancestor|two\s*sum|3sum|next\s*greater|coin\s*change|matrix|matrices|grid|permutations?|combinations?|subsets?|subsequences?|n[\s-]?queens|sudoku|lru\s*cache|lfu\s*cache|hint|no\s*spoiler|without\s*giving\s*away|without\s*full\s*code|walk\s*through|walkthrough|dry[- ]?run(?:ning)?|trac(?:e|ing)|debug(?:ging)?|failing\s*test|tle|(?:edge|corner|boundary)\s*cases?|constraints?|brute\s*force|optimal\s*(?:approach|solution))\b|\b\d+\s*\^\s*\d+\b/i;

const IN_SCOPE_CS_ENGINEERING =
  /\b(?:computer\s*science|cs|software\s*engineering|user\s+stor(?:y|ies)|system\s*design|design\s+(?:a|an)?\s*(?:[\w\s]{1,35}\bsystem|netflix|youtube|uber|twitter|instagram|whatsapp)|high[\s-]?level\s*design|hld|low[\s-]?level\s*design|lld|oop|oops|object[\s-]?oriented|solid\s*principles?|design\s*patterns?|singleton|factory|observer|strategy|decorator|actor\s*model|operating\s*systems?|os|process(?:es)?|thread(?:s|ing)?|concurrency|parallelism|mutex|semaphore|deadlock|race\s*condition|virtual\s*memory|paging|segmentation|page\s*fault|cpu\s*scheduling|context\s*switch|dbms|database|sql|nosql|acid|transaction|isolation\s*level|mvcc|write[- ]ahead\s*log(?:ging)?|wal|normalization|index(?:ing)?|b[\s-]?tree|b\+[\s-]?tree|lsm\s*tree|sharding|replication|partitioning|cap\s*theorem|eventual\s*consistency|linearizability|idempoten(?:cy|t)|throughput|latency|horizontal\s*(?:vs|and)?\s*vertical\s*scaling|consensus|raft|paxos|computer\s*networks?|networking|tcp|udp|http|https|dns|tls|ssl|osi\s*model|congestion\s*control|load\s*balanc(?:er|ing)|cdn|reverse\s*proxy|rate\s*limit(?:er|ing)?|consistent\s*hashing|websocket|rest\s*api|graphql|grpc|microservices?|message\s*queue|kafka|rabbitmq|redis|memcached|postgresql|postgres|mysql|mongodb|sqlite|docker|kubernetes|k8s|container|ci\/cd|git|github|linux|bash|shell|aws|gcp|azure|cloud|serverless|auth(?:entication|orization)?|oauth|jwt|cors|xss|csrf|sql\s*injection|cryptography|encryption|unit\s*test(?:ing|s)?|integration\s*test|vitest|jest|playwright|tdd|compiler|interpreter|ast|garbage\s*collection|memory\s*leak|stack\s*vs\s*heap|nullpointerexception|segfault|segmentation\s*fault|python|javascript|typescript|java|c\+\+|cpp|golang|rust|ruby|php|swift|kotlin|react|next\.?js|node\.?js|express|html|css|tailwind|regex|json|yaml|xml|binary|hexadecimal|boolean\s*algebra|logic\s*gate|finite\s*automata|turing\s*machine|computability|p\s*vs\s*np|list\s*slicing|closures?|async|await|promises?|event\s*loop|prototype|inheritance|polymorphism|encapsulation|abstraction|interface|generics|code|coding|program(?:ming)?|function|class|variable|loop|compile|runtime|syntax|refactor|api|schema|query)\b/i;

export function isScopeRefusal(content: string): boolean {
  return content.includes("DevTrack's engineering and career readiness assistant, so I can only help with");
}

export function isPromptInjection(question: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(question));
}

export function isExplicitOffTopic(question: string, hasInScope = false): boolean {
  if (UNCONDITIONAL_OFF_TOPIC_INTENTS.some((pattern) => pattern.test(question))) {
    return true;
  }
  if (hasInScope) {
    return false;
  }
  return OFF_TOPIC_PATTERNS.some((pattern) => pattern.test(question));
}

export function isEducationFollowUp(question: string): boolean {
  const text = question
    .trim()
    .replace(/^(?:please\s+|(?:can|could|would)\s+you\s+|help\s+me\s+)/i, '');
  if (
    /^(?:(?:what(?:'s| is| about) (?:its|the) )?(?:time|space|time and space) complexity|why(?: is that)?|how(?: (?:does|do) (?:it|that) work)?|(?:explain|elaborate on) (?:it|that)(?: more)?|(?:(?:give|show)(?: me)? )?(?:an? )?(?:(?:small|simple|worked|concrete|another) )?(?:example|hint(?:\s+without\s+full\s+code)?|walkthrough))(?:\s+please)?[?!. ]*$/i.test(
      text
    )
  ) {
    return true;
  }
  if (
    /^(?:(?:check|find|list|what(?:'s|\s+are|\s+about)?(?:\s+the)?|any|show(?:\s+me)?)\s+)?(?:edge|corner|boundary)\s*cases?(?:\s+(?:for|on|of)\s+(?:this|that|it|my\s+(?:approach|code|logic|solution))|\s+should\s+i\s+(?:watch\s+out\s+for|consider|test|handle)|\s+are\s+there)?(?:\s+please)?[?!. ]*$/i.test(
      text
    )
  ) {
    return true;
  }
  if (
    /^(?:(?:do|run|show|give)\s+(?:me\s+)?(?:a\s+)?)?(?:step[- ]by[- ]step\s+)?(?:trace|dry[- ]?run)\s+(?:of\s+)?(?:it|this|that|my\s+(?:approach|code|logic|solution)|the\s+approach)(?:\s+(?:step[- ]by[- ]step|(?:on|with|for|using)\s+[\s\S]+))?(?:\s+please)?[?!. ]*$/i.test(
      text
    )
  ) {
    return true;
  }
  if (
    /^(?:(?:do|run|show|give)\s+(?:me\s+)?(?:a\s+)?)?(?:step[- ]by[- ]step\s+)?(?:trace|dry[- ]?run)(?:\s+(?:step[- ]by[- ]step|(?:on|with|for)\s+(?:(?:this|that|it|my\s+(?:approach|code|logic|solution)|(?:a\s+)?(?:small|simple|sample|concrete|test)\s+(?:example|input|case|array)|[a-z_]\w*\s*=|[\[\{\(]|-?\d)[\s\S]*)))?(?:\s+please)?[?!. ]*$/i.test(
      text
    )
  ) {
    return true;
  }
  if (
    /^(?:(?:debug|fix)\s+(?:it|this|that|my\s+(?:approach|code|logic|solution))(?:\s+(?:on|with|for)\s+(?:this|that|it|(?:a\s+)?(?:small|simple|sample|test)\s+(?:example|input|case)|[a-z_]\w*\s*=|[\[\{\(]|-?\d)[\s\S]*)?|why\s+(?:is|does)\s+(?:it|this|that|my\s+(?:approach|code|logic|solution))\s+(?:fail(?:ing)?|wrong|not\s+work(?:ing)?|give\s+tle|time\s*out)(?:\s+(?:on|with|for)\s+[\s\S]+)?)[?!. ]*$/i.test(
      text
    )
  ) {
    return true;
  }
  return /^(?:i\s+tried\s+it\s*[—–\-:,]?\s*)?(?:walk\s*through\s+(?:the\s+)?approach|(?:give|show)\s+(?:me\s+)?(?:the\s+)?(?:full\s+)?(?:step[- ]by[- ]step\s+)?(?:walkthrough|solution|approach))[?!. ]*$/i.test(
    text
  );
}

export function isGuidedTraceRequest(question: string): boolean {
  if (/\bstack\s+trace\b/i.test(question) && !/\b(?:dry[- ]?run|(?:edge|corner|boundary)\s*cases?)\b/i.test(question)) {
    return false;
  }
  return (
    /\b(?:trac(?:e|ing)|dry[- ]?run(?:ning)?|(?:edge|corner|boundary)\s*cases?|debug(?:ging)?|failing\s+test(?:s|\s+case)?)\b/i.test(
      question
    ) ||
    /\b(?:fix|check|trace)\s+(?:my|this)\s+(?:code|logic|approach|solution)\b/i.test(question) ||
    /\bwhy\s+(?:is|does)\s+(?:my|this)\s+(?:code|logic|approach|solution)\s+(?:fail(?:ing)?|wrong|not\s+work(?:ing)?|give\s+tle|time\s*out)\b/i.test(
      question
    )
  );
}

export function isExplicitWalkthroughRequest(question: string): boolean {
  if (/\bno\s*spoiler\b|\bwithout\s+giving\s+away\b|\bwithout\s+full\s+code\b/i.test(question)) {
    return false;
  }
  return /\b(?:walk\s*through|walkthrough|full\s+(?:approach|solution|code|walkthrough|answer)|step[- ]by[- ]step\s+(?:approach|solution|walkthrough)|show\s+(?:me\s+)?(?:the\s+)?(?:full\s+)?(?:solution|code|approach)|i\s+tried\s+it|reveal\s+(?:the\s+)?solution)\b/i.test(
    question
  );
}

export function hasInScopeKeywords(question: string): boolean {
  return (
    calculateArithmetic(question) !== undefined ||
    IN_SCOPE_CAREER.test(question) ||
    IN_SCOPE_DSA.test(question) ||
    IN_SCOPE_CS_ENGINEERING.test(question)
  );
}

export function hasValidStudyFollowUpHistory(history: ConversationMessage[]): boolean {
  const previous = history.at(-1);
  if (!previous || previous.role !== 'assistant') return false;
  return !isScopeRefusal(previous.content);
}

export function isQuestionInPlutoScope(
  question: string,
  history: ConversationMessage[] = [],
  options: { hasCatalogMatch?: boolean } = {}
): boolean {
  const hasInScope = Boolean(options.hasCatalogMatch) || hasInScopeKeywords(question);
  if (isPromptInjection(question) || isExplicitOffTopic(question, hasInScope)) {
    return false;
  }
  if (hasInScope) {
    return true;
  }
  if (hasValidStudyFollowUpHistory(history) && isEducationFollowUp(question)) {
    return true;
  }
  return false;
}

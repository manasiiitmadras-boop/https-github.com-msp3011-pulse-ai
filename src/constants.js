// ─── Design Tokens ───────────────────────────────────────────────────────────

export const COLORS = {
  background: '#080810',
  surface: '#0f0f1a',
  surfaceAlt: '#14141f',
  border: '#1e1e2e',
  textPrimary: '#f0f0f8',
  textSecondary: '#8888aa',
  textMuted: '#55557a',

  // Topic accent colors
  technical: '#00d4ff',
  enterprise: '#ff6b35',
  governance: '#39d353',
  business: '#c084fc',
  frameworks: '#fbbf24',

  // Swipe label colors
  saved: '#39d353',
  skip: '#ff4466',
};

export const TOPIC_CONFIG = {
  technical: {
    label: 'Technical & Infra',
    accent: '#00d4ff',
    gradientStart: '#00d4ff18',
    gradientEnd: '#00d4ff04',
    glowColor: '#00d4ff22',
    bgDark: '#050a12',
  },
  enterprise: {
    label: 'Enterprise AI',
    accent: '#ff6b35',
    gradientStart: '#ff6b3518',
    gradientEnd: '#ff6b3504',
    glowColor: '#ff6b3522',
    bgDark: '#120805',
  },
  governance: {
    label: 'Governance & Policy',
    accent: '#39d353',
    gradientStart: '#39d35318',
    gradientEnd: '#39d35304',
    glowColor: '#39d35322',
    bgDark: '#050d06',
  },
  business: {
    label: 'Business & Market',
    accent: '#c084fc',
    gradientStart: '#c084fc18',
    gradientEnd: '#c084fc04',
    glowColor: '#c084fc22',
    bgDark: '#0a0512',
  },
  frameworks: {
    label: 'Frameworks',
    accent: '#fbbf24',
    gradientStart: '#fbbf2418',
    gradientEnd: '#fbbf2404',
    glowColor: '#fbbf2422',
    bgDark: '#0d0a02',
  },
};

export const ALL_TOPICS = Object.keys(TOPIC_CONFIG);

export const TOPIC_LABELS = ALL_TOPICS.reduce((acc, key) => {
  acc[key] = TOPIC_CONFIG[key].label;
  return acc;
}, {});

// ─── Seed Cards ──────────────────────────────────────────────────────────────

export const SEED_CARDS = [
  {
    id: 'seed_1',
    topic: 'technical',
    headline: 'Mixture-of-Experts cuts inference cost by routing tokens selectively',
    body:
      'MoE models activate only a subset of parameters per token, dramatically reducing compute per forward pass. GPT-4 and Mixtral both use this architecture. The routing mechanism learns which expert to engage, allowing trillion-parameter models to run at the cost of much smaller dense networks. The trade-off is increased memory footprint since all experts must reside in VRAM.',
    source: 'IEEE Spectrum',
  },
  {
    id: 'seed_2',
    topic: 'enterprise',
    headline: 'Eighty-five percent of enterprise AI pilots never reach production scale',
    body:
      'McKinsey\'s 2024 State of AI report found the majority of enterprise pilots stall in proof-of-concept. The top blockers are data quality issues, unclear ROI ownership, and failure to retrain models on proprietary data. Companies that do scale share one trait: a dedicated ML engineering team separate from data science. Without a production handoff playbook, pilots become expensive demos.',
    source: 'McKinsey Quarterly',
  },
  {
    id: 'seed_3',
    topic: 'governance',
    headline: 'EU AI Act mandates conformity assessments for all high-risk systems',
    body:
      'The EU AI Act entered into force in August 2024, creating a tiered risk framework. High-risk categories include CV, credit scoring, and critical infrastructure. Providers must maintain technical documentation, register in the EU database, and conduct conformity assessments before deployment. General-purpose AI models above 10²⁵ FLOPs face additional systemic risk obligations and adversarial testing requirements.',
    source: 'Official Journal of the EU',
  },
  {
    id: 'seed_4',
    topic: 'business',
    headline: 'Global AI infrastructure spend will hit $200 billion in 2025',
    body:
      'IDC projects AI-related infrastructure—servers, storage, networking—will account for over $200B in 2025 capex, up from $92B in 2023. Hyperscalers are the primary buyers, with Microsoft, Google, and Amazon each committing north of $50B annually. This arms race is compressing GPU margins while expanding demand for custom silicon, cooling solutions, and power grid upgrades near data centers.',
    source: 'IDC Worldwide AI Infrastructure Forecast',
  },
  {
    id: 'seed_5',
    topic: 'technical',
    headline: 'RAG outperforms fine-tuning for knowledge-intensive tasks with fresh data',
    body:
      'Retrieval-Augmented Generation grounds LLM responses in retrieved documents at inference time, making it ideal for frequently updated knowledge bases. Fine-tuning bakes information into weights, which is better for style transfer and domain-specific reasoning patterns. For enterprise search, RAG wins on freshness and auditability. For code generation and specialized output format, fine-tuning still leads.',
    source: 'Arxiv / Meta AI Research',
  },
  {
    id: 'seed_6',
    topic: 'technical',
    headline: 'Context windows now exceed one million tokens, reshaping RAG architecture',
    body:
      'Gemini 1.5 Pro and Claude 3 both support million-token contexts. This shifts the RAG calculus: for datasets under that threshold, stuffing the full corpus into context is now viable. Sparse retrieval becomes less critical, but latency and cost per token remain limiting factors. Practical context windows for real-time products sit closer to 32–128K tokens due to compute cost.',
    source: 'Google DeepMind Technical Report',
  },
  {
    id: 'seed_7',
    topic: 'enterprise',
    headline: 'Shadow AI adoption grows faster than sanctioned enterprise deployments',
    body:
      'A Gartner survey found that 41% of employees use unsanctioned AI tools at work, bypassing IT procurement. This mirrors early cloud adoption patterns. The risk is data exfiltration—employees pasting confidential data into consumer LLM interfaces. Leading CISOs respond with browser extension policies and corporate LLM gateways that proxy all model traffic through a controlled API endpoint.',
    source: 'Gartner Research',
  },
  {
    id: 'seed_8',
    topic: 'governance',
    headline: 'NIST AI RMF provides voluntary but influential US federal risk framework',
    body:
      'The NIST AI Risk Management Framework, published January 2023, organizes AI risk into four core functions: Govern, Map, Measure, and Manage. While voluntary, it is referenced in US federal procurement and is shaping state-level AI legislation. The companion NIST AI RMF Playbook offers 100+ suggested actions. EU regulators have noted alignment with the AI Act\'s conformity assessment structure.',
    source: 'NIST.gov',
  },
  {
    id: 'seed_9',
    topic: 'business',
    headline: 'Vertical AI SaaS startups capture 3x higher NPS than horizontal AI tools',
    body:
      'Bessemer Venture Partners\' 2024 State of the Cloud shows vertical AI applications—built for a single industry with proprietary workflows—achieve dramatically higher user satisfaction than general-purpose copilots. Examples: Harvey for legal, Nabla for clinical notes, Samsara for fleet. Deep workflow integration, pre-trained domain models, and compliance features create switching costs that horizontal tools cannot easily replicate.',
    source: 'Bessemer Venture Partners',
  },
  {
    id: 'seed_10',
    topic: 'frameworks',
    headline: 'The four-layer agent stack separates perception, memory, planning, and action',
    body:
      'Modern AI agent architectures decompose into four layers. Perception ingests multimodal inputs. Memory combines in-context, episodic, and semantic stores. Planning uses chain-of-thought or tree-of-thought reasoning to decompose goals. Action executes through tool use, API calls, or code interpreters. Understanding which layer is failing is the key debug skill for agent engineers in 2025.',
    source: 'LangChain Blog / Conceptual Framework',
  },
];

// ─── Storage Keys ─────────────────────────────────────────────────────────────

export const STORAGE_KEYS = {
  cards: 'pulse_cards_v2',
  swipeHistory: 'pulse_swipe_history_v2',
  streak: 'pulse_streak_v2',
};

export const SECURE_STORE_KEY = 'pulse_anthropic_key';

// ─── API Config ───────────────────────────────────────────────────────────────

export const ANTHROPIC_MODEL = 'claude-sonnet-4-20250514';
export const MAX_SWIPE_HISTORY = 200;
export const LOW_CARD_THRESHOLD = 3;
export const CARDS_PER_GENERATION = 4;

// ─── Swipe Thresholds ────────────────────────────────────────────────────────

export const SWIPE_THRESHOLD = 120;
export const SWIPE_OUT_DISTANCE = 500;

export type ProfileFieldKey =
  | "fullNameBn"
  | "fullNameEn"
  | "phone"
  | "email"
  | "address"
  | "organization"
  | "designation"
  | "guardianName";

export interface GuidedUserProfile {
  fullNameBn?: string;
  fullNameEn?: string;
  phone?: string;
  email?: string;
  address?: string;
  organization?: string;
  designation?: string;
  guardianName?: string;
}

export interface LayoutSlotMap {
  heading: string;
  texts: string[];
  lists?: string[];
  tables?: string[];
  codes?: string[];
  equations?: string[];
  diagrams?: string[];
}

export interface LayoutQuestionField {
  key: string;
  labelBn: string;
  labelEn: string;
  placeholder: string;
  defaultExample: string;
  quickOptions?: string[];
  multiline?: boolean;
  profileKey?: ProfileFieldKey;
}

export interface LayoutGuide {
  layoutId: string;
  summaryBn: string;
  summaryEn: string;
  fields: LayoutQuestionField[];
  slotMap: LayoutSlotMap;
}

export const LAYOUT_GUIDES: Record<string, LayoutGuide> = {
  cornell_notes: {
    layoutId: "cornell_notes",
    summaryBn: "টপিক, মূল প্রশ্ন ও লেকচার নোট দিন — পরীক্ষার উপযোগী Cornell শিট তৈরি হবে।",
    summaryEn: "Share topic and key questions for a structured Cornell study page.",
    fields: [
      {
        key: "subject",
        labelBn: "বিষয় ও অধ্যায়ের নাম",
        labelEn: "Subject & Chapter",
        placeholder: "যেমন: HSC Physics — নিউটনীয় বলবিদ্যা",
        defaultExample: "HSC পদার্থবিজ্ঞান ১ম পত্র — অধ্যায় ৪: নিউটনীয় বলবিদ্যা",
        quickOptions: ["HSC Physics", "HSC Chemistry", "বিসিএস বিজ্ঞান", "IELTS Reading"],
      },
      {
        key: "topics",
        labelBn: "মূল প্রশ্ন বা যে অংশ বুঝতে হবে",
        labelEn: "Key Topics / Focus",
        placeholder: "যেমন: জড়তার ভ্রামক, কৌণিক ভরবেগ ও টর্ক",
        defaultExample: "নিউটনের গতিসূত্র, জড়তার ভ্রামক, কৌণিক ভরবেগ সংরক্ষণ ও কেন্দ্রমুখী বল",
        multiline: true,
      },
      {
        key: "level",
        labelBn: "শ্রেণি / পরীক্ষার স্তর",
        labelEn: "Level / Exam",
        placeholder: "যেমন: HSC Board / University",
        defaultExample: "HSC বোর্ড পরীক্ষা ও এডমিশন প্রস্তুতি",
        quickOptions: ["SSC / HSC", "University", "BCS / Job Prep"],
      },
    ],
    slotMap: {
      heading: "Cornell Study Notes — <Subject & Chapter Title>",
      texts: [
        "Top metadata bar: Subject, Today Date & Course/Topic focus",
        "Left narrow Cue column: 4-6 crisp self-test study questions",
        "Right wide Main Lecture Notes: structured core concepts, definitions & examples",
        "Bottom Summary strip: concise 3-4 line synthesis in own words",
      ],
      lists: ["4 key takeaway / exam-focus checklist items inside main notes column"],
    },
  },

  cq_mcq_sheet: {
    layoutId: "cq_mcq_sheet",
    summaryBn: "অধ্যায় ও উদ্দীপকের ধারণা দিলে পূর্ণাঙ্গ ক-খ-গ-ঘ CQ ও MCQ অনুশীলন শিট তৈরি হবে।",
    summaryEn: "Generate a complete Bangla CQ (ক-ঘ) + MCQ practice sheet.",
    fields: [
      {
        key: "subject",
        labelBn: "শ্রেণি ও বিষয়",
        labelEn: "Class & Subject",
        placeholder: "যেমন: এসএসসি বিজ্ঞান / এইচএসসি রসায়ন",
        defaultExample: "HSC জীববিজ্ঞান ২য় পত্র — পরিপাক ও শোষণ",
        quickOptions: ["SSC পদার্থবিজ্ঞান", "HSC রসায়ন", "HSC জীববিজ্ঞান", "বাংলাদেশ ও বিশ্বপরিচয়"],
      },
      {
        key: "stimulus",
        labelBn: "উদ্দীপকের মূল টপিক",
        labelEn: "Stimulus Concept",
        placeholder: "যেমন: একটি গাড়ির ত্বরণ ও ব্রেক কষার অংক",
        defaultExample: "একটি ২ কেজি ভরের বস্তু ১০ মি./সে. বেগে চলছে এবং ৪ সেকেন্ডে থামে",
      },
      {
        key: "difficulty",
        labelBn: "মান ও উত্তরসহ কিনা",
        labelEn: "Format",
        placeholder: "উত্তরসহ / শুধু অনুশীলন",
        defaultExample: "বোর্ড স্ট্যান্ডার্ড প্রশ্ন + সংক্ষিপ্ত সঠিক উত্তর ও ব্যাখ্যাসহ",
        quickOptions: ["বোর্ড প্রশ্ন + উত্তরসহ", "শুধু টেস্ট প্রশ্ন"],
      },
    ],
    slotMap: {
      heading: "সৃজনশীল (CQ) ও MCQ অনুশীলন শিট — <Subject & Topic>",
      texts: [
        "Top Stimulus card: Complete realistic Bangla উদ্দীপক paragraph with numbers/scenario",
        "Left middle card: ক) জ্ঞানমূলক ও খ) অনুধাবনমূলক সম্পূর্ণ প্রশ্ন ও উত্তর",
        "Right middle card: গ) প্রয়োগমূলক ও ঘ) উচ্চতর দক্ষতামূলক ধাপসহ সমাধান",
        "Bottom-right Score card: CQ/MCQ self-check breakdown & mark tips",
      ],
      tables: ["5x4 MCQ table: নং | MCQ প্রশ্ন | সঠিক উত্তর | সংক্ষিপ্ত ব্যাখ্যা (4 filled MCQs)"],
      lists: ["Bottom-left 3-item revision / board-marking checklist"],
    },
  },

  formula_sheet: {
    layoutId: "formula_sheet",
    summaryBn: "অধ্যায়ের নাম দিন — KaTeX সমীকরণ, প্রতীকের টেবিল ও গাণিতিক উদাহরণসহ শিট তৈরি হবে।",
    summaryEn: "Get KaTeX equations, symbol table, and solved worked example.",
    fields: [
      {
        key: "subject",
        labelBn: "বিষয় ও অধ্যায়",
        labelEn: "Subject & Chapter",
        placeholder: "যেমন: HSC Physics — চলবিদ্যুৎ / গতিবিদ্যা",
        defaultExample: "HSC পদার্থবিজ্ঞান ১ম পত্র — কাজ, শক্তি ও ক্ষমতা",
        quickOptions: ["গতিবিদ্যা (Kinematics)", "চলবিদ্যুৎ (Current)", "জৈব রসায়ন / মোল", "ক্যালকুলাস সূত্র"],
      },
      {
        key: "scope",
        labelBn: "বিশেষ সূত্র বা গাণিতিক উদাহরণ",
        labelEn: "Focus Formulas",
        placeholder: "যেমন: গতিশক্তি, বিভবশক্তি ও কর্মদক্ষতা",
        defaultExample: "গতিশক্তি, বিভবশক্তি, ক্ষমতা P=W/t ও কর্মদক্ষতার অংক",
      },
    ],
    slotMap: {
      heading: "Formula & Derivation Sheet — <Chapter Title>",
      texts: [
        "Worked Example card: Complete math problem statement + step-by-step calculation & final unit",
        "Bottom Caution sticky: Common exam unit mistakes & conditions to double-check",
      ],
      tables: ["5x4 Symbol glossary table: Symbol | Physical Quantity | SI Unit | Typical Value/Note"],
      equations: [
        "Primary KaTeX equation (valid LaTeX string)",
        "Secondary derived KaTeX equation (valid LaTeX string)",
      ],
    },
  },

  exam_revision: {
    layoutId: "exam_revision",
    summaryBn: "পরীক্ষার নাম ও তারিখ বললে অধ্যায়ভিত্তিক রিভিশন রুটিন ও মিস্টেক লগ তৈরি হবে।",
    summaryEn: "Build a chapter-wise exam mastery plan and mistake log.",
    fields: [
      {
        key: "examName",
        labelBn: "কোন পরীক্ষা?",
        labelEn: "Exam Name",
        placeholder: "যেমন: HSC Final / BCS 47th / Final Semester",
        defaultExample: "HSC ২০২৬ ফাইনাল পরীক্ষা — বিজ্ঞান বিভাগ",
        quickOptions: ["HSC / Alim Final", "SSC Board", "৪৭তম বিসিএস প্রিলি", "Bank / Govt Job"],
      },
      {
        key: "daysLeft",
        labelBn: "কত দিন বাকি ও দুর্বল বিষয়",
        labelEn: "Timeline & Weak Areas",
        placeholder: "যেমন: ৪৫ দিন বাকি, পদার্থ ও ইংরেজিতে দুর্বল",
        defaultExample: "৩০ দিন বাকি — জৈব রসায়ন, তড়িৎ চুম্বকত্ব ও ইংরেজি গ্রামারে বাড়তি সময়",
      },
    ],
    slotMap: {
      heading: "Exam Revision Mastery — <Exam & Timeline>",
      texts: ["Middle-left sticky: Specific Weak Topics & Mistake Log with targeted fixes"],
      tables: ["5x5 Chapter tracker table: Chapter | Read | Practice | Mock Score | Next Action"],
      lists: ["Middle-right 4-item past paper & flashcard revision checklist"],
      diagrams: ["4-node study workflow flow diagram (e.g. Concept -> Past Paper -> Error Fix -> Timed Mock)"],
    },
  },

  lab_report: {
    layoutId: "lab_report",
    summaryBn: "প্র্যাকটিক্যাল পরীক্ষার নাম দিন — উদ্দেশ্য, যন্ত্রপাতি, পাঠ ছক ও ফলাফলসহ রিপোর্ট তৈরি হবে।",
    summaryEn: "Complete practical lab report with apparatus, procedure, and readings table.",
    fields: [
      {
        key: "experiment",
        labelBn: "পরীক্ষণের নাম (Experiment Name)",
        labelEn: "Experiment Name",
        placeholder: "যেমন: স্লাইড ক্যালিপার্সের সাহায্যে সিলিন্ডারের আয়তন নির্ণয়",
        defaultExample: "ভার্নিয়ার স্কেল/স্লাইড ক্যালিপার্সের সাহায্যে একটি নিরেট সিলিন্ডারের আয়তন নির্ণয়",
        quickOptions: ["স্লাইড ক্যালিপার্স", "স্ক্রু-গজ", "ওহমের সূত্র যাচাই", "টাইট্রেশন (HCl vs NaOH)"],
      },
      {
        key: "studentInfo",
        labelBn: "শিক্ষার্থী ও প্রতিষ্ঠানের নাম",
        labelEn: "Student & Lab Info",
        placeholder: "নাম, রোল ও কলেজ/স্কুল",
        defaultExample: "রোল: ২৪১২, একাদশ শ্রেণি, ঢাকা কলেজ",
        profileKey: "fullNameBn",
      },
    ],
    slotMap: {
      heading: "Lab / Practical Experiment Report — <Experiment Title>",
      texts: [
        "Top-left Aim & Hypothesis sticky: Experiment objective, principle formula & student/roll meta",
        "Bottom Result & Error Analysis sticky: Computed final reading, % error & lab precautions",
      ],
      lists: ["Top-right 3-item required apparatus & materials list"],
      diagrams: ["3-node experimental setup/step workflow"],
      tables: ["4x5 Observation readings table: পর্যবেক্ষণ | পাঠ ১ | পাঠ ২ | পাঠ ৩ | গড় মান"],
    },
  },

  lesson_plan: {
    layoutId: "lesson_plan",
    summaryBn: "শ্রেণি, বিষয় ও সময় বললে শিক্ষকের পূর্ণাঙ্গ পাঠ পরিকল্পনা (Lesson Plan) তৈরি হবে।",
    summaryEn: "Full teacher lesson plan with outcomes, timing table, and homework.",
    fields: [
      {
        key: "classSubject",
        labelBn: "শ্রেণি, বিষয় ও অধ্যায়",
        labelEn: "Class & Topic",
        placeholder: "যেমন: নবম শ্রেণি — গণিত (ত্রিকোণমিতি)",
        defaultExample: "৯ম শ্রেণি — সাধারণ গণিত, অধ্যায় ৯: ত্রিকোণমিতিক অনুপাত",
        quickOptions: ["৮ম বিজ্ঞান", "৯ম গণিত", "১০ম ইংরেজি ২য় পত্র", "HSC ICT"],
      },
      {
        key: "duration",
        labelBn: "ক্লাসের সময়সীমা",
        labelEn: "Duration",
        placeholder: "যেমন: ৪৫ মিনিট",
        defaultExample: "৪৫ মিনিট (১ পিরিয়ড)",
        quickOptions: ["৪০ মিনিট", "৪৫ মিনিট", "৬০ মিনিট"],
      },
      {
        key: "teacherName",
        labelBn: "শিক্ষকের নাম ও প্রতিষ্ঠান",
        labelEn: "Teacher & School",
        placeholder: "যেমন: কামরুল হাসান, মতিঝিল মডেল স্কুল",
        defaultExample: "মো. রফিকুল ইসলাম, সহকারী শিক্ষক (গণিত)",
        profileKey: "fullNameBn",
      },
    ],
    slotMap: {
      heading: "Teacher Lesson Plan — <Class, Subject & Topic>",
      texts: [
        "Top-left Class Meta card: Class, Subject, Duration, Teacher & Date",
        "Top-mid Learning Outcomes card: 3 measurable student outcomes",
        "Top-right Teaching Aids card: physical/digital aids needed",
        "Middle Board Examples card: 2 concrete board examples / class activities",
        "Bottom Post-Class Reflection sticky: quick teacher check & follow-up note",
      ],
      tables: ["5x5 Classroom timeline table: সময় | ধাপ | শিক্ষকের কার্যক্রম | শিক্ষার্থীর কাজ | মূল্যায়ন"],
      lists: ["3-item Homework / বাড়ির কাজ tasks list"],
    },
  },

  grading_rubric: {
    layoutId: "grading_rubric",
    summaryBn: "অ্যাসাইনমেন্ট বা প্রজেক্টের নাম ও মোট নম্বর দিন — মানদণ্ডসহ রুব্রিক শিট তৈরি হবে।",
    summaryEn: "Criteria-based grading rubric with weightage and score summary.",
    fields: [
      {
        key: "taskName",
        labelBn: "কিসের মূল্যায়ন (অ্যাসাইনমেন্ট / প্রেজেন্টেশন / প্রজেক্ট)?",
        labelEn: "Assessment Subject",
        placeholder: "যেমন: বিজ্ঞান মেলা প্রজেক্ট / ইংরেজি প্রেজেন্টেশন",
        defaultExample: "বিজ্ঞান ও প্রযুক্তি সেমিনার প্রজেক্ট ও প্রেজেন্টেশন মূল্যায়ন",
        quickOptions: ["Assignment Rubric", "Presentation", "Science Project", "Viva / Practical"],
      },
      {
        key: "totalMarks",
        labelBn: "মোট নম্বর ও মূল্যায়নকারী",
        labelEn: "Total Marks & Evaluator",
        placeholder: "যেমন: ১০০ নম্বর",
        defaultExample: "মোট ১০০ নম্বর (পাস নম্বর ৪০)",
        quickOptions: ["১০০ নম্বর", "৫০ নম্বর", "২০ নম্বর"],
      },
    ],
    slotMap: {
      heading: "Grading & Assessment Rubric — <Task Title>",
      texts: [
        "Top Assessment Header: Task name, Total Marks, Scale, Evaluator & Date",
        "Bottom-left Strengths sticky: 3 clear strong points observed",
        "Bottom-mid Areas to Improve sticky: 3 actionable improvement suggestions",
        "Bottom-right Final Score & Grade card: Total marks, percentage & letter grade",
      ],
      tables: ["5x6 Rubric criteria matrix: মানদণ্ড | গুরুত্ব (%) | চমৎকার | ভালো | উন্নতি দরকার | প্রাপ্ত নম্বর"],
      lists: ["2-item grading verification steps"],
    },
  },

  assignment_sheet: {
    layoutId: "assignment_sheet",
    summaryBn: "টপিক ও জমার তারিখ দিন — প্রশ্নপত্র, উত্তর লেখার অংশ ও মার্কিং ছকসহ ওয়ার্কশিট তৈরি হবে।",
    summaryEn: "Printable homework/assignment sheet with tasks, marks & feedback.",
    fields: [
      {
        key: "topic",
        labelBn: "অ্যাসাইনমেন্টের বিষয় ও টপিক",
        labelEn: "Topic",
        placeholder: "যেমন: HSC ICT — HTML টেবিল ও লিস্ট তৈরি",
        defaultExample: "HSC ICT — ৪র্থ অধ্যায়: ওয়েব ডিজাইন ও HTML ফর্ম অনুশীলন",
        quickOptions: ["HSC ICT (HTML)", "English Writing", "Math Problem Set", "Bangla Essay"],
      },
      {
        key: "deadline",
        labelBn: "জমার শেষ তারিখ ও মোট নম্বর",
        labelEn: "Deadline & Marks",
        placeholder: "যেমন: ১০ ডিসেম্বর ২০২৬, মোট ২০ নম্বর",
        defaultExample: "জমার শেষ তারিখ: ১৩ ডিসেম্বর ২০২৬ | মোট নম্বর: ২০",
      },
    ],
    slotMap: {
      heading: "Worksheet & Homework Sheet — <Topic>",
      texts: [
        "Top Instructions & Deadline sticky: Submission date, rules & student name/ID fields",
        "Middle Work Space / Model Answer outline card: Step-by-step sample guide or draft prompt",
        "Bottom Teacher Comment sticky: Guidance, rubric reminder & doubt-clearing note",
      ],
      lists: ["4 numbered homework questions / problem prompts"],
      tables: ["4x4 Question & Marks table: Question | Max Marks | Student Score | Remarks"],
    },
  },

  project_brief: {
    layoutId: "project_brief",
    summaryBn: "ক্লায়েন্ট ও প্রজেক্টের ধরন বলুন — ডেলিভারেবল, মাইলস্টোন ও বাজেটসহ প্রপোজাল তৈরি হবে।",
    summaryEn: "Client project proposal with workflow, milestones, and scope terms.",
    fields: [
      {
        key: "project",
        labelBn: "প্রজেক্টের নাম ও কাজ",
        labelEn: "Project Scope",
        placeholder: "যেমন: ই-কমার্স ওয়েবসাইট ও বিকাশ পেমেন্ট ইন্টিগ্রেশন",
        defaultExample: "মডার্ন ই-কমার্স ওয়েবসাইট + মোবাইল অ্যাপ ও বিকাশ/এসএসএলকমার্জ পেমেন্ট ইন্টিগ্রেশন",
        quickOptions: ["E-commerce Website", "Mobile App MVP", "Brand Identity & Web", "Custom SaaS"],
      },
      {
        key: "client",
        labelBn: "ক্লায়েন্টের নাম ও আপনার এজেন্সি",
        labelEn: "Client & Agency",
        placeholder: "যেমন: ঢাকা ফ্যাশন হাউস — Projukti Labs",
        defaultExample: "ক্লায়েন্ট: দেশি স্টাইল বিডি | প্রাপক/প্রস্তুতকারী: প্রযুক্তি ল্যাবস ঢাকা",
        profileKey: "organization",
      },
      {
        key: "budget",
        labelBn: "সময় ও বাজেট (টাকায়)",
        labelEn: "Timeline & Budget",
        placeholder: "যেমন: ৪ সপ্তাহ, ৮৫,০০০ টাকা",
        defaultExample: "৪ সপ্তাহ (২৮ দিন) | মোট বাজেট: ৳৮৫,০০০",
      },
    ],
    slotMap: {
      heading: "Client Project Proposal & Brief — <Project Name>",
      texts: [
        "Top Client & Problem Statement sticky: Client details, core problem, KPI goals & agency contact",
        "Bottom Scope Boundaries & Approval card: Included revisions, out-of-scope rules & client sign-off",
      ],
      lists: ["3 key deliverables checklist items"],
      diagrams: ["4-node project execution workflow (Discovery -> Design -> Build -> QA Launch)"],
      tables: ["4x4 Milestone payment & timeline table: ধাপ | ডেলিভারেবল | সময়সীমা | পেমেন্ট"],
    },
  },

  campaign_planner: {
    layoutId: "campaign_planner",
    summaryBn: "পণ্য ও বাজেট বললে বাংলা অ্যাড কপি, টার্গেট অডিয়েন্স ও ফানেলসহ পূর্ণাঙ্গ ক্যাম্পেইন তৈরি হবে।",
    summaryEn: "Full Meta/Ads campaign plan with audience, hook, primary copy & budget table.",
    fields: [
      {
        key: "product",
        labelBn: "কোন পণ্য বা সার্ভিসের বিজ্ঞাপন?",
        labelEn: "Product / Service",
        placeholder: "যেমন: অর্গানিক মধু, অনলাইন কোর্স বা পোশাক",
        defaultExample: "সুন্দরবনের খাঁটি মধু ও সরিষার তেল কম্বো প্যাক (৳৮৯০, ফ্রি হোম ডেলিভারি)",
        quickOptions: ["ই-কমার্স পণ্য", "অনলাইন কোর্স / এডটেক", "রিয়েল এস্টেট", "সার্ভিস এজেন্সি"],
      },
      {
        key: "audience",
        labelBn: "টার্গেট ক্রেতা ও এলাকা",
        labelEn: "Target Audience",
        placeholder: "যেমন: ঢাকা ও চট্টগ্রাম, বয়স ২২-৪৫",
        defaultExample: "ঢাকা, চট্টগ্রাম ও সিলেট, বয়স ২৪-৪৫ (স্বাস্থ্যসচেতন পরিবার ও চাকরিজীবী)",
      },
      {
        key: "budget",
        labelBn: "মোট বাজেট ও মেয়াদ",
        labelEn: "Budget & Duration",
        placeholder: "যেমন: ১৫,০০০ টাকা (১৪ দিন)",
        defaultExample: "৳১৫,০০০ (প্রতিদিন ৳১,০০০+, ১৪ দিন মেয়াদ)",
      },
    ],
    slotMap: {
      heading: "Marketing & Ads Campaign Planner — <Product / Campaign Name>",
      texts: [
        "Top-left Target Audience sticky: Specific age, cities, interests & buying intent",
        "Top-mid Hook & Main Offer sticky: 3-sec scroll-stopping hook, concrete offer & urgency",
        "Top-right Conversion Funnel sticky: Ad -> Landing/Inbox -> Order Confirmation -> Retargeting",
        "Middle Primary Ad Copy & Script card: Complete Bangla Headline, Body copy & Reel visual cue",
        "Bottom A/B Test & Optimization sticky: Metrics thresholds (CTR/CPA) & winner scaling rules",
      ],
      lists: ["4-item pre-launch Pixel/CAPI/Creative QA checklist"],
      tables: ["4x5 Campaign budget table: Ad Set | Audience | Daily Budget | Expected Leads | Cost/Result"],
    },
  },

  invoice_quote: {
    layoutId: "invoice_quote",
    summaryBn: "প্রতিষ্ঠান, ক্লায়েন্ট ও পণ্যের তালিকা দিন — ভ্যাট-টোটাল, পেমেন্ট মাধ্যম ও কথায় সহ ইনভয়েস তৈরি হবে।",
    summaryEn: "Professional Bangladeshi Invoice/Quotation with bKash/Nagad/Bank details & totals.",
    fields: [
      {
        key: "vendor",
        labelBn: "আপনার প্রতিষ্ঠানের নাম ও ঠিকানা",
        labelEn: "Vendor Name",
        placeholder: "যেমন: টেকসলিউশন বিডি, বনানী, ঢাকা",
        defaultExample: "ক্রিয়েটিভ সল্যুশনস বিডি, হাউস ২৪, বনানী, ঢাকা",
        profileKey: "organization",
      },
      {
        key: "client",
        labelBn: "ক্লায়েন্ট / ক্রেতার নাম ও মোবাইল",
        labelEn: "Bill To Client",
        placeholder: "যেমন: রহমান এন্টারপ্রাইজ, মতিঝিল",
        defaultExample: "রহমান ট্রেডার্স লিমিটেড, মতিঝিল বা/এ, ঢাকা (০১৭০০-১২৩৪৫৬)",
      },
      {
        key: "items",
        labelBn: "পণ্য বা সেবাসমূহ ও দাম",
        labelEn: "Line Items & Amount",
        placeholder: "যেমন: লোগো ডিজাইন ৮০০০, ওয়েবসাইট ৩০০০০ টাকা",
        defaultExample: "ব্র্যান্ড লোগো ও গাইডলাইন (৳৮,০০০), কর্পোরেট ওয়েবসাইট ডিজাইন ও ডেভেলপমেন্ট (৳৩০,০০০), ডোমেইন ও হোস্টিং ১ বছর (৳৫,০০০)",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "INVOICE / QUOTATION — #<InvNo> (<Vendor Name>)",
      texts: [
        "Top-left FROM card: Vendor name, address, phone, email & BIN/TIN",
        "Top-right BILL TO card: Client name, company, address, invoice date & due date",
        "Bottom-left Payment Accounts sticky: Exact bKash/Nagad/Bank A/C details",
        "Bottom full-width In Words strip: Total amount in English & Bangla words + authorized note",
      ],
      tables: ["8x5 Itemized billing table: Sl | Item/Service Description | Qty | Rate (৳) | Amount (৳) with Subtotal, Discount, Grand Total"],
      lists: ["Bottom-right 3-item payment terms & advance/due schedule"],
    },
  },

  meeting_summary: {
    layoutId: "meeting_summary",
    summaryBn: "মিটিংয়ের বিষয়, অংশগ্রহণকারী ও আলোচনার পয়েন্ট দিলে সিদ্ধান্ত ও অ্যাকশন শিটসহ MoM তৈরি হবে।",
    summaryEn: "Structured Minutes of Meeting (MoM) with decisions and owner action table.",
    fields: [
      {
        key: "meetingTitle",
        labelBn: "মিটিংয়ের বিষয় ও প্রতিষ্ঠান",
        labelEn: "Meeting Topic",
        placeholder: "যেমন: Q4 সেলস রিভিউ ও নতুন ক্যাম্পেইন মিটিং",
        defaultExample: "মাসিক সেলস রিভিউ ও ডিসেম্বর ক্যাম্পেইন পরিকল্পনা সভা",
      },
      {
        key: "attendees",
        labelBn: "অংশগ্রহণকারী ও চেয়ারম্যান",
        labelEn: "Chair & Attendees",
        placeholder: "যেমন: তানভীর আহমেদ (CEO), সারাহ, রাফি",
        defaultExample: "সভাপতি: মো. তানভীর আহমেদ (সিইও) | উপস্থিত: রাফি, নুসরাত, ইমরান ও শাকিল",
        profileKey: "fullNameBn",
      },
      {
        key: "keyPoints",
        labelBn: "মূল আলোচনা ও সিদ্ধান্ত",
        labelEn: "Agenda & Decisions",
        placeholder: "যেমন: বিজ্ঞাপন বাজেট বৃদ্ধি, নতুন ডেলিভারি পার্টনার যুক্ত করা",
        defaultExample: "ডেলিভারি সময় ২৪ ঘণ্টায় নামানো, স্টিডফাস্ট ও পাঠাও পার্টনারশিপ চূড়ান্ত, ডিসেম্বরের টার্গেট ১২ লাখ টাকা",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "Minutes of Meeting (MoM) — <Meeting Subject>",
      texts: [
        "Top Meta strip: Date, Time, Venue/Link, Chair & Attendees list",
        "Mid-right Key Decisions sticky: 3-4 numbered final decisions approved",
        "Bottom sign-off line: Prepared By name, designation & next meeting date",
      ],
      lists: [
        "Mid-left 4 agenda discussion summary points",
        "Lower-bottom 2 follow-up distribution items",
      ],
      tables: ["4x5 Action Items table: Sl | Action Item | Owner | Deadline | Status"],
    },
  },

  kanban_board: {
    layoutId: "kanban_board",
    summaryBn: "প্রজেক্ট বা স্প্রিন্টের কাজগুলো বলুন — To Do, In Progress, Done ও টিম ফোকাসসহ বোর্ড তৈরি হবে।",
    summaryEn: "Visual 3-column Kanban sprint board with blockers and team allocation.",
    fields: [
      {
        key: "project",
        labelBn: "প্রজেক্ট / স্প্রিন্টের নাম",
        labelEn: "Sprint / Project Name",
        placeholder: "যেমন: Sprint #12 — পেমেন্ট গেটওয়ে রিলিজ",
        defaultExample: "Sprint #14 — কাস্টমার ড্যাশবোর্ড ও রিয়েল-টাইম রিপোর্ট",
      },
      {
        key: "tasks",
        labelBn: "কাজের তালিকা ও টিম সদস্য",
        labelEn: "Tasks & Owners",
        placeholder: "যেমন: API টেস্ট (রাকিব), UI পলিশ (সুমাইয়া)",
        defaultExample: "বিকাশ ওয়েবহুক ভেরিফিকেশন (রাকিব), ড্যাশবোর্ড চার্ট (সুমাইয়া), মোবাইল রেসপন্সিভ ফিক্স (নাহিদ)",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "Kanban Sprint Board — <Project & Sprint #>",
      texts: [
        "Left column sticky: TO DO / করণীয় (prioritized backlog tasks with owners)",
        "Middle column sticky: IN PROGRESS / চলমান (active tasks & target completion)",
        "Right column sticky: DONE / সম্পন্ন ✓ (completed tasks)",
        "Lower-right sticky: BLOCKERS & RISKS with concrete mitigation steps",
      ],
      lists: ["Lower-left 3-item Definition of Done / QA release checklist"],
      tables: ["3x4 Team focus table: Member | Focus Today | Status | ETA"],
    },
  },

  weekly_planner: {
    layoutId: "weekly_planner",
    summaryBn: "সপ্তাহের মূল লক্ষ্য ও কাজের ধরন বলুন — শনি-শুক্র ৭ দিনের পরিপূর্ণ রুটিন তৈরি হবে।",
    summaryEn: "7-day Saturday-to-Friday Bangladeshi weekly schedule & priorities.",
    fields: [
      {
        key: "goal",
        labelBn: "এই সপ্তাহের প্রধান ১টি লক্ষ্য",
        labelEn: "Weekly Theme",
        placeholder: "যেমন: IELTS মক টেস্ট ও প্রজেক্ট জমা",
        defaultExample: "IELTS Speaking ও Writing অনুশীলন + অফিসের মাসিক রিপোর্ট চূড়ান্ত",
      },
      {
        key: "routineType",
        labelBn: "দৈনন্দিন কাজের ধরন",
        labelEn: "Daily Schedule Focus",
        placeholder: "যেমন: সকাল ৯টা-৫টা অফিস, সন্ধ্যায় পড়াশোনা",
        defaultExample: "সকাল ৯টা–৫টা অফিস কাজ, সন্ধ্যা ৬:৩০–৮:৩০ ইংরেজি/স্কিল চর্চা, শুক্রবার রিভিউ ও পরিবার",
        quickOptions: ["চাকরিজীবী রুটিন", "শিক্ষার্থী রুটিন", "ফ্রিল্যান্সার/ব্যবসা"],
      },
    ],
    slotMap: {
      heading: "7-Day Weekly Planner — <Week & Goal>",
      texts: [
        "Top Weekly Theme sticky: Primary weekly focus & success metric",
        "Bottom-right Weekly Wins & Reflection sticky: Gratitude, top achievement & improvement note",
      ],
      tables: ["8x4 Seven-day schedule table (শনি–শুক্র): Day | Morning Deep Work | Afternoon Execution | Evening Wind-down"],
      lists: ["Bottom-left 4 top weekly priorities checklist"],
    },
  },

  goal_okr: {
    layoutId: "goal_okr",
    summaryBn: "আগামী ৯০ দিনের লক্ষ্য বলুন — মাইলফলক ডায়াগ্রাম ও পরিমাপযোগ্য Key Results তৈরি হবে।",
    summaryEn: "90-day Objective & Key Results (OKR) roadmap with baseline & targets.",
    fields: [
      {
        key: "objective",
        labelBn: "প্রধান ৯০ দিনের লক্ষ্য (Objective)",
        labelEn: "North Star Objective",
        placeholder: "যেমন: মাসিক আয় ১.৫ লাখ টাকায় উন্নীত করা / দক্ষতা অর্জন",
        defaultExample: "Q1 ২০২৭-এর মধ্যে মাসিক বিক্রয় ৫ লাখ টাকা থেকে ১০ লাখ টাকায় উন্নীত করা",
      },
      {
        key: "timeframe",
        labelBn: "সময়কাল ও টিম/ব্যক্তিগত",
        labelEn: "Quarter & Owner",
        placeholder: "যেমন: Q1 ২০২৭ (ব্যক্তিগত/টিম)",
        defaultExample: "Q1 ২০২৭ (জানুয়ারি–মার্চ) — গ্রোথ ও সেলস টিম",
      },
    ],
    slotMap: {
      heading: "Goal & OKR Execution Roadmap — <Quarter & Objective>",
      texts: [
        "Top North Star Objective sticky: Bold measurable objective statement & owner",
        "Bottom Risks & Mitigation sticky: 3 potential roadblocks & concrete fallback actions",
      ],
      diagrams: ["3-node quarterly milestone flow diagram"],
      tables: ["4x5 Key Results table: Key Result | Baseline | Target | Current | Owner"],
      lists: ["3-item weekly Friday OKR check-in habits"],
    },
  },

  swot_grid: {
    layoutId: "swot_grid",
    summaryBn: "ব্যবসা, আইডিয়া বা ক্যারিয়ার সিদ্ধান্তের নাম বলুন — ২×২ SWOT বিশ্লেষণ ও কৌশল তৈরি হবে।",
    summaryEn: "2x2 Strengths, Weaknesses, Opportunities & Threats strategy grid.",
    fields: [
      {
        key: "subject",
        labelBn: "কিসের ওপর SWOT বিশ্লেষণ করতে চান?",
        labelEn: "Subject / Business",
        placeholder: "যেমন: ঢাকায় নতুন ক্যাফে ব্যবসা / ফ্রিল্যান্সিং ক্যারিয়ার",
        defaultExample: "ঢাকায় অনলাইন অর্গানিক ফুড ব্র্যান্ড চালু করার ব্যবসা",
        quickOptions: ["নতুন স্টার্টআপ", "ই-কমার্স শপ", "ক্যারিয়ার সুইচ", "মোবাইল অ্যাপ আইডিয়া"],
      },
      {
        key: "context",
        labelBn: "প্রাথমিক বাজেট বা বিশেষ শক্তি",
        labelEn: "Key Strength / Context",
        placeholder: "যেমন: ৫ লাখ পুঁজি ও সরাসরি কৃষক নেটওয়ার্ক",
        defaultExample: "৩ লাখ টাকা পুঁজি, নিজস্ব ডিজিটাল মার্কেটিং দক্ষতা এবং সরাসরি উত্তরবঙ্গের সোর্সিং",
      },
    ],
    slotMap: {
      heading: "SWOT Analysis 2×2 — <Business / Decision Title>",
      texts: [
        "Top-left sticky: STRENGTHS (নিজস্ব সবলতা — 4 specific internal advantages)",
        "Top-right sticky: WEAKNESSES (নিজস্ব দুর্বলতা — 4 honest internal gaps)",
        "Bottom-left sticky: OPPORTUNITIES (বাহ্যিক সুযোগ — 4 market trends/growth areas)",
        "Bottom-right sticky: THREATS (বাহ্যিক ঝুঁকি — 4 competition/supply/policy risks)",
      ],
      lists: ["Bottom 3 SO/ST Strategic Action steps"],
    },
  },

  comparison_matrix: {
    layoutId: "comparison_matrix",
    summaryBn: "কোন ২-৩টি অপশন তুলনা করতে চান বলুন — স্কোরিং টেবিল, সুবিধা-অসুবিধা ও চূড়ান্ত সিদ্ধান্ত পাবেন।",
    summaryEn: "Weighted option comparison table with pros, cons & final recommendation.",
    fields: [
      {
        key: "options",
        labelBn: "কী কী তুলনা করবেন?",
        labelEn: "Options to Compare",
        placeholder: "যেমন: MacBook Air M3 vs ThinkPad X1 vs ASUS Zenbook",
        defaultExample: "Next.js + Cloudflare Workers vs Vercel vs VPS (Hetzner)",
        quickOptions: ["বিকাশ vs নগদ গেটওয়ে", "ল্যাপটপ তুলনা", "ফ্ল্যাট ভাড়া vs কেনা", "সরকারি vs বেসরকারি চাকরি"],
      },
      {
        key: "criteria",
        labelBn: "মূল বিবেচ্য বিষয়",
        labelEn: "Key Criteria",
        placeholder: "যেমন: খরচ, পারফরম্যান্স, সাপোর্ট",
        defaultExample: "মাসিক খরচ, স্পিড/পারফরম্যান্স, স্কেলেবিলিটি ও মেইনটেন্যান্স সহজতা",
      },
    ],
    slotMap: {
      heading: "Decision & Weighted Comparison — <Options Title>",
      texts: [
        "Top Question banner: Clear decision objective & decision maker",
        "Upper-left sticky: PROS / সুবিধাসমূহ of top recommended choice",
        "Upper-right sticky: CONS / ঝুঁকি ও সীমাবদ্ধতা to watch out for",
        "Bottom Final Verdict sticky: Data-backed winning choice & next step",
      ],
      tables: ["5x5 Weighted scoring table: Criteria | Weight | Option A | Option B | Option C"],
    },
  },

  mind_map: {
    layoutId: "mind_map",
    summaryBn: "যেকোনো একটি মূল বিষয় বলুন — ৪ শাখাবিশিষ্ট ভিজ্যুয়াল মাইন্ড ম্যাপ ও সারসংক্ষেপ তৈরি হবে।",
    summaryEn: "Visual 5-node concept mind map with detailed branch notes & synthesis.",
    fields: [
      {
        key: "centralTopic",
        labelBn: "মাইন্ড ম্যাপের মূল বিষয় কী?",
        labelEn: "Central Concept",
        placeholder: "যেমন: বাংলাদেশ থেকে ফ্রিল্যান্সিং / AI প্রোডাক্ট লঞ্চ",
        defaultExample: "ডিজিটাল মার্কেটিং ও ব্র্যান্ড গ্রোথ স্ট্র্যাটেজি ২০২৬",
      },
      {
        key: "branches",
        labelBn: "৪টি প্রধান শাখা (ঐচ্ছিক)",
        labelEn: "4 Main Branches (Optional)",
        placeholder: "যেমন: SEO, Meta Ads, কনটেন্ট, ইমেইল রিটেনশন",
        defaultExample: "কনটেন্ট মার্কেটিং, পেইড অ্যাডস, কনভার্সন ফানেল, কাস্টমার রিটেনশন",
      },
    ],
    slotMap: {
      heading: "Concept Mind Map — <Central Topic>",
      diagrams: ["5-node hub-and-spoke mind map (Center concept + 4 concise branch node labels)"],
      texts: [
        "Mid-left sticky: Detailed bullets expanding Branches 1 & 2",
        "Mid-right sticky: Detailed bullets expanding Branches 3 & 4",
        "Bottom full-width card: Core Synthesis connecting all 4 branches together",
      ],
    },
  },

  system_architecture_blueprint: {
    layoutId: "system_architecture_blueprint",
    summaryBn: "শুধু প্রজেক্টের নাম ও সংক্ষিপ্ত ফিচার দিন — AI ডায়াগ্রাম, ডেটা মডেল, API ও AI-রেডি A–Z সিস্টেম ডিজাইন তৈরি করবে।",
    summaryEn: "Complete A–Z Project & System Design Blueprint readable by both humans and coding AIs.",
    fields: [
      {
        key: "projectName",
        labelBn: "প্রজেক্টের নাম",
        labelEn: "Project Name",
        placeholder: "যেমন: TuitionBD / ClinicFlow / ShopPulse",
        defaultExample: "TuitionBD — Smart Coaching & Batch Manager",
      },
      {
        key: "coreFeatures",
        labelBn: "মূল ফিচার বা সংক্ষিপ্ত আইডিয়া",
        labelEn: "Core Features / Idea",
        placeholder: "যেমন: স্টুডেন্ট হাজিরা, ফি কালেকশন, bKash পেমেন্ট, SMS অ্যালার্ট",
        defaultExample: "স্টুডেন্ট ভর্তি ও হাজিরা, মাসিক ফি ট্র্যাকিং, bKash অনলাইন পেমেন্ট, অভিভাবক SMS ও পরীক্ষা রেজাল্ট ড্যাশবোর্ড",
        quickOptions: [
          "SaaS Dashboard + Auth + Billing",
          "E-Commerce + bKash + Inventory",
          "AI App + Chat + PDF",
          "Booking / Clinic / Coaching App",
        ],
        multiline: true,
      },
      {
        key: "techPreference",
        labelBn: "পছন্দের টেক স্ট্যাক",
        labelEn: "Preferred Tech Stack",
        placeholder: "যেমন: Next.js + Postgres + Cloudflare",
        defaultExample: "Next.js (TypeScript) + PostgreSQL (Drizzle) + Better Auth + Cloudflare Workers",
        quickOptions: [
          "Next.js + Postgres + Cloudflare",
          "React + Node + MongoDB",
          "Flutter + Supabase",
          "Python FastAPI + Postgres",
        ],
      },
      {
        key: "goalScale",
        labelBn: "লক্ষ্য ও ইউজার স্কেল",
        labelEn: "Target Scale & Phase",
        placeholder: "যেমন: MVP Launch (1K–10K users)",
        defaultExample: "MVP Launch (1K–10K active users, mobile-first Bangla + English UI)",
      },
    ],
    slotMap: {
      heading: "<Project Name> — A–Z System Design & Core Blueprint",
      texts: [
        "Project Core & Tech Stack summary (Problem, Users, Frontend, API, DB, Auth, Performance/Security targets)",
        "AI / Engineering Starter Spec sticky note (Repo layout, Env vars, Healthcheck, AI Kickoff prompt)",
      ],
      diagrams: [
        "5-node End-to-End System Architecture diagram (title + 5 concrete component labels for UI, API/Auth, Core Service, DB/Cache, Jobs/Storage/AI)",
      ],
      tables: [
        "Core Data Models & Database Schema table: Model / Table | Key Fields & Types | Relations / Index | Access / Notes (4-5 core models)",
      ],
      lists: [
        "Core Features, API Routes & Build Roadmap checklist (4-6 concrete phases/features that can be checked, added, or removed)",
      ],
    },
  },

  tech_architecture: {
    layoutId: "tech_architecture",
    summaryBn: "সিস্টেম বা সার্ভিসের নাম দিন — আর্কিটেকচার ডায়াগ্রাম, স্কিমা কোড ও লেয়ার স্পেক তৈরি হবে।",
    summaryEn: "Engineering system spec with diagram, TypeScript snippet & infra limits.",
    fields: [
      {
        key: "serviceName",
        labelBn: "সিস্টেম / ফিচারের নাম",
        labelEn: "Service Name",
        placeholder: "যেমন: bKash Webhook & Order Processing Service",
        defaultExample: "bKash Payment Webhook & Idempotent Order Queue Service",
      },
      {
        key: "stack",
        labelBn: "টেক স্ট্যাক ও কনস্ট্রেইন্ট",
        labelEn: "Tech Stack",
        placeholder: "যেমন: Next.js, Postgres, Cloudflare Workers, Zod",
        defaultExample: "TypeScript, Next.js API Routes, Drizzle Postgres, Redis/Queue, Zod",
      },
    ],
    slotMap: {
      heading: "System Architecture & Code Spec — <Service Name>",
      diagrams: ["3-node end-to-end request architecture flow"],
      codes: ["Clean TypeScript schema/contract or handler snippet"],
      tables: ["5x3 Stack layer table: Layer | Technology Choice | Hard Limit / SLA"],
      lists: ["3-item security, ownership & boundary checklist"],
      texts: ["Bottom Deployment & Rollback sticky: Env vars, migration safety & rollback command"],
    },
  },

  bug_report: {
    layoutId: "bug_report",
    summaryBn: "সমস্যার বিবরণ ও কোথায় ঘটছে বলুন — Repro স্টেপ, কোড ফিক্স ও Root-Cause লগ তৈরি হবে।",
    summaryEn: "Structured engineering bug report with repro steps and fix patch.",
    fields: [
      {
        key: "issue",
        labelBn: "কী বাগ বা এরর হচ্ছে?",
        labelEn: "Bug Description",
        placeholder: "যেমন: ২ পেজ পিডিএফ এক্সপোর্টে প্রথম পেজ দুইবার ডাউনলোড হয়",
        defaultExample: "মোবাইল ভিউপোর্টে লগইন ফর্ম সাবমিট করলে ৪২২ ভ্যালিডেশন এরর ঠিকমতো দেখায় না",
      },
      {
        key: "env",
        labelBn: "কখন ও কোন ব্রাউজার/সার্ভিসে হয়?",
        labelEn: "Environment & Severity",
        placeholder: "যেমন: Chrome Mobile, High severity",
        defaultExample: "Production / Mobile Safari & Chrome (Severity: High)",
      },
    ],
    slotMap: {
      heading: "Bug Report & Root-Cause Log — <Issue Title>",
      texts: [
        "Top-left sticky: EXPECTED BEHAVIOR + Severity badge & affected module",
        "Top-right sticky: ACTUAL BEHAVIOR + Exact symptom & console/API error",
        "Bottom sticky: ROOT CAUSE & FIX SUMMARY + prevention guard",
      ],
      codes: ["Minimal failing snippet or fixed TypeScript patch"],
      lists: [
        "3 exact reproduction steps (Step 1..3)",
        "3 post-fix QA verification items",
      ],
    },
  },

  api_spec: {
    layoutId: "api_spec",
    summaryBn: "এন্ডপয়েন্ট মেথড ও উদ্দেশ্য দিন — রিকোয়েস্ট টেবিল, JSON উদাহরণ ও এরর কোডসহ API স্পেক তৈরি হবে।",
    summaryEn: "Complete REST API endpoint contract with JSON examples & HTTP errors.",
    fields: [
      {
        key: "endpoint",
        labelBn: "এন্ডপয়েন্ট ও কাজ",
        labelEn: "Endpoint & Action",
        placeholder: "যেমন: POST /api/orders — নতুন অর্ডার তৈরি",
        defaultExample: "POST /api/v1/payments/verify — পেমেন্ট ভেরিফিকেশন ও ইনভয়েস আপডেট",
      },
      {
        key: "auth",
        labelBn: "অথেনটিকেশন ও পে-লোড ফিল্ড",
        labelEn: "Auth & Fields",
        placeholder: "যেমন: Bearer JWT, orderId, trxId, amount",
        defaultExample: "Session Cookie / Bearer Token | Fields: invoiceId, provider, trxId, amountBdt",
      },
    ],
    slotMap: {
      heading: "REST API Endpoint Specification — <METHOD /path>",
      tables: [
        "5x5 Request parameters table: Field | Location | Type | Required | Description",
        "4x3 Error responses table: HTTP Status | Error Code | Cause & Client Recovery",
      ],
      codes: [
        "Sample JSON Request body",
        "Sample JSON 200 Success Response body",
      ],
      texts: ["Bottom sticky: Auth guard, rate limit, idempotency key & timeout notes"],
    },
  },

  daily_routine: {
    layoutId: "daily_routine",
    summaryBn: "আজকের তারিখ ও প্রধান কাজ দিন — সময় ব্লকসহ সুন্দর ডেইলি ফোকাস ও রিফ্লেকশন পেজ তৈরি হবে।",
    summaryEn: "Structured daily time-blocked focus, habit tracker & gratitude log.",
    fields: [
      {
        key: "topFocus",
        labelBn: "আজকের সবচেয়ে জরুরি ২টি কাজ",
        labelEn: "Top Focus Today",
        placeholder: "যেমন: ক্লায়েন্ট প্রেজেন্টেশন তৈরি ও জিম",
        defaultExample: "ক্লায়েন্ট প্রপোজাল ফাইনাল করা এবং সন্ধ্যায় ৪৫ মিনিট হাঁটা/ব্যায়াম",
      },
      {
        key: "scheduleStart",
        labelBn: "কখন দিন শুরু ও শেষ?",
        labelEn: "Day Window",
        placeholder: "যেমন: সকাল ৬:৩০ – রাত ১১:০০",
        defaultExample: "সকাল ৬:০০টা – রাত ১০:৪৫টা",
      },
    ],
    slotMap: {
      heading: "Daily Focus & Reflection — <Date>",
      texts: [
        "Top Morning Intention sticky: Top 1 must-win priority & daily mindset intention",
        "Middle-right Evening Gratitude & Win sticky: 3 wins today & 1 thing grateful for",
        "Bottom-right Tomorrow's First Step sticky: Clear morning starter task",
      ],
      tables: ["5x4 Time Block table: সময় | Focus Activity | Priority | Done?"],
      lists: ["4 daily wellness/deen/study habit items (e.g. water, workout, deep focus, reading)"],
    },
  },

  book_notes: {
    layoutId: "book_notes",
    summaryBn: "বই, পডকাস্ট বা আর্টিকেলের নাম দিন — মূল বার্তা, প্রিয় উক্তি ও বাস্তব অ্যাকশন শিট তৈরি হবে।",
    summaryEn: "Deep book or article digest with core thesis, quotes & action steps.",
    fields: [
      {
        key: "bookTitle",
        labelBn: "বই / আর্টিকেল ও লেখকের নাম",
        labelEn: "Book / Author",
        placeholder: "যেমন: Atomic Habits — জেমস ক্লিয়ার",
        defaultExample: "Atomic Habits (অ্যাটমিক হ্যাবিটস) — জেমস ক্লিয়ার (James Clear)",
        quickOptions: ["Atomic Habits", "Deep Work", "প্যারাডক্সিক্যাল সাজিদ", "Rich Dad Poor Dad"],
      },
      {
        key: "takeaway",
        labelBn: "কোন দিকটা বেশি কাজে লাগবে?",
        labelEn: "Main Interest",
        placeholder: "যেমন: দৈনন্দিন অভ্যাস গঠন ও সময় ব্যবস্থাপনা",
        defaultExample: "১% করে প্রতিদিন উন্নতি করা এবং খারাপ অভ্যাস বদলানোর ৪টি নিয়ম",
      },
    ],
    slotMap: {
      heading: "Book / Podcast / Article Digest — <Title>",
      texts: [
        "Top-left sticky: SOURCE & CORE THESIS (Author, genre & 2-sentence main idea)",
        "Top-right sticky: MEMORABLE QUOTES (2 impactful quotes with short notes)",
        "Middle Personal Reflection sticky: Honest critique & how this applies in daily life",
      ],
      lists: [
        "4 Key Insights learned",
        "3 concrete Action Items to apply this week",
      ],
    },
  },

  budget_tracker: {
    layoutId: "budget_tracker",
    summaryBn: "মাসিক আয়, স্থায়ী খরচ ও সঞ্চয়ের লক্ষ্য দিন — পূর্ণাঙ্গ আয়-ব্যয় ও সেভিংস লেজার তৈরি হবে।",
    summaryEn: "Bangladeshi monthly income, bazar/rent expense & DPS savings ledger.",
    fields: [
      {
        key: "monthYear",
        labelBn: "কোন মাস ও সাল?",
        labelEn: "Month & Year",
        placeholder: "যেমন: ডিসেম্বর ২০২৬",
        defaultExample: "ডিসেম্বর ২০২৬",
      },
      {
        key: "income",
        labelBn: "মোট মাসিক আয় (টাকায়)",
        labelEn: "Monthly Income",
        placeholder: "যেমন: ৬৫,০০০ টাকা",
        defaultExample: "মূল বেতন ৳৫৫,০০০ + ফ্রিল্যান্সিং/অতিরিক্ত আয় ৳১৫,০০০ = মোট ৳৭০,০০০",
      },
      {
        key: "fixedCosts",
        labelBn: "প্রধান খরচ (ভাড়া, বাজার, DPS)",
        labelEn: "Major Expenses & Savings",
        placeholder: "যেমন: বাসা ভাড়া ১৮০০০, বাজার ১২০০০, DPS ৫০০০",
        defaultExample: "বাসা ভাড়া ৳১৮,০০০, গ্যাস/বিদ্যুৎ/ইন্টারনেট ৳৪,৫০০, বাজার ৳১২,০০০, মা-বাবা ৳৮,০০০, মাসিক DPS ৳১০,০০০",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "মাসিক আয়-ব্যয় ও সেভিংস লেজার — <Month & Year>",
      texts: [
        "Top-left card: TOTAL INCOME breakdown (Salary + side income = total ৳)",
        "Top-mid card: FIXED EXPENSES breakdown (Rent, utilities, family support = total ৳)",
        "Top-right card: SAVINGS / DPS card (Monthly DPS + emergency fund = total ৳)",
        "Bottom Month-End Audit sticky: Total Income vs Expense vs Net Surplus in ৳",
      ],
      tables: ["8x5 Transaction ledger: তারিখ | খাত | বিবরণ | মাধ্যম (নগদ/বিকাশ/ব্যাংক) | টাকা (৳)"],
      lists: ["3 smart monthly saving discipline rules"],
    },
  },

  bd_modern_cv: {
    layoutId: "bd_modern_cv",
    summaryBn: "আপনার পদবি, অভিজ্ঞতা, শিক্ষা ও দক্ষতা দিন — ১ পাতার পূর্ণাঙ্গ কর্পোরেট Bangladeshi CV তৈরি হবে।",
    summaryEn: "1-page A4 ATS-ready Corporate CV tailored for Bangladesh job market.",
    fields: [
      {
        key: "fullName",
        labelBn: "আপনার পূর্ণ নাম",
        labelEn: "Full Name",
        placeholder: "যেমন: Md. Arifur Rahman",
        defaultExample: "Md. Tariqul Islam",
        profileKey: "fullNameEn",
      },
      {
        key: "targetRole",
        labelBn: "কোন পদের জন্য CV?",
        labelEn: "Target Job Role",
        placeholder: "যেমন: Full Stack Developer / Executive (HR & Admin)",
        defaultExample: "Senior Executive — Digital Marketing & Brand Growth",
        quickOptions: ["Software Engineer", "Digital Marketing Executive", "Accounts & Finance", "HR & Admin"],
      },
      {
        key: "experience",
        labelBn: "অভিজ্ঞতা, শিক্ষা ও দক্ষতা",
        labelEn: "Experience, Education & Skills",
        placeholder: "যেমন: ৩ বছরের অভিজ্ঞতা, BBA (DU), Excel/Meta Ads/SEO",
        defaultExample: "৩+ বছর ডিজিটাল মার্কেটিং অভিজ্ঞতা (Projukti Commerce Ltd ও Wave Digital BD); BBA (Marketing), ঢাকা বিশ্ববিদ্যালয় (CGPA 3.68); Meta Ads, Google Analytics, SEO, Canva ও Excel",
        multiline: true,
      },
      {
        key: "contact",
        labelBn: "মোবাইল, ইমেইল ও ঠিকানা",
        labelEn: "Phone, Email & Address",
        placeholder: "+880 17XX-XXXXXX, email@domain.com, মিরপুর, ঢাকা",
        defaultExample: "+880 1711-234567 | tariqul.islam@gmail.com | Mirpur-10, Dhaka-1216",
        profileKey: "phone",
      },
    ],
    slotMap: {
      heading: "<YOUR FULL NAME IN CAPS> — <Target Job Title>",
      texts: [
        "Top Contact Bar: Phone | Email | City/Area, Bangladesh | LinkedIn | Portfolio URL",
        "Career Summary block: Compelling 3-line executive summary matching target role",
        "Core Skills & Tools card (bottom-left): Categorized Technical Skills, Tools & Analytics, Soft Skills, Languages",
        "Bottom Personal Details & References card: Father/Mother/DOB/Nationality/NID + 1 credible referee + Date & Signature",
      ],
      lists: [
        "Work Experience list (full-width): 3-4 bullet entries (Role — Company (Period): measurable impact & KPIs)",
        "Key Projects / Achievements list (bottom-right): 3 quantifiable accomplishments",
      ],
      tables: ["4x5 Academic Qualifications table: Exam/Degree | Board/University | Subject/Major | Year | CGPA/GPA (Masters/Honours, HSC, SSC)"],
    },
  },

  bd_executive_cv: {
    layoutId: "bd_executive_cv",
    summaryBn: "সাইডবার স্কিল ও মূল অভিজ্ঞতা কলামসহ প্রিমিয়াম কর্পোরেট ২-কলাম Executive CV তৈরি করুন।",
    summaryEn: "Two-column executive CV with left sidebar profile and wide experience/education column.",
    fields: [
      {
        key: "fullName",
        labelBn: "আপনার পূর্ণ নাম",
        labelEn: "Full Name",
        placeholder: "যেমন: Farhana Yasmin",
        defaultExample: "Md. Tariqul Islam",
        profileKey: "fullNameEn",
      },
      {
        key: "targetRole",
        labelBn: "পদের নাম",
        labelEn: "Designation / Role",
        placeholder: "যেমন: Assistant Manager — Operations",
        defaultExample: "Assistant Manager — Brand & Growth",
        quickOptions: ["Assistant Manager", "Team Lead", "HR Manager", "Finance Lead"],
      },
      {
        key: "experience",
        labelBn: "অভিজ্ঞতা, শিক্ষা ও মূল দক্ষতা",
        labelEn: "Experience, Education & Competencies",
        placeholder: "অভিজ্ঞতা, বিশ্ববিদ্যালয়, এবং মূল দক্ষতা লিখুন",
        defaultExample: "৫+ বছর কর্পোরেট অভিজ্ঞতা, MBA (DU), Strategic Planning, P&L, Team Leadership, Power BI",
        multiline: true,
      },
      {
        key: "contact",
        labelBn: "মোবাইল, ইমেইল ও ঠিকানা",
        labelEn: "Phone, Email & Location",
        placeholder: "+880 17XX-XXXXXX, email@domain.com, ঢাকা",
        defaultExample: "+880 1711-234567 | tariqul.islam@gmail.com | Banani, Dhaka",
        profileKey: "phone",
      },
    ],
    slotMap: {
      heading: "<FULL NAME IN CAPS> — <Senior Role / Designation>",
      texts: [
        "Left Sidebar Contact block: Phone, Email, Location, LinkedIn",
        "Left Sidebar Core Competencies block: 5-6 concise bullet skills",
        "Left Sidebar Certifications, Languages & Personal Info block",
        "Left Sidebar Reference & Declaration block",
        "Right Column Executive Profile summary (3-4 lines)",
      ],
      lists: [
        "Right Column Professional Experience list: 3-4 impact-driven roles with metrics",
        "Right Column Key Initiatives & Recognition list: 3 measurable highlights",
      ],
      tables: ["4x5 Academic Qualifications table: Degree | Institution | Major | Year | CGPA"],
    },
  },

  bd_ats_tech_cv: {
    layoutId: "bd_ats_tech_cv",
    summaryBn: "সফটওয়্যার ইঞ্জিনিয়ার, ডেভেলপার ও টেক প্রফেশনালদের জন্য ATS-ফ্রেন্ডলি প্রো টেক CV তৈরি করুন।",
    summaryEn: "Minimal ATS-ready Software & Tech Resume with stack, impact bullets, projects and certs.",
    fields: [
      {
        key: "fullName",
        labelBn: "আপনার পূর্ণ নাম",
        labelEn: "Full Name",
        placeholder: "যেমন: Tanvir Ahmed",
        defaultExample: "Tanvir Ahmed",
        profileKey: "fullNameEn",
      },
      {
        key: "targetRole",
        labelBn: "টেক পদবি",
        labelEn: "Engineering Role",
        placeholder: "যেমন: Full Stack Engineer (Next.js / Node.js)",
        defaultExample: "Full Stack Software Engineer",
        quickOptions: ["Full Stack Engineer", "Frontend Developer", "Backend Engineer", "DevOps / Cloud"],
      },
      {
        key: "experience",
        labelBn: "টেক স্ট্যাক, অভিজ্ঞতা ও প্রজেক্ট",
        labelEn: "Tech Stack, Experience & Projects",
        placeholder: "TypeScript, React, Next.js, Postgres, ৩ বছরের অভিজ্ঞতা...",
        defaultExample: "TypeScript, React, Next.js, Node.js, PostgreSQL, Docker; ৩ বছর প্রোডাকশন অভিজ্ঞতা; B.Sc. in CSE (3.72)",
        multiline: true,
      },
      {
        key: "contact",
        labelBn: "GitHub, LinkedIn, Email ও Phone",
        labelEn: "Links, Email & Phone",
        placeholder: "github.com/user, email@domain.com, +88017...",
        defaultExample: "Dhaka | +880 1711-234567 | tanvir.dev@gmail.com | github.com/tanvir-dev",
        profileKey: "phone",
      },
    ],
    slotMap: {
      heading: "<FULL NAME> — <Software / Tech Role>",
      texts: [
        "texts[0] TOP CONTACT BAR: Location · Phone · Email · GitHub · LinkedIn · Portfolio",
        "texts[1] PROFESSIONAL SUMMARY & TECHNICAL SKILLS: 2-line summary + Languages, Frameworks & UI, Cloud & Data",
        "texts[2] WORK EXPERIENCE: Bold Role | Company (Dates) + quantified impact bullets",
        "texts[3] PROJECTS: Bold Project Name | Tech Stack + outcome bullets",
        "texts[4] EDUCATION & CERTIFICATIONS: Bold Degree | University (Year) + CGPA + Certifications",
        "texts[5] LANGUAGES & AVAILABILITY: Languages + Notice Period / Work Mode",
      ],
    },
  },

  bd_photo_corporate_cv: {
    layoutId: "bd_photo_corporate_cv",
    summaryBn: "পাসপোর্ট ছবি বক্স, পার্সোনাল ডিটেইলস, শিক্ষাগত যোগ্যতা ও অভিজ্ঞতাসহ আধুনিক কর্পোরেট বিডি সিভি।",
    summaryEn: "Teal BD Corporate CV with passport photo box, personal details, education & employment history.",
    fields: [
      {
        key: "fullName",
        labelBn: "পূর্ণ নাম ও পদবি",
        labelEn: "Full Name & Target Role",
        placeholder: "যেমন: Md. Rakibul Hasan — Assistant Manager (Sales)",
        defaultExample: "Md. Rakibul Hasan",
        profileKey: "fullNameEn",
      },
      {
        key: "contact",
        labelBn: "ঠিকানা, মোবাইল, ইমেইল ও লিংকডইন",
        labelEn: "Address, Phone, Email & LinkedIn",
        placeholder: "Mirpur, Dhaka · +880 1712-345678 · email@domain.com",
        defaultExample: "Mirpur, Dhaka-1216 · +880 1712-345678 · rakibul@email.com",
        profileKey: "phone",
      },
      {
        key: "personalDetails",
        labelBn: "পিতা-মাতার নাম, জন্মতারিখ ও NID",
        labelEn: "Personal Details",
        placeholder: "Father, Mother, DOB, Marital Status, Permanent Address",
        defaultExample: "Father: Md. Abdul Hasan, Mother: Mrs. Rahima Begum, DOB: 12 Mar 1996, Nationality: Bangladeshi",
        profileKey: "guardianName",
      },
      {
        key: "experienceAndEdu",
        labelBn: "অভিজ্ঞতা, শিক্ষাগত যোগ্যতা ও ট্রেনিং",
        labelEn: "Experience, Education & Training",
        placeholder: "MBA/BBA/HSC/SSC এবং কাজের অভিজ্ঞতা লিখুন...",
        defaultExample: "MBA & BBA (DU), 5 yrs FMCG Sales & Distribution at Padma Consumer Brands, BIM Certificate",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "<FULL NAME>",
      texts: [
        "texts[0] TOP CONTACT BAR: Address · Phone · Email · LinkedIn",
        "texts[1] PASSPORT PHOTO STICKY: Keep as 'PASSPORT PHOTO (35 × 45 mm)'",
        "texts[2] CAREER OBJECTIVE: 2-3 sentence targeted objective",
        "texts[3] PERSONAL DETAILS: Father, Mother, DOB, Nationality, Marital Status, NID, Present & Permanent Address",
        "texts[4] EDUCATIONAL QUALIFICATIONS: Degree, Major, CGPA, Institute & Year",
        "texts[5] EMPLOYMENT HISTORY: Role | Company (Dates) + quantified bullet achievements",
        "texts[6] TRAINING & CERTIFICATIONS: Relevant courses and certificates",
      ],
    },
  },

  bdjobs_standard_cv: {
    layoutId: "bdjobs_standard_cv",
    summaryBn: "ছবিসহ ক্লাসিক BDJobs ফরম্যাট সিভি — একাডেমিক ও ট্রেনিং টেবিল এবং প্রেফার্ড জব ক্যাটাগরিসহ।",
    summaryEn: "Classic BDJobs Resume with photo box, 6-col academic table, certification table & career info.",
    fields: [
      {
        key: "fullName",
        labelBn: "পূর্ণ নাম",
        labelEn: "Full Name",
        placeholder: "যেমন: Md. Toufiq Ur Rahman",
        defaultExample: "Md. Toufiq Ur Rahman",
        profileKey: "fullNameEn",
      },
      {
        key: "contact",
        labelBn: "ঠিকানা, মোবাইল ও ইমেইল",
        labelEn: "Address, Mobile & Email",
        placeholder: "Nikunja-2, Dhaka-1229 · +88 019XX-XXXXXX · email@gmail.com",
        defaultExample: "Nikunja-2, Dhaka-1229 · +880 1711-234567 · toufiq@gmail.com",
        profileKey: "phone",
      },
      {
        key: "education",
        labelBn: "শিক্ষাগত যোগ্যতা ও কোর্স/সার্টিফিকেশন",
        labelEn: "Education & Certifications",
        placeholder: "B.Sc. in CSE (CGPA, Year), HSC, SSC, CCNA / Training...",
        defaultExample: "B.Sc. in CSE (AIUB, CGPA 3.54, 2023), HSC (4.80, 2019), SSC (5.00, 2017), CCNA",
        multiline: true,
      },
      {
        key: "careerPrefs",
        labelBn: "কাজের ধরন, অভিজ্ঞতা ও পছন্দের জেলা",
        labelEn: "Experience & Job Preferences",
        placeholder: "Entry/Mid Level, IT/Admin/Operations, Dhaka/Chattogram...",
        defaultExample: "Entry/Mid Level, Full Time, IT/Operations, Dhaka & Chattogram, Skills: SQL, Linux, MS Office",
      },
    ],
    slotMap: {
      heading: "<FULL NAME>",
      texts: [
        "texts[0] TOP CONTACT BAR: Address, Mobile & Email",
        "texts[1] PASSPORT PHOTO STICKY: Keep as 'PASSPORT PHOTO (35 × 45 mm)'",
        "texts[2] CAREER OBJECTIVE & SPECIAL QUALIFICATION",
        "texts[3] EMPLOYMENT HISTORY: Total experience & roles",
        "texts[4] CAREER & APPLICATION INFORMATION: Looking For, Available For, Preferred Category & District",
        "texts[5] SPECIALIZATION & LANGUAGES: Technical/Office tools & languages",
      ],
      tables: [
        "tables[0] 4x6 ACADEMIC QUALIFICATION table: Exam Title | Concentration/Major | Institute | Result | Pas.Year | Duration",
        "tables[1] 2x5 PROFESSIONAL QUALIFICATION table: Certification | Institute | Location | From | To",
      ],
    },
  },

  bd_classic_formal_cv: {
    layoutId: "bd_classic_formal_cv",
    summaryBn: "চাকরির আবেদনের জন্য ছবিসহ ক্লাসিক ফরমাল বিডি সিভি — বিস্তারিত কাজের দায়িত্ব ও ডিগ্রি বিবরণসহ।",
    summaryEn: "Classic Formal BD CV with photo box, detailed working experience, degree breakdown & computer literacy.",
    fields: [
      {
        key: "fullName",
        labelBn: "পূর্ণ নাম",
        labelEn: "Full Name",
        placeholder: "যেমন: Md. Kowsar-ul-Habib",
        defaultExample: "Md. Kowsar-ul-Habib",
        profileKey: "fullNameEn",
      },
      {
        key: "contact",
        labelBn: "ঠিকানা, মোবাইল ও ইমেইল",
        labelEn: "Address, Mobile & Email",
        placeholder: "Arambagh, Dhaka-1000 · +880 1XXX-XXXXXX · email@gmail.com",
        defaultExample: "Arambagh, Dhaka-1000 · +880 1711-234567 · kowsar@gmail.com",
        profileKey: "phone",
      },
      {
        key: "experience",
        labelBn: "কর্মঅভিজ্ঞতা (প্রতিষ্ঠান, পদবি ও দায়িত্ব)",
        labelEn: "Working Experience & Responsibilities",
        placeholder: "প্রতিষ্ঠানের নাম, পদবি, সময়কাল এবং মূল দায়িত্বগুলো লিখুন...",
        defaultExample: "Commercial Officer at American & Efird BD Ltd (2021–Present): Export docs, KPI reporting & buyer coordination",
        multiline: true,
      },
      {
        key: "educationAndIt",
        labelBn: "শিক্ষাগত যোগ্যতা ও কম্পিউটার দক্ষতা",
        labelEn: "Education & Computer Literacy",
        placeholder: "BBA/MBA/HSC/SSC (Board, Year, CGPA) ও MS Office / Software...",
        defaultExample: "BBA Accounting (UIU, CGPA 3.45, 2021), HSC Business (4.80), SSC (5.00), MS Office & SPSS",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "<FULL NAME>",
      texts: [
        "texts[0] TOP CONTACT BAR: Address, Mobile & Email",
        "texts[1] PASSPORT PHOTO STICKY: Keep as 'PASSPORT PHOTO (35 × 45 mm)'",
        "texts[2] CAREER OBJECTIVE",
        "texts[3] WORKING EXPERIENCE: Organization, Position, Location, Period & bullet Responsibilities",
        "texts[4] EDUCATIONAL QUALIFICATION: Degree-by-degree Institute, CGPA/Result, Year & Board",
        "texts[5] COMPUTER LITERACY & SPECIAL QUALIFICATION: Office tools, software & strengths",
      ],
    },
  },

  bd_biodata: {
    layoutId: "bd_biodata",
    summaryBn: "বাংলায় চাকরির বা অফিসিয়াল জমা দেওয়ার পূর্ণাঙ্গ জীবনবৃত্তান্ত (Bio-Data) তৈরি করুন।",
    summaryEn: "Official Bangla Bio-Data with personal table, academic credentials & declaration.",
    fields: [
      {
        key: "fullNameBn",
        labelBn: "আপনার পূর্ণ নাম (বাংলায়)",
        labelEn: "Full Name (Bangla)",
        placeholder: "যেমন: মো. মাহফুজুর রহমান",
        defaultExample: "মো. মাহফুজুর রহমান",
        profileKey: "fullNameBn",
      },
      {
        key: "parents",
        labelBn: "পিতা ও মাতার নাম",
        labelEn: "Father & Mother Name",
        placeholder: "পিতা: ..., মাতা: ...",
        defaultExample: "পিতা: মো. আব্দুল করিম | মাতা: মোছা. রাবেয়া বেগম",
        profileKey: "guardianName",
      },
      {
        key: "education",
        labelBn: "শিক্ষাগত যোগ্যতা (SSC, HSC, অনার্স)",
        labelEn: "Academic History",
        placeholder: "এসএসসি জিপিএ ৫.০০, এইচএসসি ৪.৮৩, বিএসসি ৩.৫০",
        defaultExample: "এসএসসি (২০১৭, ঢাকা বোর্ড, জিপিএ ৫.০০), এইচএসসি (২০১৯, ঢাকা বোর্ড, জিপিএ ৪.৮৩), বি.এ/বি.এস.সি অনার্স (২০২৪, জাতীয় বিশ্ববিদ্যালয়, সিজিপিএ ৩.৪৮)",
        multiline: true,
      },
      {
        key: "contact",
        labelBn: "ঠিকানা ও মোবাইল নম্বর",
        labelEn: "Address & Phone",
        placeholder: "ঠিকানা ও ০১৭XX-XXXXXX",
        defaultExample: "বাসা-১৮, রোড-৫, উত্তরা সেক্টর-১১, ঢাকা-১২৩০ | মোবাইল: ০১৭১২-৩৪৫৬৭৮",
        profileKey: "address",
      },
    ],
    slotMap: {
      heading: "জীবনবৃত্তান্ত / OFFICIAL BIO-DATA — <আপনার পূর্ণ নাম>",
      tables: [
        "10x2 Personal Particulars table: নাম, পিতা, মাতা, জন্ম তারিখ, জাতীয়তা, ধর্ম, রক্তের গ্রুপ, NID, স্থায়ী ঠিকানা, যোগাযোগ",
        "5x5 Academic Table: পরীক্ষার নাম | বোর্ড/বিশ্ববিদ্যালয় | বিভাগ | পাসের সাল | ফলাফল (SSC, HSC, Graduation)",
      ],
      lists: ["3-item Computer Skills, Languages & Experience summary"],
      texts: ["Bottom Declaration & Signature block: অঙ্গীকারনামা + তারিখ + আবেদনকারীর স্বাক্ষর"],
    },
  },

  cover_letter_bd: {
    layoutId: "cover_letter_bd",
    summaryBn: "পদের নাম, কোম্পানি ও আপনার মূল শক্তি দিন — পেশাদার কভার লেটার তৈরি হবে।",
    summaryEn: "Tailored Bangladeshi corporate job application & cover letter.",
    fields: [
      {
        key: "applicant",
        labelBn: "আপনার নাম ও যোগাযোগ",
        labelEn: "Your Name & Contact",
        placeholder: "নাম, ফোন ও ইমেইল",
        defaultExample: "Md. Tariqul Islam | +880 1711-234567 | tariqul@gmail.com | Dhaka",
        profileKey: "fullNameEn",
      },
      {
        key: "companyRole",
        labelBn: "কোন পদে ও কোন কোম্পানিতে আবেদন?",
        labelEn: "Role & Company",
        placeholder: "যেমন: Junior Software Engineer — Brain Station 23",
        defaultExample: "Executive — Business Operations, Square Pharmaceuticals PLC, Mohakhali, Dhaka",
      },
      {
        key: "whyFit",
        labelBn: "আপনার মূল অভিজ্ঞতা / যোগ্যতা",
        labelEn: "Key Qualifications",
        placeholder: "যেমন: ২ বছরের অভিজ্ঞতা ও প্রজেক্ট নেতৃত্ব",
        defaultExample: "৩ বছরের সাপ্লাই চেইন ও ভেন্ডর কোঅর্ডিনেশন অভিজ্ঞতা, BBA সম্পন্ন এবং SAP ও Advanced Excel-এ দক্ষতা",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "JOB APPLICATION & COVER LETTER — <Your Full Name>",
      texts: [
        "Top Contact Header: Phone | Email | City | LinkedIn",
        "Recipient & Subject Block: Today Date, To HR Head, Company Name, Address & bold Subject line",
        "Main Letter Body (LARGE central card): Complete 3-paragraph cover letter (Intro + Experience Match + Value/Interview Closing)",
        "Bottom-right Sign-off: Yours sincerely, signature space, Name & Phone",
      ],
      lists: ["Bottom-left 3-item Enclosures list (CV, NID, Academic Certificates)"],
    },
  },

  bangla_application: {
    layoutId: "bangla_application",
    summaryBn: "প্রাপক, প্রতিষ্ঠান, বিষয় ও নাম দিন — প্রমিত বাংলাদেশি ফরম্যাটে ১০০% পূর্ণাঙ্গ বাংলা আবেদনপত্র তৈরি হবে।",
    summaryEn: "Official Bangla formal application (বরাবর, বিষয়, মূল বডি ও বিনীত) with zero placeholders.",
    fields: [
      {
        key: "recipient",
        labelBn: "কার বরাবর আবেদন করবেন?",
        labelEn: "Recipient Title",
        placeholder: "যেমন: অধ্যক্ষ / প্রধান শিক্ষক / ম্যানেজার / চেয়ারম্যান",
        defaultExample: "অধ্যক্ষ",
        quickOptions: ["অধ্যক্ষ", "প্রধান শিক্ষক", "ব্যবস্থাপক (HR)", "উপজেলা নির্বাহী অফিসার", "ইউপি চেয়ারম্যান"],
      },
      {
        key: "institution",
        labelBn: "প্রতিষ্ঠানের নাম ও ঠিকানা",
        labelEn: "Institution & Address",
        placeholder: "যেমন: ঢাকা কলেজ, নিউ মার্কেট, ঢাকা-১২০৫",
        defaultExample: "ঢাকা সিটি কলেজ, ধানমন্ডি, ঢাকা-১২০৫",
        profileKey: "organization",
      },
      {
        key: "subjectReason",
        labelBn: "আবেদনের বিষয় ও সংক্ষিপ্ত কারণ",
        labelEn: "Subject & Reason",
        placeholder: "যেমন: ৩ দিনের অসুস্থতাজনিত ছুটির আবেদন / প্রশংসাপত্র পাওয়ার জন্য",
        defaultExample: "জ্বরের কারণে ৩ দিনের (০৭–০৯ ডিসেম্বর ২০২৬) অসুস্থতাজনিত ছুটির মঞ্জুরের জন্য আবেদন",
        quickOptions: [
          "অসুস্থতাজনিত ছুটির আবেদন",
          "বিনা বেতনে অধ্যয়নের আবেদন",
          "প্রশংসাপত্র / ছাড়পত্র পাওয়ার আবেদন",
          "বার্ষিক ছুটির আবেদন",
        ],
        multiline: true,
      },
      {
        key: "applicantDetails",
        labelBn: "আপনার নাম, রোল/পদবি ও মোবাইল",
        labelEn: "Your Name, ID & Phone",
        placeholder: "যেমন: মো. রায়হান আহমেদ, দ্বাদশ শ্রেণি, রোল: ১০৪, ০১৭XX-XXXXXX",
        defaultExample: "মো. রায়হান আহমেদ, দ্বাদশ শ্রেণি (বিজ্ঞান), রোল: ১০৪, মোবাইল: ০১৭১২-৩৪৫৬৭৮",
        profileKey: "fullNameBn",
      },
    ],
    slotMap: {
      heading: "আনুষ্ঠানিক আবেদনপত্র — <প্রতিষ্ঠানের নাম>",
      texts: [
        "texts[0] TOP HEADER CARD (y=114, w=full): MUST contain Date (আজকের তারিখ), 'বরাবর,', Recipient Title, Institution Name, Address AND bold 'বিষয়: ...।' line!",
        "texts[1] LARGE CENTRAL BODY CARD (y=304, h=382): MUST contain 'জনাব,', 'যথাবিহীত সম্মানপূর্বক বিনীত নিবেদন এই যে, ...' complete formal 2-paragraph body explaining reason/dates clearly + 'অতএব, মহোদয়ের নিকট আকুল আবেদন...' concluding prayer!",
        "texts[2] BOTTOM-RIGHT APPLICANT SIGNATURE CARD (y=710): MUST contain 'বিনীত নিবেদক,', signature line, Full Name, Class/Roll or Designation/Dept & Phone!",
        "texts[3] BOTTOM FOOTER STRIP (y=956): Official Office Use / সুপারিশ ও মন্তব্য line with Supervisor Signature label",
      ],
      lists: ["lists[0] BOTTOM-LEFT ATTACHMENTS CARD (y=710): 3 concrete attached documents (e.g. ডাক্তারি প্রেসক্রিপশন / আইডি কার্ড / অভিভাবকের সম্মতিপত্র)"],
    },
  },

  english_application: {
    layoutId: "english_application",
    summaryBn: "অফিস, HR বা কলেজের প্রাপক, ছুটির দিন ও কারণ দিন — ফর্মাল ইংরেজি আবেদনপত্র তৈরি হবে।",
    summaryEn: "Formal English leave or official request application with summary table.",
    fields: [
      {
        key: "recipientOrg",
        labelBn: "প্রাপকের পদবি ও প্রতিষ্ঠান",
        labelEn: "Recipient & Organization",
        placeholder: "যেমন: Head of HR, Apex Footwear Ltd, Dhaka",
        defaultExample: "The Head of Human Resources, Grameen Digital Solutions Ltd, Banani, Dhaka-1213",
        profileKey: "organization",
      },
      {
        key: "reasonDates",
        labelBn: "আবেদনের ধরন, তারিখ ও মোট দিন",
        labelEn: "Request Type & Dates",
        placeholder: "যেমন: Casual Leave, 10–12 Dec 2026 (3 Days) — পারিবারিক অনুষ্ঠান",
        defaultExample: "Medical / Sick Leave from 08 Dec 2026 to 10 Dec 2026 (3 Days) due to viral fever and doctor's advised rest",
        quickOptions: ["Medical Leave (3 Days)", "Casual Leave (2 Days)", "Salary Certificate Request", "NOC Request"],
      },
      {
        key: "applicant",
        labelBn: "আপনার নাম, পদবি/আইডি ও হ্যান্ডওভার সহকর্মী",
        labelEn: "Applicant & Backup",
        placeholder: "যেমন: Sadia Afrin, Senior Officer (ID: EMP-204), Backup: Rafiq",
        defaultExample: "Sadia Afrin, Senior Officer — Operations (ID: EMP-204), Phone: +880 1711-987654, Handover to: Mr. Rafiqul Islam",
        profileKey: "fullNameEn",
      },
    ],
    slotMap: {
      heading: "OFFICIAL REQUEST / LEAVE APPLICATION — <Organization>",
      texts: [
        "texts[0] TOP ADDRESS & SUBJECT CARD: Date, Ref No, To Recipient, Organization, Address & bold Subject line",
        "texts[1] LARGE BODY CARD: Respected Sir/Madam, complete 2-paragraph formal request + coverage/handover assurance + closing request",
        "texts[2] BOTTOM-LEFT SUBMITTED BY CARD: Signature, Full Name, Designation, Employee/Student ID, Phone",
        "texts[3] BOTTOM-RIGHT HR/AUTHORITY APPROVAL CARD: Approval checkboxes, remarks & authorized signature line",
      ],
      tables: ["3x5 Leave/Request breakdown table: Request Type | Period/Dates | Total Days | Backup Person | Phone"],
    },
  },

  noc_experience_cert: {
    layoutId: "noc_experience_cert",
    summaryBn: "কর্মচারীর নাম, পদবি, কাজের সময়কাল ও প্রতিষ্ঠানের নাম দিন — অফিশিয়াল NOC বা অভিজ্ঞতা সনদ তৈরি হবে।",
    summaryEn: "Official Bangladesh Company NOC or Experience Verification Certificate.",
    fields: [
      {
        key: "certType",
        labelBn: "সার্টিফিকেটের ধরন",
        labelEn: "Certificate Type",
        placeholder: "NOC (পাসপোর্ট/ভিসা) নাকি Experience Certificate?",
        defaultExample: "Experience Certificate (অভিজ্ঞতার সনদপত্র)",
        quickOptions: ["Experience Certificate", "NOC for Passport / Visa", "Salary & Employment Certificate"],
      },
      {
        key: "company",
        labelBn: "প্রতিষ্ঠানের পূর্ণ নাম ও ঠিকানা",
        labelEn: "Company & Address",
        placeholder: "যেমন: Projukti Labs Ltd, House 12, Dhanmondi, Dhaka",
        defaultExample: "Projukti Tech Ltd, House-42, Road-7, Dhanmondi, Dhaka-1205",
        profileKey: "organization",
      },
      {
        key: "employee",
        labelBn: "কর্মীর নাম, পদবি ও চাকরির মেয়াদ",
        labelEn: "Employee, Role & Tenure",
        placeholder: "যেমন: Md. Hasan Mahmud, Software Engineer (Jan 2023 – Nov 2026)",
        defaultExample: "Md. Hasan Mahmud (NID: 1996452810923), Software Engineer, served from 01 Jan 2023 to 30 Nov 2026",
        profileKey: "fullNameEn",
      },
      {
        key: "signatory",
        labelBn: "স্বাক্ষরকারী HR / পরিচালকের নাম",
        labelEn: "Authorized Signatory",
        placeholder: "যেমন: Farhana Yasmin, Head of HR",
        defaultExample: "Farhana Yasmin, Head of Human Resources & Admin",
      },
    ],
    slotMap: {
      heading: "<COMPANY FULL NAME IN CAPS>",
      texts: [
        "texts[0] LETTERHEAD SUBHEADER: Registered Office Address, Hotline, Email & Website",
        "texts[1] REF & DATE STRIP: Official Ref No & Issue Date",
        "texts[2] MAIN BODY CARD: Bold 'TO WHOM IT MAY CONCERN — <TITLE>' + complete formal certification paragraphs praising character, conduct & duties",
        "texts[3] BOTTOM VERIFICATION SIGNATORY CARD: Issued & Verified By signatory name, title, company seal space & phone",
      ],
      tables: ["5x2 Employee verification summary table: Employee Name, NID/ID, Designation, Tenure, Status/Conduct"],
    },
  },

  cash_memo_voucher: {
    layoutId: "cash_memo_voucher",
    summaryBn: "দোকান বা প্রতিষ্ঠানের নাম, ক্রেতা এবং পণ্য-দামের তালিকা দিন — বাংলা ক্যাশ মেমো / ভাউচার তৈরি হবে।",
    summaryEn: "Ready-to-print Bangladeshi Cash Memo / Receipt Voucher with In-Words total.",
    fields: [
      {
        key: "shopName",
        labelBn: "প্রতিষ্ঠান / দোকানের নাম ও ঠিকানা",
        labelEn: "Shop / Business Name",
        placeholder: "যেমন: নিউ আলফা ট্রেডার্স, নিউ মার্কেট, ঢাকা",
        defaultExample: "মেসার্স বসুন্ধরা এন্টারপ্রাইজ, এলিফ্যান্ট রোড, ঢাকা-১২০৫",
        profileKey: "organization",
      },
      {
        key: "customer",
        labelBn: "ক্রেতা / গ্রাহকের নাম ও মোবাইল",
        labelEn: "Customer / Payee",
        placeholder: "যেমন: মো. জামাল উদ্দিন, ০১৭XX-XXXXXX",
        defaultExample: "মো. জামাল উদ্দিন, উত্তরা, ঢাকা | মোবাইল: ০১৮১১-৪৫৬৭৮৯",
      },
      {
        key: "items",
        labelBn: "পণ্যসমূহ, পরিমাণ ও দর",
        labelEn: "Items & Prices",
        placeholder: "যেমন: স্টিল র‍্যাক ২টি ৩৫০০ করে, অফিস চেয়ার ১টি ৬৫০০",
        defaultExample: "হেভি-ডিউটি অফিস চেয়ার ২টি × ৳৬,৫০০ = ৳১৩,০০০ | ল্যাপটপ স্ট্যান্ড ৩টি × ৳১,২০০ = ৳৩,৬০০ | ওয়্যারলেস মাউস ৪টি × ৳৮৫০ = ৳৩,৪০০ (মোট ৳২০,০০০, অগ্রিম ৳১৫,০০০, বাকি ৳৫,০০০)",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "ক্যাশ মেমো / পেমেন্ট ভাউচার — <Shop / Business Name>",
      texts: [
        "texts[0] TOP ADDRESS BAR: Full Shop Address, Hotline, Email & BIN/Trade License",
        "texts[1] LEFT BILL-TO CARD: Customer/Payee Name, Company, Address & Phone",
        "texts[2] RIGHT VOUCHER META CARD: Memo No, Today Date, Payment Mode (নগদ/বিকাশ/ব্যাংক)",
        "texts[3] IN-WORDS & TOTAL STRIP: Total Amount in Bangla Words + Paid/Due Note",
        "texts[4] SIGNATURE LEFT: গ্রাহক / প্রাপকের স্বাক্ষর",
        "texts[5] SIGNATURE MID: প্রস্তুতকারক / ক্যাশিয়ার",
        "texts[6] SIGNATURE RIGHT: অনুমোদিত স্বাক্ষর ও সিল",
      ],
      tables: ["9x5 Itemized cash memo table: নং | পণ্যের বিবরণ | পরিমাণ | দর (৳) | মোট টাকা (৳) including Subtotal, Paid & Balance Due"],
    },
  },

  rent_service_agreement: {
    layoutId: "rent_service_agreement",
    summaryBn: "বাড়িভাড়া বা সার্ভিস চুক্তির দুই পক্ষের নাম, ভাড়া/ফি, অগ্রিম ও মেয়াদ দিন — বাংলা চুক্তিপত্র তৈরি হবে।",
    summaryEn: "Bangladeshi Flat Rent / Commercial Service Legal Agreement with terms & witness.",
    fields: [
      {
        key: "agreementType",
        labelBn: "চুক্তির ধরন",
        labelEn: "Agreement Type",
        placeholder: "আবাসিক ফ্ল্যাট ভাড়া নাকি সার্ভিস/দোকান ভাড়া?",
        defaultExample: "আবাসিক ফ্ল্যাট ভাড়া চুক্তিপত্র (House Rent Agreement)",
        quickOptions: ["আবাসিক ফ্ল্যাট ভাড়া", "অফিস / দোকান ভাড়া", "ব্যবসায়িক সার্ভিস চুক্তি"],
      },
      {
        key: "party1",
        labelBn: "১ম পক্ষ (মালিক / সার্ভিস দাতা, পিতা, NID)",
        labelEn: "1st Party (Owner/Provider)",
        placeholder: "নাম, পিতার নাম, NID ও ঠিকানা",
        defaultExample: "হাজী মো. আবুল কালাম, পিতা: মৃত আব্দুর রশিদ, NID: ১৯৬৫১২৩৪৫৬৭৮৯, রোড-৮, মিরপুর-১২, ঢাকা",
      },
      {
        key: "party2",
        labelBn: "২য় পক্ষ (ভাড়াটিয়া / ক্লায়েন্ট, পিতা, NID)",
        labelEn: "2nd Party (Tenant/Client)",
        placeholder: "নাম, পিতার নাম, NID ও মোবাইল",
        defaultExample: "মো. রাশেদুল হক, পিতা: শামসুল হক, NID: ১৯৯২৯৮৭৬৫৪৩২১, মোবাইল: ০১৭১৫-৬৭৮৯০১",
        profileKey: "fullNameBn",
      },
      {
        key: "rentTerms",
        labelBn: "মাসিক ভাড়া/ফি, অগ্রিম (Advance) ও মেয়াদ",
        labelEn: "Rent, Advance & Tenure",
        placeholder: "যেমন: মাসিক ১৮,০০০ টাকা, অগ্রিম ৩৬,০০০ টাকা, মেয়াদ ২ বছর",
        defaultExample: "মাসিক ভাড়া ৳২২,০০০ (গ্যাস/বিদ্যুৎ/পানি আলাদা), অগ্রিম জামানত ৳৪৪,০০০, মেয়াদ ২ বছর (০১ জানুয়ারি ২০২৭ থেকে), নোটিশ ২ মাস",
      },
    ],
    slotMap: {
      heading: "বাড়িভাড়া / সার্ভিস চুক্তিপত্র (LEGAL AGREEMENT) — <Location / Purpose>",
      texts: [
        "texts[0] LEFT CARD (১ম পক্ষ): Complete Landlord/Provider Name, Father Name, NID, Address & Phone",
        "texts[1] RIGHT CARD (২য় পক্ষ): Complete Tenant/Client Name, Father Name, NID, Permanent Address & Phone",
        "texts[2] BOTTOM-LEFT SIGNATURE: ১ম পক্ষের স্বাক্ষর ও তারিখ + সাক্ষী ১ নাম/মোবাইল",
        "texts[3] BOTTOM-RIGHT SIGNATURE: ২য় পক্ষের স্বাক্ষর ও তারিখ + সাক্ষী ২ নাম/মোবাইল",
      ],
      tables: ["6x2 Key Clauses Summary Table: সম্পত্তি/সার্ভিস বিবরণ, মাসিক ভাড়া/ফি, অগ্রিম জামানত, মেয়াদ, নোটিশ পিরিয়ড"],
      lists: ["6 binding legal terms & utility/maintenance obligations in Bangla"],
    },
  },

  office_notice_circular: {
    layoutId: "office_notice_circular",
    summaryBn: "প্রতিষ্ঠানের নাম, নোটিশের বিষয় ও নির্দেশনা দিন — স্মারক নম্বরসহ আনুষ্ঠানিক অফিস সার্কুলার তৈরি হবে।",
    summaryEn: "Official Office Notice / Circular with Memo Ref, action table & copy distribution.",
    fields: [
      {
        key: "orgName",
        labelBn: "প্রতিষ্ঠান / কলেজ / অফিসের নাম",
        labelEn: "Organization Name",
        placeholder: "যেমন: স্কয়ার লজিস্টিকস লিমিটেড / ঢাকা রেসিডেনসিয়াল কলেজ",
        defaultExample: "মেঘনা কর্পোরেশন লিমিটেড — প্রধান কার্যালয়, গুলশান-১, ঢাকা",
        profileKey: "organization",
      },
      {
        key: "subject",
        labelBn: "নোটিশ বা সার্কুলারের মূল বিষয়",
        labelEn: "Notice Subject",
        placeholder: "যেমন: শীতকালীন অফিস সময়সূচি পরিবর্তন / বিজয় দিবস কর্মসূচি",
        defaultExample: "মহান বিজয় দিবস উদযাপন ও ১৬ ডিসেম্বর ২০২৬ সরকারি ছুটি সংক্রান্ত বিজ্ঞপ্তি",
        quickOptions: ["অফিস সময়সূচি পরিবর্তন", "সরকারি ছুটি সংক্রান্ত বিজ্ঞপ্তি", "বার্ষিক ইনভেন্টরি ও অডিট", "পরীক্ষার রুটিন নোটিশ"],
      },
      {
        key: "directives",
        labelBn: "মূল নির্দেশনাবলী",
        labelEn: "Key Directives",
        placeholder: "কাদের জন্য প্রযোজ্য এবং কী করণীয়?",
        defaultExample: "সকল বিভাগীয় কর্মীদের জন্য ১৫ ডিসেম্বর বিকাল ৩টায় অডিটোরিয়ামে আলোচনা সভা এবং ১৬ ডিসেম্বর অফিস ছুটি থাকবে; জরুরি সাপোর্ট টিম অনলাইনে সক্রিয় থাকবে।",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "<প্রতিষ্ঠান / অফিসের নাম> — আনুষ্ঠানিক নোটিশ / সার্কুলার",
      texts: [
        "texts[0] MEMO & REF BAR: স্মারক/Memo Ref, প্রকাশের তারিখ & প্রেরক বিভাগ",
        "texts[1] SUBJECT & INTRO CARD: Bold 'বিষয়: ...' + formal introductory Bangla circular paragraph",
        "texts[2] BOTTOM-LEFT DISTRIBUTION LIST: অনুলিপি (সদয় অবগতি ও ব্যবস্থা গ্রহণের জন্য ১..৩)",
        "texts[3] BOTTOM-RIGHT AUTHORITY SIGN: কর্তৃপক্ষের আদেশক্রমে, স্বাক্ষরকারী নাম, পদবি ও প্রতিষ্ঠান",
      ],
      tables: ["4x4 Directives & Timeline table: ক্রম | নির্দেশনা / কার্যক্রম | সংশ্লিষ্ট বিভাগ | কার্যকর তারিখ"],
      lists: ["2-item notice board display & digital group circulation confirmations"],
    },
  },

  daily_attendance_handover: {
    layoutId: "daily_attendance_handover",
    summaryBn: "শাখা, তারিখ, কর্মী তালিকা ও ক্যাশ বিবরণ দিন — দৈনিক হাজিরা ও শিফট হ্যান্ডওভার লগ তৈরি হবে।",
    summaryEn: "Daily staff attendance, shift handover tasks & closing cash log.",
    fields: [
      {
        key: "branchShift",
        labelBn: "শাখা, তারিখ ও শিফট",
        labelEn: "Branch, Date & Shift",
        placeholder: "যেমন: উত্তরা শোরুম, মর্নিং শিফট",
        defaultExample: "ধানমন্ডি ফ্ল্যাগশিপ শোরুম — সকাল–বিকাল শিফট (সকাল ৯টা – সন্ধ্যা ৬টা)",
        profileKey: "organization",
      },
      {
        key: "staffList",
        labelBn: "কর্মীদের নাম (কমা দিয়ে)",
        labelEn: "Staff Names",
        placeholder: "যেমন: রাশেদ (ম্যানেজার), সুজন, তানিয়া, করিম",
        defaultExample: "রাশেদুল ইসলাম (ব্রাঞ্চ ম্যানেজার), তানিয়া আক্তার (ক্যাশিয়ার), সুজন মিয়া (সেলস), নাহিদ হাসান (ডেলিভারি), করিম উদ্দীন (সিকিউরিটি)",
      },
      {
        key: "cashInfo",
        labelBn: "দৈনিক ক্যাশ হিসাব ও পরবর্তী শিফটের কাজ",
        labelEn: "Cash & Pending Tasks",
        placeholder: "প্রারম্ভিক ক্যাশ, বিক্রি, খরচ, হস্তান্তর ক্যাশ",
        defaultExample: "প্রারম্ভিক ক্যাশ ৳১০,০০০, নগদ বিক্রি ৳৪৮,৫০০, নগদ খরচ ৳২,৫০০, ক্লোজিং ক্যাশ হস্তান্তর ৳৫৬,০০০; অনলাইন ১৫টি পার্সেল কুরিয়ারে পাঠানো বাকি",
      },
    ],
    slotMap: {
      heading: "দৈনিক স্টাফ হাজিরা ও শিফট হ্যান্ডওভার — <তারিখ ও শাখা>",
      texts: [
        "texts[0] TOP SHIFT HEADER: Date, Branch/Showroom, Shift timing & Supervisor Name",
        "texts[1] LOWER-RIGHT CLOSING CASH CARD: প্রারম্ভিক ক্যাশ, মোট বিক্রি, খরচ, নিট ক্লোজিং ক্যাশ & bKash/Bank total",
        "texts[2] BOTTOM HANDOVER SIGN-OFF: Outgoing & Incoming shift in-charge signatures & condition remarks",
      ],
      tables: ["7x7 Staff Attendance table: নং | কর্মীর নাম | পদবি | আগমন | প্রস্থান | অবস্থা | স্বাক্ষর"],
      lists: ["LOWER-LEFT 4 pending tasks passed cleanly to next shift"],
    },
  },

  purchase_order_bd: {
    layoutId: "purchase_order_bd",
    summaryBn: "সরবরাহকারী (Vendor), ক্রেতা ও পণ্যের তালিকা দিন — প্রফেশনাল Purchase Order (ক্রয়াদেশ) তৈরি হবে।",
    summaryEn: "Corporate Purchase Order (PO) with supplier, delivery & 3-stage signoff.",
    fields: [
      {
        key: "vendor",
        labelBn: "সরবরাহকারীর (Vendor) নাম ও ঠিকানা",
        labelEn: "Vendor Details",
        placeholder: "যেমন: স্টার টেক লিমিটেড, মাল্টিপ্ল্যান সেন্টার, ঢাকা",
        defaultExample: "রহিম কর্পোরেশন সাপ্লাইস লি., মতিঝিল বা/এ, ঢাকা (০১৭১৩-০০১১২২)",
      },
      {
        key: "buyer",
        labelBn: "ক্রেতা (আপনার প্রতিষ্ঠান) ও ডেলিভারি ঠিকানা",
        labelEn: "Buyer & Ship To",
        placeholder: "যেমন: গ্রিনটেক অফিস, বনানী রোড ১১, ঢাকা",
        defaultExample: "প্রযুক্তি ল্যাবস বিডি, রোড-১২, বনানী, ঢাকা-১২১৩ | ডেলিভারি তারিখ: ১০ ডিসেম্বর ২০২৬",
        profileKey: "organization",
      },
      {
        key: "items",
        labelBn: "ক্রয়কৃত পণ্য, একক ও দাম",
        labelEn: "PO Line Items",
        placeholder: "যেমন: লেজার প্রিন্টার ২টি ২৩০০০ করে, A4 কাগজ ৫০ রিম ৪৫০ করে",
        defaultExample: "HP LaserJet প্রিন্টার ২টি (৳২২,৫০০ করে), বসুন্ধরা A4 কাগজ ৮০ GSM ৬০ রিম (৳৪৮০ করে), ব্ল্যাক টোনার ৪টি (৳১,৮০০ করে)",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "PURCHASE ORDER / ক্রয়াদেশ — #<PO Number>",
      texts: [
        "texts[0] TOP-LEFT VENDOR CARD: Supplier Company, Contact Person, Address, Phone & BIN",
        "texts[1] TOP-RIGHT SHIP-TO & PO DETAILS CARD: Buyer Company, Delivery Address, PO Date & Delivery Deadline",
        "texts[2] BOTTOM SIGN 1: প্রস্তুতকারক (Prepared By)",
        "texts[3] BOTTOM SIGN 2: যাচাইকারী (Accounts/Audit)",
        "texts[4] BOTTOM SIGN 3: অনুমোদনকারী (Approved By)",
      ],
      tables: ["7x6 Purchase items table: Sl | Item/Specification | Unit | Qty | Unit Price (৳) | Total (৳) incl. VAT & Grand Total"],
      lists: ["3-item delivery & invoice submission compliance terms"],
    },
  },

  employee_appointment_offer: {
    layoutId: "employee_appointment_offer",
    summaryBn: "কোম্পানি, প্রার্থী, পদবি ও বেতন কাঠামো দিন — অফিশিয়াল Appointment & Offer Letter তৈরি হবে।",
    summaryEn: "Formal Bangladesh corporate Offer / Appointment Letter with salary breakup.",
    fields: [
      {
        key: "company",
        labelBn: "কোম্পানির নাম ও ঠিকানা",
        labelEn: "Company & Address",
        placeholder: "যেমন: প্রগতি সফটওয়্যার লিমিটেড, গুলশান-২, ঢাকা",
        defaultExample: "ভিশন ডিজিটাল সার্ভিসেস লি., গুলশান-২, ঢাকা-১২১২",
        profileKey: "organization",
      },
      {
        key: "candidate",
        labelBn: "মনোনীত প্রার্থীর নাম, পদবি ও যোগদানের তারিখ",
        labelEn: "Candidate, Role & Joining Date",
        placeholder: "যেমন: নুসরাত জাহান, HR Executive, যোগদান ০১ জানুয়ারি ২০২৭",
        defaultExample: "Ms. Nusrat Jahan, Designation: Executive — Human Resources, Joining Date: 01 January 2027 (6 months probation)",
      },
      {
        key: "salary",
        labelBn: "মাসিক মোট বেতন ও অন্যান্য সুবিধা",
        labelEn: "Monthly Gross Salary",
        placeholder: "যেমন: ৪০,০০০ টাকা + ২টি উৎসব বোনাস",
        defaultExample: "মোট মাসিক বেতন ৳৪০,০০০ (Basic ৳২৪,০০০, House Rent ৳১০,০০০, Medical ৳৪,০০০, Conveyance ৳২,০০০) + ২টি উৎসব বোনাস",
      },
    ],
    slotMap: {
      heading: "<COMPANY NAME> — APPOINTMENT & OFFER LETTER",
      texts: [
        "texts[0] TOP REF & RECIPIENT CARD: Ref No, Date, Candidate Full Name, Address & Phone",
        "texts[1] APPOINTMENT BODY CARD: Dear <Candidate>, formal job offer, reporting manager, job location, probation period & welcome message",
        "texts[2] BOTTOM-LEFT COMPANY SIGNATORY: For <Company Name>, Authorized HR Signature, Name & Seal",
        "texts[3] BOTTOM-RIGHT CANDIDATE ACCEPTANCE: Acceptance statement, Candidate Signature, NID & Date",
      ],
      tables: ["5x3 Salary Breakdown table: Salary Component | Monthly Amount (৳) | Remarks (Basic, House Rent, Medical, Conveyance, Gross Total)"],
      lists: ["3 key employment terms: working hours (Sun-Thu), leave policy & notice period"],
    },
  },

  police_bank_application: {
    layoutId: "police_bank_application",
    summaryBn: "থানা জিডি, ব্যাংক অ্যাকাউন্ট/চেকবই বা NID/সরকারি সেবার আবেদনপত্র (রেফারেন্স টেবিলসহ) তৈরি করুন।",
    summaryEn: "Official Bangladesh Bank, Thana GD or NID/Govt service application with ref table.",
    fields: [
      {
        key: "serviceTarget",
        labelBn: "কোথায় ও কীসের জন্য আবেদন?",
        labelEn: "Authority & Purpose",
        placeholder: "যেমন: ব্রাঞ্চ ম্যানেজার, ডাচ-বাংলা ব্যাংক — এটিএম কার্ড ও স্টেটমেন্টের আবেদন",
        defaultExample: "ব্রাঞ্চ ম্যানেজার, ডাচ-বাংলা ব্যাংক পিএলসি (মিরপুর শাখা) — ডেবিট কার্ড পুনঃইস্যু ও ৬ মাসের ব্যাংক স্টেটমেন্টের জন্য আবেদন",
        quickOptions: ["ব্যাংক কার্ড/চেকবই আবেদন", "থানায় হারানো জিডি (GD)", "NID সংশোধন আবেদন", "পৌরসভা/সিটি ট্রেড লাইসেন্স"],
      },
      {
        key: "applicantDetails",
        labelBn: "আবেদনকারীর নাম, পিতা, ঠিকানা ও মোবাইল",
        labelEn: "Applicant Details",
        placeholder: "নাম, পিতার নাম, ঠিকানা, মোবাইল",
        defaultExample: "মো. সাকিব আল হাসান, পিতা: মো. জহিরুল ইসলাম, ঠিকানা: মিরপুর-১০, ঢাকা, মোবাইল: ০১৭১২-৯৯৮৮৭৭",
        profileKey: "fullNameBn",
      },
      {
        key: "refIds",
        labelBn: "NID / অ্যাকাউন্ট নম্বর / গুরুত্বপূর্ণ রেফারেন্স",
        labelEn: "NID / Account / Reference No",
        placeholder: "যেমন: A/C: 115.105.004821, NID: 1994471209876",
        defaultExample: "অ্যাকাউন্ট নং: ১১৫.১০৫.০০৪৮২১২ | এনআইডি নং: ১৯৯৪৪৭১২০৯৮৭৬ | ঘটনা/তারিখ: ০৫ ডিসেম্বর ২০২৬",
      },
    ],
    slotMap: {
      heading: "ব্যাংক / এনআইডি / সরকারি সেবা আবেদনপত্র — <Authority / Office>",
      texts: [
        "texts[0] TOP TO & SUBJECT CARD: Date, বরাবর (OC/Bank Manager/Election Officer), Office/Branch, District & bold Subject",
        "texts[1] MIDDLE APPLICATION BODY CARD: মহোদয়, যথাবিহীত সম্মানপূর্বক নিবেদন, clear factual explanation referring to NID/A/C & concluding legal prayer",
        "texts[2] BOTTOM SIGNATURE BLOCK: বিনীত নিবেদক, signature, Full Name, NID & Mobile",
      ],
      tables: ["5x2 Applicant Reference Table: পূর্ণ নাম, পিতার নাম, হিসাব/NID নং, ঠিকানা ও মোবাইল"],
      lists: ["3 attached mandatory documents (NID photocopy, photo/receipt, letter)"],
    },
  },

  marriage_family_biodata: {
    layoutId: "marriage_family_biodata",
    summaryBn: "পাত্র বা পাত্রীর শিক্ষা, পেশা, উচ্চতা ও পারিবারিক তথ্য দিন — মার্জিত বাংলা বিবাহ বায়োডাটা তৈরি হবে।",
    summaryEn: "Respectful Bangladeshi marriage & family bio-data with guardian contact.",
    fields: [
      {
        key: "personInfo",
        labelBn: "পাত্র/পাত্রীর নাম, জন্ম সাল, উচ্চতা ও রক্তের গ্রুপ",
        labelEn: "Personal Info",
        placeholder: "যেমন: মো. তানভীর আহমেদ, ১৯৯৭, ৫ ফুট ৮ ইঞ্চি, অবিবাহিত",
        defaultExample: "নাম: ফারিহা তাবাসসুম, জন্ম: ১৪ মার্চ ১৯৯৯ (২৭ বছর), উচ্চতা: ৫ ফুট ৪ ইঞ্চি, রক্তের গ্রুপ: B+, বৈবাহিক অবস্থা: অবিবাহিত",
        profileKey: "fullNameBn",
      },
      {
        key: "eduCareer",
        labelBn: "শিক্ষাগত যোগ্যতা ও বর্তমান পেশা",
        labelEn: "Education & Career",
        placeholder: "যেমন: বুয়েট সিএসই, সিনিয়র সফটওয়্যার ইঞ্জিনিয়ার",
        defaultExample: "বিএসসি (অনার্স) ও এমএসসি (অর্থনীতি), ঢাকা বিশ্ববিদ্যালয়; বর্তমানে ব্র্যাক ব্যাংক পিএলসিতে সিনিয়র অফিসার হিসেবে কর্মরত",
      },
      {
        key: "familyInfo",
        labelBn: "পিতা, মাতা, ভাই-বোন ও পৈতৃক নিবাস",
        labelEn: "Family Details",
        placeholder: "পিতার পেশা, মাতার পেশা, ভাই-বোন ও জেলার নাম",
        defaultExample: "পিতা: মো. নজরুল ইসলাম (অবসরপ্রাপ্ত সরকারি কর্মকর্তা), মাতা: তাহমিনা বেগম (গৃহিণী), ১ ভাই (প্রকৌশলী) ও ১ বোন; স্থায়ী ঠিকানা: কুমিল্লা শহর (বর্তমান: উত্তরা, ঢাকা)",
        multiline: true,
      },
      {
        key: "expectations",
        labelBn: "কেমন পাত্র/পাত্রী প্রত্যাশা ও অভিভাবকের নম্বর",
        labelEn: "Expectations & Guardian Phone",
        placeholder: "প্রত্যাশা ও অভিভাবকের মোবাইল নম্বর",
        defaultExample: "ধার্মিক, শিক্ষিত ও সুপ্রতিষ্ঠিত চাকরিজীবী/ব্যবসায়ী, উচ্চতা ৫'৭\"+ | যোগাযোগ (পিতা): ০১৭১১-৫৫৬৬৭৭",
      },
    ],
    slotMap: {
      heading: "পারিবারিক ও বিবাহ বায়োডাটা — <পূর্ণ নাম>",
      tables: [
        "7x2 Personal & Religious Info table: পূর্ণ নাম, জন্ম তারিখ ও বয়স, উচ্চতা ও গাত্রবর্ণ, ধর্ম/প্র্যাকটিস, শিক্ষাগত যোগ্যতা, পেশা ও কর্মস্থল, বর্তমান ঠিকানা",
        "5x2 Family Background table: পিতার নাম ও পেশা, মাতার নাম ও পেশা, ভাই-বোনের বিবরণ, চাচা/মামা ও সামাজিক পরিচিতি, স্থায়ী ও পৈতৃক নিবাস",
      ],
      texts: [
        "texts[0] PARTNER EXPECTATIONS CARD: সুস্পষ্ট বয়স, উচ্চতা, শিক্ষা, পেশা ও পারিবারিক প্রত্যাশা",
        "texts[1] GUARDIAN CONTACT CARD: অভিভাবকের নাম, সম্পর্ক, যোগাযোগের নম্বর ও দেখার সময়সূচি",
      ],
    },
  },

  salary_payslip_bd: {
    layoutId: "salary_payslip_bd",
    summaryBn: "কর্মীর নাম, পদবি, মূল বেতন ও কর্তন দিন — আয়-কর্তন টেবিল ও নিট বেতনসহ Salary Payslip তৈরি হবে।",
    summaryEn: "BDT corporate monthly salary payslip with earnings, deductions & net payable.",
    fields: [
      {
        key: "companyMonth",
        labelBn: "কোম্পানির নাম ও বেতনের মাস",
        labelEn: "Company & Pay Month",
        placeholder: "যেমন: প্রাইমটেক লিমিটেড — নভেম্বর ২০২৬",
        defaultExample: "আকিজ ইনফোটেক লিমিটেড — নভেম্বর ২০২৬",
        profileKey: "organization",
      },
      {
        key: "employee",
        labelBn: "কর্মীর নাম, পদবি, ID ও ব্যাংক/বিকাশ",
        labelEn: "Employee Details",
        placeholder: "যেমন: কামরুল হাসান, সিনিয়র ডেভেলপার (ID: 109), ব্র্যাক ব্যাংক",
        defaultExample: "মো. কামরুল হাসান, পদবি: সিনিয়র অ্যানালিস্ট, আইডি: EMP-109, ব্যাংক: ব্র্যাক ব্যাংক (শেষ ৪ ডিজিট: ৪৮২১)",
        profileKey: "fullNameBn",
      },
      {
        key: "amounts",
        labelBn: "মূল বেতন, ভাতা ও কর্তন (যদি থাকে)",
        labelEn: "Gross & Deductions",
        placeholder: "যেমন: মোট ৫০,০০০ টাকা; অগ্রিম/AIT ২,০০০ টাকা",
        defaultExample: "Basic ৳৩০,০০০, House Rent ৳১২,০০০, Medical ৳৪,০০০, Conveyance ৳৩,০০০, Mobile ৳১,০০০ (মোট আয় ৳৫০,০০০) | কর্তন: Provident Fund ৳১,৫০০, AIT কর ৳১,০০০ (মোট কর্তন ৳২,৫০০, নিট প্রদেয় ৳৪৭,৫০০)",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "<COMPANY NAME> — MONTHLY SALARY PAYSLIP",
      texts: [
        "texts[0] TOP PAYROLL HEADER: Pay Period, Employee Name, Employee ID, Designation, Dept & Bank/bKash Account",
        "texts[1] NET PAYABLE BANNER: Large bold Net Payable Amount (৳) + Amount in Words + Payment Status",
        "texts[2] BOTTOM-LEFT EMPLOYEE SIGN: Employee Signature & Date",
        "texts[3] BOTTOM-RIGHT HR/FINANCE SIGN: HR / Finance Authorized Sign & Company Seal",
      ],
      tables: [
        "7x2 Earnings Table: Earnings Component | Amount (৳) (Basic, House Rent, Medical, Conveyance, Allowance, Total Gross)",
        "7x2 Deductions Table: Deductions Component | Amount (৳) (PF, Income Tax/AIT, Loan/Advance, Absent, Other, Total Deduction)",
      ],
      lists: ["2-item attendance days & leave balance notes"],
    },
  },

  daily_expense_voucher: {
    layoutId: "daily_expense_voucher",
    summaryBn: "কর্মীর নাম, যাতায়াত পথ ও ভাড়ার হিসাব দিন — TA/DA কনভেয়েন্স বিল ভাউচার তৈরি হবে।",
    summaryEn: "Daily Conveyance / TA-DA Expense Voucher with trip table & 3 approvals.",
    fields: [
      {
        key: "employee",
        labelBn: "কর্মীর নাম, পদবি ও বিভাগ",
        labelEn: "Claimant Details",
        placeholder: "যেমন: মো. শামীম রেজা, ফিল্ড অফিসার (সেলস)",
        defaultExample: "মো. শামীম রেজা, এক্সিকিউটিভ — সেলস অ্যান্ড ডিস্ট্রিবিউশন | আইডি: SL-088",
        profileKey: "fullNameBn",
      },
      {
        key: "trips",
        labelBn: "যাতায়াতের তারিখ, পথ ও ভাড়া",
        labelEn: "Trips & Fares",
        placeholder: "যেমন: মতিঝিল-উত্তরা সিএনজি ৪৫০, উত্তরা-গাজীপুর বাস ১২০, লাঞ্চ ২০০",
        defaultExample: "০৫/১২: মতিঝিল → মিরপুর (মেট্রো) ৳৬০ | ০৫/১২: মিরপুর → উত্তরা ক্লায়েন্ট ভিজিট (রিকশা/সিএনজি) ৳২৮০ + দুপুরের খাবার ৳১৮০ | ০৬/১২: উত্তরা → কারওয়ান বাজার ৳৩২০ + ডকুমেন্ট ফটোকপি ৳৯০ | ০৬/১২: কারওয়ান বাজার → মতিঝিল ৳১২০ (মোট ৳১,০৫০)",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "যাতায়াত ও কনভেয়েন্স বিল (CONVEYANCE / TA-DA VOUCHER)",
      texts: [
        "texts[0] TOP CLAIMANT BAR: কর্মীর নাম, পদবি ও বিভাগ, ভাউচার নং, মাস/তারিখ ও কোম্পানির নাম",
        "texts[1] IN-WORDS & TOTAL STRIP: মোট প্রদেয় টাকা + কথায় (In Words) সম্পূর্ণ বানান",
        "texts[2] SIGN 1: আবেদনকারীর স্বাক্ষর (Claimant)",
        "texts[3] SIGN 2: যাচাইকারী স্বাক্ষর (Department Head)",
        "texts[4] SIGN 3: হিসাব ও অনুমোদন (Accounts / Passed)",
      ],
      tables: ["8x5 Trip details table: তারিখ | যাত্রা পথ (From → To) | যানবাহন ও উদ্দেশ্য | বিল নং | টাকা (৳) with Grand Total"],
    },
  },

  quotation_tender_bd: {
    layoutId: "quotation_tender_bd",
    summaryBn: "দরপত্র প্রাপক, আপনার কোম্পানি ও আইটেম তালিকা দিন — ভ্যাট ও ভ্যালিডিটিসহ Price Quotation তৈরি হবে।",
    summaryEn: "Formal Corporate Price Quotation / Tender Proposal with terms & validity.",
    fields: [
      {
        key: "buyer",
        labelBn: "ক্রেতা / দরপত্র প্রাপকের নাম ও প্রতিষ্ঠান",
        labelEn: "Client / Procurement Office",
        placeholder: "যেমন: প্রোকিউরমেন্ট ম্যানেজার, ব্র্যাক সেন্টার, মহাখালী",
        defaultExample: "The Procurement Manager, Standard Group Ltd, Gulshan-1, Dhaka-1212",
      },
      {
        key: "supplier",
        labelBn: "আপনার কোম্পানি, মোবাইল ও BIN/TIN",
        labelEn: "Your Company Info",
        placeholder: "যেমন: ডিজিটাল অফিস সাপ্লাইস, মতিঝিল, ০১৭XX-XXXXXX",
        defaultExample: "Apex IT & Office Solutions Ltd, Motijheel C/A, Dhaka | Phone: +880 1711-002233 | BIN: 001458291-0202",
        profileKey: "organization",
      },
      {
        key: "items",
        labelBn: "পণ্য/সার্ভিসের স্পেসিফিকেশন ও দর",
        labelEn: "Quoted Items & Rates",
        placeholder: "যেমন: ডেল ল্যাপটপ ৫টি ৭৮,০০০ করে, ওয়ার্কস্টেশন ডেস্ক ৫টি ১২,০০০ করে",
        defaultExample: "Dell Latitude 3440 Core i5 Laptop (5 Units × ৳78,000 = ৳3,90,000), Ergonomic Mesh Chair (5 Units × ৳9,500 = ৳47,500), 1-Year On-Site Warranty & Setup Included",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "PRICE QUOTATION / দরপত্র প্রস্তাব — #<Quote Ref>",
      texts: [
        "texts[0] TOP-LEFT TO/RECIPIENT CARD: Procurement Office, Company Name, Address & Subject Ref",
        "texts[1] TOP-RIGHT QUOTED BY CARD: Supplier Company Name, Address, Phone, Email, TIN/BIN & Quote Date",
        "texts[2] BOTTOM TOTAL & SIGNATORY CARD: Amount In Words + Authorized Signature, Name, Designation & Company Seal",
      ],
      tables: ["7x6 Quotation price table: Sl | Item/Specification & Brand | Unit | Qty | Unit Rate (৳) | Amount (৳) incl. VAT & Net Total"],
      lists: ["3 key validity, delivery lead-time & payment schedule terms"],
    },
  },

  tuition_batch_sheet: {
    layoutId: "tuition_batch_sheet",
    summaryBn: "ব্যাচের বিষয়, সময় ও ছাত্রছাত্রীদের তথ্য দিন — প্রিন্টযোগ্য হাজিরা, ফি ও মডেল টেস্ট শিট তৈরি হবে।",
    summaryEn: "Printable Coaching / Private Tuition attendance, fee & test score sheet.",
    fields: [
      {
        key: "batchInfo",
        labelBn: "ব্যাচের নাম, বিষয় ও সময়সূচি",
        labelEn: "Batch & Subject",
        placeholder: "যেমন: HSC Chemistry Batch-A (শনি-সোম-বুধ বিকাল ৪টা)",
        defaultExample: "HSC Physics — Batch A (শনি-সোম-বুধ বিকাল ৪:০০ – ৫:৩০) | শিক্ষক: ইঞ্জি. নাঈম আহমেদ",
        profileKey: "fullNameBn",
      },
      {
        key: "students",
        labelBn: "ছাত্রছাত্রীদের নাম ও মাসিক ফি (ঐচ্ছিক)",
        labelEn: "Sample Students & Fee",
        placeholder: "যেমন: রাকিব, ফাহিম, সুমাইয়া, মাহির (মাসিক ফি ১৫০০)",
        defaultExample: "মাসিক ফি ৳১,৫০০ | রোল ০১: ফাহিম (Paid), রোল ০২: তাসনিম (Paid), রোল ০৩: রাফি (Due), রোল ০৪: সাদিয়া (Paid), রোল ০৫: অর্ণব (Paid), রোল ০৬: নিহা (Due)",
      },
    ],
    slotMap: {
      heading: "ব্যাচ হাজিরা, মাসিক ফি ও মডেল টেস্ট রেজাল্ট শিট — <Batch & Subject>",
      texts: [
        "texts[0] TOP BATCH META BAR: Batch & Subject, Schedule Days/Time, Teacher Name & Month",
        "texts[1] BOTTOM-RIGHT SUMMARY STICKY: Total Students, Collected Fees (৳), Pending Dues (৳) & Average Model Test Score",
      ],
      tables: ["9x7 Student tracking table: রোল | ছাত্র/ছাত্রীর নাম | অভিভাবকের মোবাইল | হাজিরা | মাসিক ফি (৳) | মডেল টেস্ট নম্বর | মন্তব্য"],
      lists: ["Bottom-left 3 parent communication & next exam schedule items"],
    },
  },

  case_story: {
    layoutId: "case_story",
    summaryBn: "ভয়েস বা টেক্সটে কারও জীবনের বা কাজের সম্পূর্ণ গল্প বলুন (সাফল্য, ব্যর্থতা বা ঘুরে দাঁড়ানো) — AI শুরু থেকে শেষ পর্যন্ত পূর্ণাঙ্গ কেস স্টোরি তৈরি করবে।",
    summaryEn: "Share any person's spoken or written account (success, failure, recovery, or mixed) to generate a complete, fact-grounded Case Story.",
    fields: [
      {
        key: "protagonist",
        labelBn: "ব্যক্তি বা মূল চরিত্রের নাম ও পরিচয়",
        labelEn: "Protagonist / Subject",
        placeholder: "যেমন: রাফি আহমেদ — চট্টগ্রাম থেকে ফাউন্ডার",
        defaultExample: "রাফি আহমেদ — ছোট শহরের স্টুডেন্ট থেকে এডটেক উদ্যোক্তা",
      },
      {
        key: "storyType",
        labelBn: "গল্পের ধরন / ট্র্যাজেক্টরি",
        labelEn: "Story Type",
        placeholder: "Success / Failure / Recovery / Mixed",
        defaultExample: "Recovery / Comeback (ব্যর্থতা থেকে ঘুরে দাঁড়ানোর গল্প)",
        quickOptions: [
          "Success Story (সাফল্যের গল্প)",
          "Failure Story (ব্যর্থতার গল্প)",
          "Recovery / Comeback (ঘুরে দাঁড়ানোর গল্প)",
          "Mixed / Full Life Journey",
        ],
      },
      {
        key: "pov",
        labelBn: "দৃষ্টিকোণ (POV)",
        labelEn: "Point of View",
        placeholder: "Hero / Witness / Retrospective",
        defaultExample: "Hero (নিজের জীবনের গল্প)",
        quickOptions: ["Hero (নিজের গল্প)", "Witness (প্রত্যক্ষদর্শী)", "Retrospective (ফিরে দেখা)"],
      },
      {
        key: "rawAccount",
        labelBn: "সম্পূর্ণ গল্প বা বিবরণ (ভয়েস বা টেক্সটে দিন)",
        labelEn: "Full Voice or Text Account",
        placeholder: "শুরু থেকে শেষ পর্যন্ত যা ঘটেছে তা বাংলা বা ইংরেজিতে বলুন বা পেস্ট করুন...",
        defaultExample: "২০১৮ সালে আমি ছোট একটি কোচিং সেন্টার শুরু করি, ২০২১ সালে আর্থিক চাপে বন্ধ হয়ে যায়, এরপর অনলাইন নোটস প্ল্যাটফর্ম বানিয়ে ২০২৫ সালে ১০ হাজার শিক্ষার্থীর কাছে পৌঁছাই।",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "Case Story: <Protagonist & Story Title>",
      texts: [
        "texts[0] STORY BRIEF sticky: Logline | POV (hero/witness/retrospective) | Arc Type (success/failure/recovery/mixed) | Outcome classification",
        "texts[1] STORY MAP: one grounded paragraph summarizing the full start-to-end trajectory",
        "texts[2] ACTS 1–2 (Left column): Origin, context, tension, early signals & initial choices with direct evidence",
        "texts[3] ACTS 3–4 (Right column): Turning point, pivotal choice, concrete outcome, aftermath & new equilibrium",
        "texts[4] SOURCE NOTES sticky: flagged missing information (Gaps) and any [narrative bridge] phrasing",
      ],
      diagrams: [
        "5-node Narrative Arc Flow diagram (Starting Point → Catalyst/Rupture → Struggle & Choice → Turning Point → Outcome & New Normal)",
      ],
      lists: [
        "Lessons & Reflections bullet list grounded in protagonist's own words (or 'Not stated in input')",
      ],
    },
  },

  presentation_deck: {
    layoutId: "presentation_deck",
    summaryBn: "ডেটা (CSV/JSON/টেবিল) বা মূল পয়েন্ট দিন — AI মিন্টো পিরামিড, অ্যাকশন-টাইটেল স্লাইড, চার্ট, স্পিকার নোটস এবং এডিটেবল PPTX ও HTML ডেক তৈরি করবে।",
    summaryEn: "Turn raw data or a brief into an editable, source-grounded presentation deck with native PPTX, HTML, and speaker notes exports.",
    fields: [
      {
        key: "topicOrTitle",
        labelBn: "প্রেজেন্টেশনের বিষয় বা শিরোনাম",
        labelEn: "Presentation Topic / Title",
        placeholder: "যেমন: Q3 Business Review — Enterprise Growth",
        defaultExample: "Q3 Business Review — Enterprise Growth & Margin Plan",
      },
      {
        key: "audienceAndGoal",
        labelBn: "দর্শক ও মূল লক্ষ্য",
        labelEn: "Audience & Goal",
        placeholder: "যেমন: Investors — Fundraising Pitch / Board — QBR",
        defaultExample: "Executive Board — Report Q3 KPIs & Approve Q4 Expansion",
        quickOptions: [
          "Investors — Fundraising Pitch",
          "Executive / Board — QBR Report",
          "Clients / Sales — Proposal Deck",
          "Students / Team — Training Workshop",
        ],
      },
      {
        key: "themeId",
        labelBn: "ভিজ্যুয়াল থিম",
        labelEn: "Visual Theme",
        placeholder: "corporate_clean / startup_pitch / consulting_scqa / bangla_editorial",
        defaultExample: "corporate_clean",
        quickOptions: [
          "corporate_clean",
          "startup_pitch",
          "consulting_scqa",
          "bangla_editorial",
        ],
      },
      {
        key: "durationMin",
        labelBn: "সময়কাল (মিনিট)",
        labelEn: "Duration (Minutes)",
        placeholder: "যেমন: 15",
        defaultExample: "15",
        quickOptions: ["10", "15", "25", "40"],
      },
      {
        key: "rawData",
        labelBn: "ডেটা (CSV / JSON / টেবিল) বা মূল পয়েন্ট (ভয়েস/টেক্সট)",
        labelEn: "Data (CSV/JSON) or Brief",
        placeholder: "CSV ডেটা, পরিসংখ্যান বা প্রেজেন্টেশনের মূল পয়েন্ট বাংলা বা ইংরেজিতে লিখুন/বলুন...",
        defaultExample:
          "Segment,Q2_Revenue,Q3_Revenue,YoY_Growth\nEnterprise,420000,562800,34%\nSMB,210000,214200,2%\nSelf-Serve,95000,118750,25%\nKey note: Churn dropped to 3.1% and enterprise onboarding time fell from 14 days to 6 days.",
        multiline: true,
      },
    ],
    slotMap: {
      heading: "Presentation: <Deck Title>",
      texts: [
        "texts[0] DECK BRIEF sticky: Audience | Goal | Duration & Slide Count | Arc Archetype | Theme",
        "texts[1] GOVERNING THOUGHT: Minto pyramid main claim + 3 supporting pillars",
        "texts[2] VERIFIED METRICS & QA sticky: dataset-verified KPIs + QA status",
      ],
      diagrams: [
        "5-node Presentation Narrative Flow diagram (Hook/Context → Core Insight → Data & Proof → Recommendation → Next Steps/CTA)",
      ],
      tables: [
        "Slide-by-Slide Outline table: Slide | Action Title (Claim) | Layout & Visual | Source Ref",
      ],
      lists: [
        "Speaker Notes & Presenter Checklist items",
      ],
    },
  },
};

export function getLayoutGuide(layoutId: string): LayoutGuide | undefined {
  return LAYOUT_GUIDES[layoutId];
}

export function getInitialGuidedValues(
  layoutId: string,
  profile?: GuidedUserProfile | null,
): Record<string, string> {
  const guide = LAYOUT_GUIDES[layoutId];
  if (!guide) return {};

  const result: Record<string, string> = {};
  for (const field of guide.fields) {
    if (field.profileKey && profile?.[field.profileKey]) {
      const val = String(profile[field.profileKey] ?? "").trim();
      if (val) {
        if (field.profileKey === "fullNameBn" || field.profileKey === "fullNameEn") {
          const extras = [profile.designation, profile.phone].filter(Boolean).join(", ");
          result[field.key] = extras && /পরিচয়|যোগাযোগ|Applicant|Contact/i.test(field.labelBn + field.labelEn)
            ? `${val}, ${extras}`
            : val;
        } else if (field.profileKey === "address") {
          result[field.key] = [val, profile.phone ? `মোবাইল: ${profile.phone}` : ""].filter(Boolean).join(" | ");
        } else {
          result[field.key] = val;
        }
        continue;
      }
    }
    result[field.key] = "";
  }
  return result;
}

export function fillDemoGuidedValues(
  layoutId: string,
  currentValues?: Record<string, string>,
): Record<string, string> {
  const guide = LAYOUT_GUIDES[layoutId];
  if (!guide) return currentValues ?? {};
  const next: Record<string, string> = { ...(currentValues ?? {}) };
  for (const field of guide.fields) {
    if (!next[field.key]?.trim()) {
      next[field.key] = field.defaultExample;
    }
  }
  return next;
}

export function formatCompactSlotMapGuide(): string {
  return Object.values(LAYOUT_GUIDES)
    .map((g) => {
      const parts = [
        `H:${g.slotMap.heading}`,
        ...g.slotMap.texts.map((t, i) => `T[${i}]:${t}`),
        ...(g.slotMap.lists ?? []).map((l, i) => `L[${i}]:${l}`),
        ...(g.slotMap.tables ?? []).map((tb, i) => `TB[${i}]:${tb}`),
        ...(g.slotMap.codes ?? []).map((c, i) => `C[${i}]:${c}`),
        ...(g.slotMap.equations ?? []).map((e, i) => `E[${i}]:${e}`),
        ...(g.slotMap.diagrams ?? []).map((d, i) => `D[${i}]:${d}`),
      ];
      return `- ${g.layoutId} => ${parts.join(" | ")}`;
    })
    .join("\n");
}

export function formatSingleLayoutSlotMap(layoutId: string): string {
  const g = LAYOUT_GUIDES[layoutId];
  if (!g) return "";
  const lines = [
    `ACTIVE TARGET TEMPLATE SLOT MAP (${g.layoutId}) — FOLLOW INDEXES STRICTLY:`,
    `- heading: ${g.slotMap.heading}`,
    ...g.slotMap.texts.map((t, i) => `- texts[${i}]: ${t}`),
    ...(g.slotMap.lists ?? []).map((l, i) => `- lists[${i}]: ${l}`),
    ...(g.slotMap.tables ?? []).map((tb, i) => `- tables[${i}]: ${tb}`),
    ...(g.slotMap.codes ?? []).map((c, i) => `- codes[${i}]: ${c}`),
    ...(g.slotMap.equations ?? []).map((e, i) => `- equations[${i}]: ${e}`),
    ...(g.slotMap.diagrams ?? []).map((d, i) => `- diagrams[${i}]: ${d}`),
  ];
  return lines.join("\n");
}

export function formatUltraCompactSlotMapIndex(): string {
  return Object.values(LAYOUT_GUIDES)
    .map((g) => {
      const counts = [
        `T:${g.slotMap.texts.length}`,
        g.slotMap.lists?.length ? `L:${g.slotMap.lists.length}` : "",
        g.slotMap.tables?.length ? `TB:${g.slotMap.tables.length}` : "",
        g.slotMap.codes?.length ? `C:${g.slotMap.codes.length}` : "",
        g.slotMap.equations?.length ? `E:${g.slotMap.equations.length}` : "",
        g.slotMap.diagrams?.length ? `D:${g.slotMap.diagrams.length}` : "",
      ]
        .filter(Boolean)
        .join(",");
      return `${g.layoutId}(${counts})`;
    })
    .join(" | ");
}

const KEYWORD_LAYOUT_RULES: Array<[RegExp, string]> = [
  [/বাংলা\s*আবেদন|আবেদনপত্র|ছুটির\s*আবেদন|অধ্যক্ষ.*আবেদন|প্রধান শিক্ষক/i, "bangla_application"],
  [/leave\s*application|official\s*request/i, "english_application"],
  [/কভার\s*লেটার|cover\s*letter/i, "cover_letter_bd"],
  [/বিবাহ|marriage\s*bio/i, "marriage_family_biodata"],
  [/জীবনবৃত্তান্ত|bio-?data/i, "bd_biodata"],
  [/executive\s*cv|2-?column\s*cv|two-?column\s*cv|অন্য\s*স্টাইল.*সিভি|আরেকটি.*সিভি|ভিন্ন.*সিভি/i, "bd_executive_cv"],
  [/tech\s*cv|ats\s*cv|developer\s*cv|software.*cv|টেক.*সিভি/i, "bd_ats_tech_cv"],
  [/bdjobs|bd\s*jobs|বিডিজবস/i, "bdjobs_standard_cv"],
  [/photo\s*cv|ছবিসহ.*সিভি|corporate.*photo/i, "bd_photo_corporate_cv"],
  [/classic\s*cv|formal\s*cv|ক্লাসিক.*সিভি|ফরমাল.*সিভি/i, "bd_classic_formal_cv"],
  [/\bcv\b|সিভি|রেজুমে|resume/i, "bd_modern_cv"],
  [/\bnoc\b|অভিজ্ঞতা\s*সনদ|experience\s*cert/i, "noc_experience_cert"],
  [/নিয়োগপত্র|offer\s*letter|appointment/i, "employee_appointment_offer"],
  [/থানা\s*জিডি|ব্যাংক.*আবেদন|এনআইডি.*আবেদন/i, "police_bank_application"],
  [/ক্যাশ\s*মেমো|cash\s*memo|ভাউচার/i, "cash_memo_voucher"],
  [/ক্রয়াদেশ|purchase\s*order/i, "purchase_order_bd"],
  [/বেতন\s*স্লিপ|payslip/i, "salary_payslip_bd"],
  [/কনভেয়েন্স|যাতায়াত\s*বিল|ta\/da/i, "daily_expense_voucher"],
  [/ভাড়া.*চুক্তি|চুক্তিপত্র|agreement/i, "rent_service_agreement"],
  [/অফিস\s*নোটিশ|সার্কুলার|notice|circular/i, "office_notice_circular"],
  [/হাজিরা|শিফট\s*হ্যান্ডওভার|attendance/i, "daily_attendance_handover"],
  [/দরপত্র|price\s*quotation/i, "quotation_tender_bd"],
  [/ইনভয়েস|কোটেশন|invoice/i, "invoice_quote"],
  [/প্রপোজাল|project\s*brief/i, "project_brief"],
  [/ক্যাম্পেইন|ads\s*campaign|ফেসবুক\s*অ্যাড/i, "campaign_planner"],
  [/মিটিং.*নোট|minutes\s*of\s*meeting|\bmom\b/i, "meeting_summary"],
  [/কর্নেল|cornell/i, "cornell_notes"],
  [/সৃজনশীল|\bcq\b|\bmcq\b/i, "cq_mcq_sheet"],
  [/সূত্র|সমীকরণ|formula/i, "formula_sheet"],
  [/রিভিশন|revision/i, "exam_revision"],
  [/ল্যাব|প্র্যাকটিক্যাল|lab\s*report/i, "lab_report"],
  [/পাঠ\s*পরিকল্পনা|lesson\s*plan/i, "lesson_plan"],
  [/ব্যাচ\s*হাজিরা|মডেল\s*টেস্ট|tuition/i, "tuition_batch_sheet"],
  [/রুব্রিক|rubric/i, "grading_rubric"],
  [/অ্যাসাইনমেন্ট|হোমওয়ার্ক|assignment|homework/i, "assignment_sheet"],
  [/কানবান|kanban/i, "kanban_board"],
  [/সাপ্তাহিক\s*প্ল্যানার|weekly\s*planner/i, "weekly_planner"],
  [/\bokr\b|মাইলফলক|goal\s*roadmap/i, "goal_okr"],
  [/\bswot\b/i, "swot_grid"],
  [/তুলনা|matrix|comparison/i, "comparison_matrix"],
  [/মাইন্ড\s*ম্যাপ|mind\s*map/i, "mind_map"],
  [/a-?z.*system|system.*design|project.*blueprint|সিস্টেম\s*ডিজাইন|প্রজেক্ট.*প্ল্যান/i, "system_architecture_blueprint"],
  [/আর্কিটেকচার|system\s*arch/i, "tech_architecture"],
  [/বাগ\s*রিপোর্ট|bug\s*report/i, "bug_report"],
  [/api\s*spec|এপিআই/i, "api_spec"],
  [/ডেইলি\s*রুটিন|daily\s*routine/i, "daily_routine"],
  [/বইয়ের\s*সারসংক্ষেপ|book\s*notes/i, "book_notes"],
  [/case\s*story|life\s*story|success\s*story|failure\s*story|কেস\s*স্টোরি|জীবনগল্প|সাফল্যের\s*গল্প|ব্যর্থতার\s*গল্প/i, "case_story"],
  [/presentation|slide\s*deck|pitch\s*deck|\bpptx\b|প্রেজেন্টেশন|স্লাইড\s*ডেক|পিচ\s*ডেক/i, "presentation_deck"],
  [/বাজেট|আয়-ব্যয়|budget/i, "budget_tracker"],
];

export function detectLayoutIdFromText(text: string): string | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  for (const id of Object.keys(LAYOUT_GUIDES)) {
    if (trimmed.includes(id)) return id;
  }
  for (const [pattern, id] of KEYWORD_LAYOUT_RULES) {
    if (pattern.test(trimmed)) return id;
  }
  return undefined;
}

export function buildGuidedSuperPrompt(
  layoutId: string,
  values: Record<string, string>,
  opts?: {
    profile?: GuidedUserProfile | null;
    currentDate?: string;
    mode?: "guided" | "auto";
  },
): string {
  const guide = LAYOUT_GUIDES[layoutId];
  if (!guide) {
    return `${layoutId} টেমপ্লেট ব্যবহার করে একটি ১০০% পূর্ণাঙ্গ, প্রিন্ট-উপযোগী A4 ডকুমেন্ট তৈরি করো। কোনো [খালি ব্র্যাকেট] রাখবে না।`;
  }

  const todayStr =
    opts?.currentDate ??
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "long" }).format(
      new Date(),
    );

  const lines: string[] = [];
  const isExplicitSample = opts?.mode === "auto";

  if (isExplicitSample) {
    lines.push(
      `\`${layoutId}\` টেমপ্লেট ব্যবহার করে নিচের নমুনা (Sample/Demo) তথ্য অনুযায়ী একটি পরিষ্কার, প্রিন্ট-উপযোগী A4 পেজ তৈরি করো (স্পষ্টভাবে নমুনা উদাহরণ হিসেবে):`,
    );
  } else {
    lines.push(
      `\`${layoutId}\` টেমপ্লেট ব্যবহার করে কেবলমাত্র ব্যবহারকারীর প্রদত্ত তথ্য ও সংরক্ষিত প্রোফাইল দিয়ে A4 পেজ তৈরি করো:`,
    );
  }

  lines.push("");
  for (const field of guide.fields) {
    const raw = values[field.key]?.trim();
    if (isExplicitSample) {
      const chosen = raw && raw.length > 0 ? raw : field.defaultExample;
      const tag = raw && raw.length > 0 ? "" : " (নমুনা উদাহরণ)";
      lines.push(`- **${field.labelBn}**: ${chosen}${tag}`);
    } else if (raw && raw.length > 0) {
      lines.push(`- **${field.labelBn}**: ${raw}`);
    } else {
      lines.push(
        `- **${field.labelBn}**: (প্রদান করা হয়নি — কোনো কাল্পনিক প্রতিষ্ঠান, অভিজ্ঞতা, ডিগ্রি, উদ্ধৃতি বা সংখ্যা যোগ করবে না; ঐচ্ছিক অংশ "" দিয়ে বাদ দাও অথবা "উল্লেখ নেই" / "Not provided" লেখো)`,
      );
    }
  }

  if (opts?.profile) {
    const p = opts.profile;
    const profileBits = [
      p.fullNameBn ? `নাম(বাংলা): ${p.fullNameBn}` : "",
      p.fullNameEn ? `Name(EN): ${p.fullNameEn}` : "",
      p.designation ? `পদবি: ${p.designation}` : "",
      p.organization ? `প্রতিষ্ঠান: ${p.organization}` : "",
      p.phone ? `মোবাইল: ${p.phone}` : "",
      p.email ? `ইমেইল: ${p.email}` : "",
      p.address ? `ঠিকানা: ${p.address}` : "",
    ].filter(Boolean);
    if (profileBits.length > 0) {
      lines.push(`- **সংরক্ষিত প্রোফাইল**: ${profileBits.join(" | ")}`);
    }
  }

  lines.push(`- **আজকের তারিখ (Asia/Dhaka)**: ${todayStr}`);
  lines.push("");
  lines.push("কঠোর নির্দেশনা (Strict Layout & Truthfulness Rules):");
  lines.push(
    `১. অবশ্যই insert_layout({ layoutId: "${layoutId}", slotValues: { ... } }) কল করবে এবং নিচের EXACT স্লট ম্যাপ মেনে প্রতিটা কার্ড/বক্সে সঠিক কনটেন্ট বসাবে:`,
  );
  lines.push(`   • heading: ${guide.slotMap.heading}`);
  guide.slotMap.texts.forEach((desc, idx) => {
    lines.push(`   • texts[${idx}]: ${desc}`);
  });
  guide.slotMap.lists?.forEach((desc, idx) => {
    lines.push(`   • lists[${idx}]: ${desc}`);
  });
  guide.slotMap.tables?.forEach((desc, idx) => {
    lines.push(`   • tables[${idx}]: ${desc}`);
  });
  guide.slotMap.codes?.forEach((desc, idx) => {
    lines.push(`   • codes[${idx}]: ${desc}`);
  });
  guide.slotMap.equations?.forEach((desc, idx) => {
    lines.push(`   • equations[${idx}]: ${desc}`);
  });
  guide.slotMap.diagrams?.forEach((desc, idx) => {
    lines.push(`   • diagrams[${idx}]: ${desc}`);
  });
  if (isExplicitSample) {
    lines.push(
      "২. এটি ব্যবহারকারীর অনুরোধকৃত একটি নমুনা/ডেমো উদাহরণ — তাই প্রদত্ত নমুনা তথ্য ব্যবহার করে সম্পূর্ণ কাঠামো দেখাও এবং কোনো [খালি ব্র্যাকেট] রাখবে না।",
    );
  } else {
    lines.push(
      "২. কোনো [খালি ব্র্যাকেট] যেমন [নাম] বা [প্রতিষ্ঠানের নাম] রাখবে না এবং কখনোই কোনো অপ্রদত্ত ব্যক্তিগত তথ্য, কর্মঅভিজ্ঞতা, প্রতিষ্ঠান, ডিগ্রি, উদ্ধৃতি বা মেট্রিক কাল্পনিকভাবে তৈরি করবে না; অপ্রদত্ত ঐচ্ছিক স্লটে \"\" বা খালি তালিকা দাও অথবা \"Not provided\" / \"উল্লেখ নেই\" লেখো।",
    );
  }
  lines.push(
    "৩. পেজে যোগ করার পর চ্যাটে কেবল ১–২ বাক্যে সংক্ষিপ্ত নিশ্চিতকরণ দেবে; অপ্রয়োজনীয় ফলো-আপ প্রশ্ন বা সাজেশন যোগ করবে না।",
  );

  return lines.join("\n");
}

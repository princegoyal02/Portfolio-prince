/**
 * The archive. A tesseract has eight cubic cells; each one is a chamber holding one
 * part of Prince Goyal's CV. The chamber nearest to our 3-space (the cell whose centre
 * has the greatest W after rotation) is the one being read.
 *
 * Every line here is taken from the CV — nothing is invented.
 */

export interface Line {
  /** emphasised fragment (a number, a name) */
  em?: string
  text: string
  /** secondary line (dates, place) */
  meta?: string
  href?: string
}

export interface Chamber {
  /** facet of the tesseract: axis 0..3 (x,y,z,w) and sign */
  axis: 0 | 1 | 2 | 3
  sign: 1 | -1
  /** short title shown in the index strip */
  key: string
  title: string
  /** colour the artifact and HUD shift to while this chamber is read */
  accent: string
  lines: Line[]
}

export const PERSON = {
  name: 'Prince Goyal',
  role: 'Computer Science student · data analytics & visualization',
  location: 'Maur Mandi, Punjab',
  email: 'princegoyalpg2005@gmail.com',
  phone: '+91 8264522068',
  leetcode: 'https://leetcode.com/u/l4BXIEV04l/',
}

export const CHAMBERS: Chamber[] = [
  {
    axis: 3,
    sign: 1,
    key: 'identity',
    title: 'Identity',
    accent: '#6ff3ff',
    lines: [
      { em: 'Prince Goyal', text: 'Computer Science student specializing in data analytics and visualization.' },
      { text: 'SQL, Power BI and Python through hands-on projects: banking dashboards, churn prediction models, e-commerce applications.' },
      { text: 'Azure certified · 300+ solved coding challenges · turning data into decisions.' },
      { text: PERSON.location },
      { text: PERSON.email, href: `mailto:${PERSON.email}` },
      { text: PERSON.phone, href: `tel:${PERSON.phone.replace(/\s/g, '')}` },
    ],
  },
  {
    axis: 0,
    sign: 1,
    key: 'education',
    title: 'Education',
    accent: '#a08cff',
    lines: [
      { em: 'Chandigarh University', text: 'B.E. Computer Science · CGPA 7.8', meta: 'August 2023 – present · Punjab, India' },
      { em: 'Khalsa Senior Secondary School', text: 'Intermediate PSEB · 92%', meta: 'April 2022 – June 2023 · Bathinda, India' },
      { em: 'A.C.T.D.A.V Public High School', text: 'Matriculate PSEB · 100%', meta: 'April 2020 – June 2021 · Bathinda, India' },
    ],
  },
  {
    axis: 0,
    sign: -1,
    key: 'internship',
    title: 'Internship',
    accent: '#7fb4ff',
    lines: [
      { em: 'Data Science · SkillCraft Technology', text: 'Online learning platform', meta: 'June 2025 – August 2025' },
      { text: 'Conducted comprehensive testing of platform features and course functionalities.' },
      { text: 'Provided actionable feedback on user experience and interface design.' },
    ],
  },
  {
    axis: 1,
    sign: 1,
    key: 'dpi',
    title: 'Deep Packet Inspection Engine',
    accent: '#5ef2c4',
    lines: [
      { em: 'High-performance DPI engine', text: 'Multi-threaded C++ · TCP/IP packet parsing · TLS SNI extraction from PCAP traffic', meta: '2026' },
      { text: 'Scalable packet-processing pipeline with thread-safe queues and consistent hashing — better throughput and load distribution.' },
      { text: '5-tuple flow tracking and rule-based filtering for domain-level traffic classification and blocking.' },
    ],
  },
  {
    axis: 1,
    sign: -1,
    key: 'churn',
    title: 'Customer Churn Prediction',
    accent: '#f0c76a',
    lines: [
      { em: 'Machine-learning classification model', text: 'Python · Pandas · scikit-learn · preprocessing and feature engineering', meta: '2025' },
      { text: 'Exploratory data analysis, cleaning, encoding and feature scaling to lift model performance.' },
      { text: 'Models trained and evaluated with accuracy, confusion matrix and ROC-AUC.' },
      { text: 'Research paper on this work accepted at ICCNCT 2026.' },
    ],
  },
  {
    axis: 2,
    sign: 1,
    key: 'hubshop',
    title: 'HubShop · E-commerce',
    accent: '#ff9ad5',
    lines: [
      { em: 'HubShop', text: 'Fully responsive e-commerce front-end: product listings, navigation, cart indicator, modern UI components', meta: '2025' },
      { text: 'Dynamic cart badge, interactive navigation menu, hero banner with structured marketing content.' },
      { text: 'UI/UX principles — visual hierarchy, spacing, typography — for readability and engagement.' },
    ],
  },
  {
    axis: 2,
    sign: -1,
    key: 'honours',
    title: 'Achievements',
    accent: '#ffe29a',
    lines: [
      { em: '300+', text: 'problems solved across competitive programming platforms.' },
      { em: '955 / 1000', text: 'Microsoft Certified: Azure Data Fundamentals.' },
      { em: 'ICCNCT 2026', text: 'accepted research paper — customer churn prediction using ML classification models.' },
      { em: '100 Days', text: 'badge on LeetCode.' },
      { em: 'Big Data', text: 'hands-on with Hadoop, Spark, Hive, HBase and Pig.' },
    ],
  },
  {
    axis: 3,
    sign: -1,
    key: 'skills',
    title: 'Skills',
    accent: '#e6f1ff',
    lines: [
      { em: 'Languages', text: 'C · C++ · Go · SQL · Python' },
      { em: 'Libraries', text: 'Pandas · NumPy · Matplotlib · Seaborn · Machine Learning · Power BI' },
      { em: 'Core CS', text: 'Data Structures · Algorithms · System Design · Operating Systems · DBMS · Computer Networks' },
      { em: 'Big Data', text: 'Hadoop · Apache Spark · Hive · HBase · Pig' },
    ],
  },
]

/** index of the chamber on a given facet of the tesseract, or -1 */
export function chamberForFacet(axis: number, sign: number) {
  return CHAMBERS.findIndex((c) => c.axis === axis && c.sign === sign)
}

/** cell index (0..7) in the order tesseractWithNet builds its cells */
export const CELL_ORDER: [number, number][] = [
  [3, -1],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [2, 1],
  [2, -1],
  [3, 1],
]

export function cellIndexOfChamber(chamber: Chamber) {
  return CELL_ORDER.findIndex(([axis, sign]) => axis === chamber.axis && sign === chamber.sign)
}

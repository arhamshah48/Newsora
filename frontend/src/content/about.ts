/**
 * The About page's own words. "About the developer" is only about Arham: edit it here. Fields left null are hidden,
 * so leave a field null rather than writing placeholder text.
 */

export const MAKER = {
  name: "Arham Shah",
  initials: "AS",
  /** Path under /public to a photo, e.g. "/arham.jpg". null shows the initials instead. */
  photo: "/arham.webp" as string | null,
  headline: "Cybersecurity professional",
  basedIn: "Toronto" as string | null,
  /** Two-sentence introduction shown beside the photo. */
  intro:
    "Arham works in security, with post-graduate certificates in Cybersecurity Operations and Offensive Cybersecurity from York University. " +
    "His background spans software engineering, building a governance, risk and compliance (GRC) platform for a major bank, and years in a 24/7 corporate security control room.",
  /** Short labels on the badge. */
  focus: ["Security operations", "Offensive security", "Incident response"],
  links: [
    { label: "LinkedIn", href: "https://www.linkedin.com/in/arham-m-shah" },
    { label: "GitHub", href: "https://github.com/arhamshah48" },
  ] as { label: string; href: string }[],
};

export interface Role { org: string; place: string; title: string; from: string; to: string; points: string[] }

/** Newest first. */
export const EXPERIENCE: Role[] = [
  {
    org: "Allied Universal", place: "Toronto", title: "Security Site Supervisor, Corporate (Aviva Autocare Centre)", from: "Sep 2026", to: "Present",
    points: [
      "Supervises on-site security officers, overseeing daily operations, post coverage and adherence to client procedures.",
      "Prepares site documentation, including SOPs and guard materials, and is the point of contact for client stakeholders and incident escalations.",
    ],
  },
  {
    org: "Aviva Canada", place: "Toronto", title: "Security Operator, Corporate Security Control Room", from: "Sep 2023", to: "Sep 2026",
    points: [
      "Monitored CCTV, access control and alarm systems in a 24/7 control room, triaging and escalating incidents to stakeholders and law enforcement.",
      "Coordinated emergency response across a large, regulated organization, keeping detailed incident logs.",
    ],
  },
  {
    org: "Z Nation Global", place: "Toronto", title: "Tech Associate", from: "Oct 2023", to: "Jan 2024",
    points: ["Ran structured risk and technical assessments for more than ten startups, finding security and operational control gaps."],
  },
  {
    org: "Finarya Tech", place: "India", title: "Software Engineer", from: "May 2022", to: "Nov 2022",
    points: [
      "Helped build an enterprise GRC platform for Axis Bank, working with data security workflows, identity controls and regulatory compliance.",
      "Turned client security and compliance requirements into technical solutions that supported audit readiness.",
    ],
  },
  {
    org: "CS Infocomm", place: "India", title: "Associate, Professional Services", from: "Jul 2021", to: "Apr 2022",
    points: ["Gathered requirements, ran QA testing and kept project documentation for traceability and audits."],
  },
];

export const PROJECTS: { title: string; where: string; when: string; text: string; tools: string[] }[] = [
  {
    title: "Penetration test and investigation", where: "York University capstone", when: "2023 to 2025",
    text: "A full-scope penetration test, from reconnaissance to post-exploitation, written up as an investigation report with CVSS risk ratings and remediation mapped to the OWASP Top 10 and MITRE ATT&CK.",
    tools: ["Kali Linux", "Burp Suite", "Metasploit", "Nmap"],
  },
  {
    title: "Hands-on labs and capture-the-flag", where: "TryHackMe", when: "Ongoing",
    text: "Labs on web application attacks, network security and privilege escalation, SOC rooms on alert triage and false positives, and CTF challenges on both offence and defence.",
    tools: ["Log analysis", "SIEM", "Investigation"],
  },
];

export const SKILLS: { group: string; items: string[] }[] = [
  { group: "SOC and investigations", items: ["Incident triage and escalation", "Threat detection", "Threat intelligence", "Root cause analysis", "OSINT", "Security logs", "NIST Framework", "Identity and access management"] },
  { group: "SIEM and tools", items: ["Splunk", "Microsoft Sentinel", "Wireshark", "Nmap", "Burp Suite", "Metasploit", "Kali Linux", "Nessus"] },
  { group: "Security operations", items: ["Incident documentation", "Emergency response", "Stakeholder coordination", "Law enforcement liaison"] },
  { group: "Programming", items: ["Python", "Bash", "Java", "SQL", "Linux", "Windows"] },
];

export const EDUCATION: { school: string; place: string; award: string; when: string }[] = [
  { school: "York University", place: "Canada", award: "Post-graduate certificate, Offensive Cybersecurity", when: "2024 to 2025" },
  { school: "York University", place: "Canada", award: "Post-graduate certificate, Cybersecurity Operations", when: "2023" },
  { school: "Nirma University", place: "India", award: "Bachelor of Technology, Computer Engineering", when: "2018 to 2021" },
];

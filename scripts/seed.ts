const areas = {
  Pumps: "Pumps & valves",
  Implants: "Bioelectronics",
  Wearables: "Wearable sensors",
  Signals: "Signals & control",
  Imaging: "Imaging & ultrasound",
  Delivery: "Therapeutic delivery",
  Chemistry: "Biochemical sensing",
  Robotics: "Medical robotics",
  Models: "Tissue & models",
};
const short: Record<string, string> = {
  HST: "HST / MEMP",
  MIT: "Mechanical Engineering",
  HVD: "Bioengineering",
  GTE: "Electrical & Computer Engineering",
  CU: "Biomedical Engineering",
  CB: "Biomedical Engineering",
  CE: "Electrical Engineering",
  CW: "Biomedical Engineering",
  SD: "NanoEngineering",
  BK: "EECS",
};
const tags = {
  A: "First look",
  B: "Strong alternative",
  C: "Related expertise",
};
const universityTiers = {
  "1": "Top targets",
  "2": "Strong options",
  "3": "Broader list",
};
const statuses = [
  "To research",
  "Verify route",
  "Wait for review",
  "Ready to contact",
  "Contacted",
  "Follow up",
  "Meeting",
  "Applying",
  "Submitted",
  "Pass",
];
const tasks = [
  "Confirm the 2028 deadline and program rules",
  "Check advisor eligibility and funding",
  "Prepare CV and research statement",
  "Confirm letters and transcript requirements",
  "Review test rules and any exemptions",
  "Submit and check the application portal",
];
const timeline = [
  [
    "January–April 2027",
    "Read recent papers from your strongest matches. Record one research question and the experiment you would propose.",
  ],
  [
    "May–August",
    "Write a short CV and one-page research summary. Ask three mentors to write detailed recommendations.",
  ],
  [
    "August–October",
    "Recheck eligibility, deadlines and outreach policies. Contact relevant labs where welcome. HST asks you to wait until after application review.",
  ],
  [
    "November–December",
    "Aim to prepare early applications by November 15. Verify transcripts, recommendations and test exemptions.",
  ],
  [
    "Early 2028",
    "Compare supervision, funding guarantees, clinical access, summer support and options if you switch labs.",
  ],
];
const hst =
  "Wait until application review before contacting professors about admission. The previous MEMP instructions recommended 800–1,200 words for the objectives statement, 400–800 for the personal statement and 3–5 letters. GRE and MCAT scores were excluded.";
const stanford =
  "Check the advising department before committing. Stanford generally permits only one graduate application per year.";
const hold =
  "HST asks applicants to wait until after review for admissions outreach. Continue any ongoing research communication separately.";
import { readFileSync } from "node:fs";
import { validate } from "../lib/model.js";
const read = (file: string) =>
  JSON.parse(readFileSync("dist/" + file + ".json", "utf8"));
const { labs, progs, sources } = read("data"),
  schools = read("schools"),
  { points } = read("geo"),
  { groups, retrieved } = read("profiles");
const labels = (rows: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(rows).map(([key, label]) => [key, { label }]),
  );
const named = (a: string[], prefix: string) =>
  labels(Object.fromEntries(a.map((label, i) => [prefix + i, label])));
export function seed() {
  return validate({
    schools: Object.fromEntries(
      schools.map(({ id, ...s }: any) => [id, { ...s, point: points[id] }]),
    ),
    programs: Object.fromEntries(
      Object.values(progs).map(({ id, school, ...p }: any) => [
        id,
        {
          ...p,
          schoolId: schools.find((s: any) => s.school === school).id,
          short: short[id],
          degree:
            id === "MIT"
              ? "SM / PhD"
              : ["CB", "CE"].includes(id)
                ? "MS / PhD"
                : "PhD",
          notice:
            id === "HST"
              ? hst
              : ["SE", "SB"].includes(id)
                ? stanford
                : undefined,
          hold: id === "HST" ? hold : undefined,
          extraLabs:
            id === "MIT" ? [42, 0, 9].map((i) => labs[i].key) : undefined,
        },
      ]),
    ),
    labs: Object.fromEntries(labs.map(({ key, ...l }: any) => [key, l])),
    profiles: Object.fromEntries(
      Object.entries(groups).map(([k, people]: [string, any]) => [
        k,
        {
          retrieved,
          people: people.map((p: any) => ({
            ...p,
            photo:
              "data:image/webp;base64," +
              readFileSync("dist/portraits/" + p.author + ".webp").toString(
                "base64",
              ),
          })),
        },
      ]),
    ),
    sources,
    areas: labels(areas),
    priorities: labels(tags),
    statuses: named(statuses, "s"),
    checklist: named(tasks, "task"),
    tiers: Object.fromEntries(
      Object.values(universityTiers).map((label, i) => [
        i + 1,
        { label, color: ["#df990e", "#5679ec", "#8593a6"][i] },
      ]),
    ),
    guide: {
      start: {
        title: "Where to start",
        body: "MIT brings together cardiac mechanics, surgical robotics and autonomous treatment. Northwestern connects rhythm therapy, device electronics and biochemical sensing. Boston University is especially relevant for soft robots that operate on a beating heart.",
        programs: [
          "HST",
          "NW",
          "GT",
          "SE",
          "CU",
          "CB",
          "JP",
          "TX",
          "BU",
          "RI",
          "UW",
          "RO",
        ],
      },
      ...Object.fromEntries(
        timeline.map(([title, body], i) => ["step" + i, { title, body }]),
      ),
    },
    records: {},
    resources: {},
    comments: {},
  });
}

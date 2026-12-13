import { formatBenchmark, runTextBenchmark, type BenchFixture } from "../src/lib/domain/bench";
import type { Lang } from "../src/lib/domain/types";

const daily: Record<Lang, ((attendance: number, meals: number, ration: number) => string)[]> = {
  en: [
    (a, m) => `Today ${a} children came and ${m} got hot meals.`,
    (a, m, r) => `Attendance ${a}, hot meals ${m}, ${r} take-home ration packets.`,
    (a, m) => `${m} got hot meals and ${a} attended.`,
    (a, m) => `In the register mark ${a} present, meals served ${m}.`,
  ],
  hi: [
    (a, m) => `आज ${a} बच्चे आए, ${m} को गरम खाना दिया।`,
    (a, m, r) => `Aaj attendance ${a} hai, hot meal ${m} bachchon ko diya, ration ke ${r} packet.`,
    (a, m) => `aaj ${a} bacche aaye aur ${m} ne khana khaya`,
    (a, m) => `Attendance ${a}, खाना ${m}`,
  ],
  ta: [
    (a, m) => `இன்னைக்கு ${a} children வந்தாங்க, ${m} பேருக்கு hot meal கொடுத்தோம்.`,
    (a, m, r) => `இன்று வருகை ${a}, உணவு ${m}, THR ${r} packets.`,
    (a, m) => `இன்று ${a} குழந்தைகள் வந்தார்கள், ${m} பேருக்கு உணவு வழங்கினோம்.`,
    (a, m) => `varugai ${a}, hot meal ${m}`,
  ],
  te: [
    (a, m) => `ఈరోజు ${a} మంది పిల్లలు వచ్చారు, ${m} మందికి hot meal ఇచ్చాము.`,
    (a, m, r) => `ఈరోజు హాజరు ${a}, భోజనం ${m}, THR ${r} packets.`,
    (a, m) => `నేడు ${a} మంది పిల్లలు వచ్చారు, ${m} మందికి భోజనం ఇచ్చాము.`,
    (a, m) => `haajaru ${a}, hot meal ${m}`,
  ],
};

const counts = [
  [12, 10], [28, 26], [41, 37], [32, 30], [9, 4], [0, 0], [2, 1],
  [60, 60], [23, 20], [29, 27], [36, 28], [18, 18], [4, 0],
];

const fixtures: BenchFixture[] = Object.entries(daily).flatMap(([language, templates]) => {
  const lang = language as Lang;
  return counts.map(([attendance, hotMeals], index) => {
    const template = index % templates.length;
    const thrDistributed = attendance + 3;
    return {
      id: `daily-${lang}-${index + 1}`,
      lang,
      category: `daily-${lang}`,
      text: templates[template](attendance, hotMeals, thrDistributed),
      synthetic: true,
      expected: {
        intent: "daily_record",
        fields: { attendance, hotMeals, ...(template === 1 && { thrDistributed }) },
      },
    };
  });
});

function add(category: string, lang: Lang, text: string, expected: BenchFixture["expected"], context?: BenchFixture["context"]) {
  fixtures.push({ id: `${category}-${lang}-${fixtures.length + 1}`, category, lang, text, expected, context, synthetic: true });
}

const visits: [Lang, string, string, number, string[]?][] = [
  ["en", "I visited Priya R today. Her weight is 10.5 kilograms.", "Priya R", 10.5],
  ["hi", "Priya ke ghar gayi, vajan das point paanch kilo", "Priya", 10.5],
  ["ta", "பிரியா வீட்டுக்கு போனேன், எடை பத்தரை கிலோ", "பிரியா", 10.5],
  ["te", "ప్రియ ఇంటికి వెళ్ళాను, బరువు పదిన్నర కిలో", "ప్రియ", 10.5],
  ["en", "Visited Sunita, weight 12.3 kg. No fever, but cough.", "Sunita", 12.3, ["!fever", "cough"]],
  ["hi", "प्रिया के घर गई, वज़न साढ़े दस किलो, बुखार नहीं है", "प्रिया", 10.5, ["!fever"]],
  ["ta", "மீனா வீட்டுக்கு போனேன், எடை 11.2 கிலோ, காய்ச்சல் இல்லை", "மீனா", 11.2, ["!fever"]],
  ["te", "శ్రావణి ఇంటికి వెళ్ళాను, బరువు 12.7 కిలోలు, జ్వరం లేదు", "శ్రావణి", 12.7, ["!fever"]],
  ["en", "Went to Kavitha's house, she weighs 9 kilo 800 grams.", "Kavitha", 9.8],
  ["hi", "Lakshmi ka vajan 52 kilo, kamzori hai", "Lakshmi", 52, ["weakness"]],
  ["ta", "மீனா வீட்டுக்கு போனேன், weight 13 kg", "மீனா", 13],
  ["te", "అనూష ఇంటికి వెళ్ళాను, weight 54 kg", "అనూష", 54],
];

for (const [lang, text, beneficiaryName, weightKg, observations] of visits) {
  add("visit", lang, text, { intent: "home_visit", fields: { beneficiaryName, weightKg, ...(observations && { observations }) } });
}

add("registration", "en", "Register new beneficiary, name is Anjali, she is pregnant.", { intent: "register_beneficiary", fields: { name: "Anjali", category: "pregnant" } });
add("registration", "hi", "Naya bachcha register karo, naam Rohan hai, teen saal.", { intent: "register_beneficiary", fields: { name: "Rohan", category: "child", ageMonths: 36 } });
add("registration", "ta", "Register new beneficiary, name is Kavitha, lactating mother.", { intent: "register_beneficiary", fields: { name: "Kavitha", category: "lactating" } });
add("registration", "te", "Register new beneficiary, name is Lakshmi, she is pregnant.", { intent: "register_beneficiary", fields: { name: "Lakshmi", category: "pregnant" } });

const corrections: [Lang, string][] = [
  ["en", "Attendance 28, hot meal 25, sorry, 26."],
  ["hi", "Aaj attendance 28 tha, hot meal 25... nahi, 26 bachchon ko diya."],
  ["ta", "வருகை 28, hot meal 25... இல்லை, 26."],
  ["te", "హాజరు 28, hot meal 25... కాదు, 26."],
];
for (const [lang, text] of corrections) add("self-correction", lang, text, { intent: "daily_record", fields: { attendance: 28, hotMeals: 26 } });

const answers: [Lang, string][] = [["en", "Sorry, 26"], ["hi", "chhabbis"], ["ta", "இருபத்தாறு பேர்"], ["te", "ఇరవై ఆరు"]];
for (const [lang, text] of answers) {
  add("clarification", lang, text, { intent: "daily_record", fields: { hotMeals: 26 } }, { expecting: "hotMeals", draftKind: "daily_record" });
}

for (const [lang, text] of [
  ["en", "There were 28, maybe 26."],
  ["hi", "28 ya 26, pata nahi."],
  ["ta", "28 அல்லது 26."],
  ["te", "28 లేదా 26."],
] as const) {
  add("unbound-counts", lang, text, { intent: "unknown", fields: {} });
}

const result = runTextBenchmark(fixtures);
console.log(formatBenchmark(result));
if (result.failures.length) console.log("Fixtures to review", result.failures.map((failure) => failure.id).join(", "));
if (process.argv.includes("--details")) console.log(JSON.stringify(result.failures, null, 2));

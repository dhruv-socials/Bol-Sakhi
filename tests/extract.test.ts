import { describe, expect, it } from 'vitest';
import { clean } from '../web/src/extract/cleaner';
import { bareNumber, parseCorrection, parseYesNo } from '../web/src/extract/intents';
import { parseNumbers } from '../web/src/extract/numbers';
import { extractDaily, extractVisit } from '../web/src/extract/rules';
import { tokenize } from '../web/src/extract/text';

const T = '2026-11-27';
const nums = (s: string, lang: 'en' | 'hi' | 'ta' | 'te' = 'en') => parseNumbers(tokenize(s), lang).map((n) => n.value);

describe('cleaner', () => {
  it('strips fillers and stutters but never numbers', () => {
    expect(clean('umm aaj aaj 18 18 bachche, matlab, aaye')).toBe('aaj 18 18 bachche, aaye');
    expect(clean('uh attendance is 9.5')).toBe('attendance is 9.5');
  });
  it('keeps repeated number words too, in any language', () => {
    expect(clean('attendance twelve twelve')).toBe('attendance twelve twelve');
    expect(clean('bees bees bachche')).toBe('bees bees bachche');
    expect(clean('இருபது இருபது')).toBe('இருபது இருபது');
  });
});

describe('numbers', () => {
  it('reads digits, decimals and words in four languages', () => {
    expect(nums('twenty five and 9.4 and nine point five')).toEqual([25, 9.4, 9.5]);
    expect(nums('barah bees saadhe nau', 'hi')).toEqual([12, 20, 9.5]);
    expect(nums('बारह बीस')).toEqual([12, 20]);
    expect(nums('இருபது இருபத்து ஐந்து பன்னிரண்டு', 'ta')).toEqual([20, 25, 12]);
    expect(nums('పది ఇరవై', 'te')).toEqual([10, 20]);
  });
  it('does not read Hindi "kar do" as 2', () => {
    expect(nums('hot meals 16 kar do', 'hi')).toEqual([16]);
  });
  it('marks "12 or 20" as one ambiguous number', () => {
    const [n] = parseNumbers(tokenize('twelve or twenty'), 'en');
    expect(n).toMatchObject({ value: 12, alt: 20 });
  });
});

describe('daily extraction', () => {
  it('Hinglish with punctuation', () => {
    const x = extractDaily('Aaj 18 bachche aaye, garam khana 20 bachchon ne khaya. Take home ration bachchon ko 12, garbhvati mahilaon ko 5, dhatri maon ko 4.', 'hi', T);
    expect(x.fields).toMatchObject({ attendance: 18, hotMeals: 20, thrChildren: 12, thrPregnant: 5, thrLactating: 4, date: T });
  });
  it('Hinglish without punctuation (as speech recognisers return it)', () => {
    const x = extractDaily('aaj 18 bachche aaye garam khana 20 bachchon ne khaya take home ration bachchon ko 12 garbhvati mahilaon ko 5 dhatri maon ko 4', 'hi', T);
    expect(x.fields).toMatchObject({ attendance: 18, hotMeals: 20, thrChildren: 12, thrPregnant: 5, thrLactating: 4 });
  });
  it('Tamil script', () => {
    const x = extractDaily('இன்று 22 குழந்தைகள் வந்தனர் 20 பேர் சூடான உணவு சாப்பிட்டனர் ரேஷன் குழந்தைகளுக்கு 10 கர்ப்பிணிகளுக்கு 3 பாலூட்டும் தாய்மார்களுக்கு 2', 'ta', T);
    expect(x.fields).toMatchObject({ attendance: 22, hotMeals: 20, thrChildren: 10, thrPregnant: 3, thrLactating: 2 });
  });
  it('mixed language: English field words inside Tamil and Telugu', () => {
    expect(extractDaily('இன்று attendance 22, hot meals 20', 'ta', T).fields).toMatchObject({ attendance: 22, hotMeals: 20 });
    expect(extractDaily('ఈరోజు attendance 25, hot meals 22', 'te', T).fields).toMatchObject({ attendance: 25, hotMeals: 22 });
  });
  it('Telugu script', () => {
    expect(extractDaily('ఈరోజు 25 మంది పిల్లలు వచ్చారు 22 మంది భోజనం తిన్నారు', 'te', T).fields).toMatchObject({ attendance: 25, hotMeals: 22 });
  });
  it('English, both word orders', () => {
    expect(extractDaily('18 children came and 20 had hot meals', 'en', T).fields).toMatchObject({ attendance: 18, hotMeals: 20 });
    expect(extractDaily('attendance 18 hot meals 20 ration children twelve pregnant 5 lactating 4', 'en', T).fields)
      .toMatchObject({ attendance: 18, hotMeals: 20, thrChildren: 12, thrPregnant: 5, thrLactating: 4 });
  });
  it('reports missing fields and yesterday', () => {
    const x = extractDaily('yesterday attendance 15', 'en', T);
    expect(x.fields.date).toBe('2026-11-26');
    expect(x.missing_fields).toContain('hotMeals');
  });
  it('turns "12 or 20" into an ambiguity instead of picking one silently', () => {
    expect(extractDaily('attendance twelve or twenty', 'en', T).ambiguities).toEqual([{ field: 'attendance', options: [12, 20] }]);
  });
});

describe('visit extraction', () => {
  it('Tamil with English words, concerns kept as said', () => {
    const x = extractVisit('இன்று குழந்தை கவிதா வீட்டுக்கு போனேன். Weight 9.4 கிலோ. சரியா சாப்பிடல, fever இருக்கு.', 'ta', T);
    expect(x.fields).toMatchObject({ name: 'கவிதா', beneficiaryType: 'child', weightKg: 9.4, concerns: ['not eating', 'fever'] });
    expect(x.fields.note).toContain('fever');
  });
  it('Hindi: half kilos, and a negated concern is not recorded', () => {
    const x = extractVisit('Aaj maine Priya ke ghar visit kiya, bachchi ka wazan saadhe nau kilo hai, bukhar nahi hai', 'hi', T);
    expect(x.fields).toMatchObject({ name: 'Priya', beneficiaryType: 'child', weightKg: 9.5, concerns: [] });
  });
  it('English pregnant woman', () => {
    const x = extractVisit('Visited Lakshmi, she is pregnant, weight 54 kg, not eating well', 'en', T);
    expect(x.fields).toMatchObject({ name: 'Lakshmi', beneficiaryType: 'pregnant', weightKg: 54, concerns: ['not eating'] });
  });
  it('prefers a name already in the records', () => {
    const x = extractVisit('meena weight 8 kilo', 'en', T, [{ name: 'Meena', beneficiaryType: 'child' }]);
    expect(x.fields.name).toBe('Meena');
    expect(x.fields.beneficiaryType).toBe('child');
  });
});

describe('confirm-loop intents', () => {
  it('yes / no in four languages', () => {
    for (const y of ['yes', 'haan', 'हाँ', 'aama', 'ஆமா', 'avunu', 'అవును', 'sahi hai']) expect(parseYesNo(y)).toBe('yes');
    for (const n of ['no', 'nahi', 'illai', 'ledu', 'sahi nahi hai', 'not correct']) expect(parseYesNo(n)).toBe('no');
    expect(parseYesNo('hot meals 14')).toBeNull();
  });
  it('a correction names only the field she changed', () => {
    expect(parseCorrection('change hot meals to 14', 'daily', 'en', T)).toEqual({ hotMeals: 14 });
    expect(parseCorrection('hot meals 16 kar do', 'daily', 'hi', T)).toEqual({ hotMeals: 16 });
    expect(parseCorrection('சூடான உணவு 14 ஆக மாற்று', 'daily', 'ta', T)).toEqual({ hotMeals: 14 });
    expect(parseCorrection('weight 9.8 kilo', 'visit', 'en', T)).toEqual({ weightKg: 9.8 });
    expect(parseCorrection('name is Radha', 'visit', 'en', T)).toMatchObject({ name: 'Radha' });
  });
  it('bare numbers for guided answers', () => {
    expect(bareNumber('barah', 'hi')).toBe(12);
    expect(bareNumber('இருபது', 'ta')).toBe(20);
    expect(bareNumber('12 or 20 or 30', 'en')).toBeNull();
  });
});

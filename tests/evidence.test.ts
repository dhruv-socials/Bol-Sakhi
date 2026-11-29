import { describe, expect, it } from 'vitest';
import { segments } from '../web/src/components/Highlight';
import { parseCorrection } from '../web/src/extract/intents';
import { extractDaily, extractPerson, extractVisit } from '../web/src/extract/rules';
import type { Extraction } from '../web/src/types';

const T = '2026-11-27';

/** The exact words of the cleaned sentence that produced a field. */
function words(x: Extraction<unknown>, field: string): string[] {
  const e = x.evidence?.find((v) => v.field === field);
  return (e?.spans ?? []).map(([s, end]) => x.cleaned!.slice(s, end));
}

describe('"What I understood" evidence', () => {
  it('Hinglish daily record: each number points at the words that produced it', () => {
    const x = extractDaily('Aaj 18 bachche aaye, garam khana 20 bachchon ne khaya. Take home ration bachchon ko 12, garbhvati mahilaon ko 5, dhatri maon ko 4.', 'hi', T);
    expect(words(x, 'attendance')).toEqual(['18', 'aaye']);
    expect(words(x, 'hotMeals')).toEqual(['garam khana', '20', 'khaya']);
    expect(words(x, 'thrChildren')).toEqual(['Take home ration', 'bachchon', '12']);
    expect(words(x, 'thrPregnant')).toEqual(['garbhvati', '5']);
    expect(words(x, 'thrLactating')).toEqual(['dhatri', 'maon', '4']);
  });

  it('Tamil visit with English words: name, type, weight and concerns', () => {
    const x = extractVisit('இன்று குழந்தை கவிதா வீட்டுக்கு போனேன். Weight 9.4 கிலோ. சரியா சாப்பிடல, fever இருக்கு.', 'ta', T);
    expect(words(x, 'name')).toEqual(['கவிதா']);
    expect(words(x, 'beneficiaryType')).toEqual(['குழந்தை']);
    expect(words(x, 'weightKg')).toEqual(['Weight', '9.4', 'கிலோ']);
    expect(words(x, 'concerns')).toEqual(['சாப்பிடல', 'fever']);
  });

  it('spans stay valid when the cleaner removed fillers and hyphens are present', () => {
    const x = extractDaily('umm attendance - 18, hot-meals 16', 'en', T);
    expect(x.cleaned).toBe('attendance 18, hot meals 16');
    expect(words(x, 'attendance')).toEqual(['attendance', '18']);
    expect(words(x, 'hotMeals')).toEqual(['hot meals', '16']);
  });

  it('segments() splits a sentence into plain and highlighted runs', () => {
    const segs = segments('ab cd ef', [{ field: 'x', spans: [[3, 5]] }]);
    expect(segs).toEqual([{ text: 'ab ', field: null }, { text: 'cd', field: 'x' }, { text: ' ef', field: null }]);
  });
});

describe('registering a person by voice', () => {
  it('English, Hindi, Tamil and Telugu cues', () => {
    expect(extractPerson('Add Meena, she is pregnant', 'en', T).fields).toMatchObject({ name: 'Meena', beneficiaryType: 'pregnant', registeredOn: T });
    expect(extractPerson('naam Sunita hai, dhatri maa', 'hi', T).fields).toMatchObject({ name: 'Sunita', beneficiaryType: 'lactating' });
    expect(extractPerson('ரம்யாவை சேர், கர்ப்பிணி', 'ta', T).fields).toMatchObject({ name: 'ரம்யா', beneficiaryType: 'pregnant' });
    expect(extractPerson('పేరు రాధ, పాప', 'te', T).fields).toMatchObject({ name: 'రాధ', beneficiaryType: 'child' });
  });
  it('keeps names that merely end like an object-case suffix', () => {
    expect(extractVisit('రజని ఇంటికి వెళ్ళాను బరువు 10 కిలో', 'te', T).fields.name).toBe('రజని');
  });
  it('missing type is reported, not guessed', () => {
    const x = extractPerson('Add Meena', 'en', T);
    expect(x.fields.beneficiaryType).toBeNull();
    expect(x.missing_fields).toEqual(['beneficiaryType']);
  });
  it('corrections in person mode only touch name and type', () => {
    expect(parseCorrection('name is Radha, weight 12 kilo', 'person', 'en', T)).toEqual({ name: 'Radha' });
  });
});

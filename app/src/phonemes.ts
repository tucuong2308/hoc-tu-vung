export type Color = 'good' | 'ok' | 'bad';

export function colorFor(score: number): Color {
  return score >= 80 ? 'good' : score >= 60 ? 'ok' : 'bad';
}

export interface PhonemeResult {
  phoneme: string;
  score: number;
  color: Color;
  heardAs: string | null;
  isFinal: boolean;
}

export interface Assessment {
  overall: number;
  phonemes: PhonemeResult[];
  display: string;
}

export class NoSpeechError extends Error {
  constructor() {
    super('Không nghe thấy giọng nói');
    this.name = 'NoSpeechError';
  }
}

export function parseAssessment(json: any): Assessment {
  const best = json?.RecognitionStatus === 'Success' ? json?.NBest?.[0] : null;
  if (!best) throw new NoSpeechError();
  const raw: any[] = (best.Words ?? []).flatMap((w: any) => w.Phonemes ?? []);
  const phonemes: PhonemeResult[] = raw.map((p, i) => {
    const score = Number(p.PronunciationAssessment?.AccuracyScore ?? 0);
    const color = colorFor(score);
    let heardAs: string | null = null;
    if (color !== 'good') {
      const alt = (p.PronunciationAssessment?.NBestPhonemes ?? []).find((n: any) => n.Phoneme !== p.Phoneme);
      heardAs = alt ? String(alt.Phoneme) : null;
    }
    return { phoneme: String(p.Phoneme), score, color, heardAs, isFinal: i === raw.length - 1 };
  });
  return {
    overall: Number(best.PronunciationAssessment?.AccuracyScore ?? 0),
    phonemes,
    display: String(json.DisplayText ?? ''),
  };
}

const FINAL = 'âm cuối';
const TIPS: Record<string, string> = {
  's': `/s/ là ${FINAL}: đẩy hơi ra rõ ở cuối từ, đừng bỏ trống.`,
  't': `/t/ là ${FINAL}: chạm đầu lưỡi lên lợi trên rồi bật hơi nhẹ.`,
  'k': `/k/ là ${FINAL}: bật nhẹ ở cuống họng, đừng nuốt âm.`,
  'd': `/d/ là ${FINAL}: chạm đầu lưỡi lên lợi trên và bật, đừng bỏ qua.`,
  'θ': 'Âm /θ/: đặt đầu lưỡi giữa hai hàm răng rồi thổi hơi ra, không phải /t/ hay /s/.',
  'ð': 'Âm /ð/: đặt đầu lưỡi giữa hai hàm răng và rung dây thanh, không phải /d/ hay /z/.',
  'ʃ': 'Âm /ʃ/: chu môi, lưỡi lùi lại, thổi hơi như "suỵt".',
  'ʒ': 'Âm /ʒ/: giống /ʃ/ (chu môi) nhưng có rung dây thanh.',
  'z': 'Âm /z/: giống /s/ nhưng có rung dây thanh ở cổ họng.',
  'æ': 'Âm /æ/: mở miệng rộng hơn /e/, hạ hàm xuống.',
  'iː': 'Âm /iː/ dài hơn /ɪ/: kéo dài, môi dẹt.',
  'ɪ': 'Âm /ɪ/ ngắn hơn /iː/: đọc ngắn và thả lỏng.',
  'uː': 'Âm /uː/ dài hơn /ʊ/: kéo dài, môi tròn.',
  'ʊ': 'Âm /ʊ/ ngắn hơn /uː/: đọc ngắn và thả lỏng môi.',
  'r': 'Âm /r/: cuộn lưỡi nhẹ, không chạm vòm miệng, đừng đọc thành /l/.',
  'l': 'Âm /l/: chạm đầu lưỡi lên lợi trên, đừng đọc thành /r/.',
};

export function tipFor(phoneme: string, heardAs: string | null, isFinal: boolean): string | null {
  if (['s', 't', 'k', 'd'].includes(phoneme)) return isFinal ? TIPS[phoneme] : null;
  if (phoneme === 'æ') return heardAs === 'e' ? TIPS['æ'] : null;
  if (phoneme === 'r') return heardAs === 'l' ? TIPS['r'] : null;
  if (phoneme === 'l') return heardAs === 'r' ? TIPS['l'] : null;
  if (phoneme === 'iː') return heardAs === 'ɪ' ? TIPS['iː'] : null;
  if (phoneme === 'ɪ') return heardAs === 'iː' ? TIPS['ɪ'] : null;
  if (phoneme === 'uː') return heardAs === 'ʊ' ? TIPS['uː'] : null;
  if (phoneme === 'ʊ') return heardAs === 'uː' ? TIPS['ʊ'] : null;
  return TIPS[phoneme] ?? null;
}

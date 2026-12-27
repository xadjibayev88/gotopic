// Har xarakterning birinchi gapi: suhbat ichida xarakter almashganda va «Ovozini eshitish» bosilganda o'quvchi tilida aytiladi.
// Tayyor matn — AI so'rovi ketmaydi. Murojaat xarakterga mos (server/personas.ts bilan bir xil).
import type { CharacterId, ExplainLang } from './characters';

const TARGET: Record<CharacterId, string> = {
  classic: '좋아요, 같이 해요!',
  strict: '자, 시작하겠습니다.',
  kind: '천천히 해도 괜찮아.',
  witty: '자, 준비됐어요?',
  adult: '야, 빨리 시작하자!',
};

const LINES: Record<CharacterId, Record<ExplainLang, string>> = {
  classic: {
    uz: 'Men klassik Horiman. Bemalol gapiring, xatoni birga tuzatamiz.',
    en: "I'm Classic Hori. Speak freely, we'll fix mistakes together.",
    ru: 'Я классический Хори. Говорите свободно, ошибки исправим вместе.',
    tr: 'Ben Klasik Hori. Rahatça konuşun, hataları birlikte düzeltiriz.',
    kk: 'Мен классикалық Хоримін. Еркін сөйлеңіз, қатені бірге түзетеміз.',
    ky: 'Мен классикалык Хоримин. Эркин сүйлөңүз, катаны чогуу оңдойбуз.',
    tg: 'Ман Хории классикӣ ҳастам. Озод гап занед, хаторо якҷоя ислоҳ мекунем.',
    ko: '저는 클래식 호리예요. 편하게 말해요, 틀린 건 같이 고쳐요.',
    ja: 'クラシックなホリです。気楽に話してください。間違いは一緒に直しましょう。',
    zh: '我是经典版 Hori。放心说，错了我们一起改。',
    hi: 'मैं क्लासिक होरी हूँ। खुलकर बोलिए, ग़लतियाँ हम साथ में ठीक करेंगे।',
    id: 'Saya Hori Klasik. Bicara saja dengan santai, kesalahan kita perbaiki bersama.',
  },
  strict: {
    uz: "Professor Hori. Javoblaringiz to'liq gap bilan bo'lsin.",
    en: 'Professor Hori here. Full sentences only, please.',
    ru: 'Профессор Хори. Отвечайте полными предложениями.',
    tr: 'Profesör Hori. Lütfen tam cümlelerle cevap verin.',
    kk: 'Профессор Хори. Толық сөйлеммен жауап беріңіз.',
    ky: 'Профессор Хори. Толук сүйлөм менен жооп бериңиз.',
    tg: 'Профессор Хори. Бо ҷумлаи пурра ҷавоб диҳед.',
    ko: '호리 교수입니다. 완전한 문장으로 대답하세요.',
    ja: 'ホリ教授です。完全な文で答えてください。',
    zh: '我是 Hori 教授。请用完整的句子回答。',
    hi: 'मैं प्रोफ़ेसर होरी हूँ। कृपया पूरे वाक्य में उत्तर दीजिए।',
    id: 'Saya Profesor Hori. Jawab dengan kalimat lengkap.',
  },
  kind: {
    uz: "Jonim, men shu yerdaman. Shoshilma, har so'zing men uchun qadrli.",
    en: "I'm right here, dear. Take your time, every word you say makes me happy.",
    ru: 'Я рядом, дорогой человек. Не спеши, меня радует каждое твоё слово.',
    tr: 'Canım, buradayım. Acele etme, her sözün beni mutlu ediyor.',
    kk: 'Жаным, мен қасыңдамын. Асықпа, әр сөзің мені қуантады.',
    ky: 'Жаным, мен жаныңдамын. Шашылба, ар бир сөзүң мени кубантат.',
    tg: 'Ҷонам, ман дар паҳлӯятам. Шитоб накун, ҳар сухани ту маро шод мекунад.',
    ko: '나 여기 있어. 서두르지 마, 네 말 한마디 한마디가 좋아.',
    ja: 'そばにいるよ。ゆっくりでいいよ、君のひと言ひと言がうれしいな。',
    zh: '亲爱的，我就在这儿。慢慢来，你说的每句话我都喜欢。',
    hi: 'मैं यहीं हूँ, प्यारे दोस्त। आराम से बोलो, तुम्हारा हर शब्द मुझे ख़ुश करता है।',
    id: 'Aku di sini, Sayang. Pelan-pelan saja, setiap katamu membuatku senang.',
  },
  witty: {
    uz: "Zerikish tugadi, men keldim! Qani, meni kuldiring — faqat koreyscha.",
    en: "Boredom is over, I'm here! Go on, make me laugh, but in Korean.",
    ru: 'Скука отменяется, я пришёл! Ну-ка, рассмешите меня, только по-корейски.',
    tr: 'Sıkıntı bitti, ben geldim! Hadi güldürün beni, ama Korece.',
    kk: 'Зерігу бітті, мен келдім! Кәне, мені күлдіріңіз, бірақ корейше.',
    ky: 'Зеригүү бүттү, мен келдим! Кана, мени күлдүрүңүз, бирок корейче.',
    tg: 'Дилтангӣ тамом, ман омадам! Канӣ, маро хандонед, аммо ба кореягӣ.',
    ko: '지루함은 끝, 제가 왔어요! 자, 저를 웃겨 보세요. 한국어로요!',
    ja: '退屈はおしまい、私が来ました！さあ、笑わせてください。韓国語でね。',
    zh: '无聊结束了，我来啦！来，逗我笑，不过要用韩语。',
    hi: 'बोरियत ख़त्म, मैं आ गया! चलिए, मुझे हँसाइए, लेकिन कोरियाई में।',
    id: 'Bosan sudah tamat, saya datang! Ayo buat saya tertawa, tapi pakai bahasa Korea.',
  },
  adult: {
    uz: "Bo'ldi, darslik tugadi. Endi ko'chada qanday gaplashsa, shunday gaplashamiz.",
    en: "Alright, textbook's closed. Now we talk the way people talk on the street.",
    ru: 'Всё, учебник закрыт. Теперь говорим так, как говорят на улице.',
    tr: 'Tamam, kitap kapandı. Artık sokakta nasıl konuşuluyorsa öyle konuşuyoruz.',
    kk: 'Болды, оқулық жабылды. Енді көшеде қалай сөйлесе, солай сөйлесеміз.',
    ky: 'Болду, окуу китеби жабылды. Эми көчөдө кандай сүйлөсө, ошондой сүйлөшөбүз.',
    tg: 'Шуд, китоби дарсӣ пӯшида шуд. Акнун чунон гап мезанем, ки дар кӯча мезананд.',
    ko: '됐어, 교과서는 덮어. 이제 길거리에서 진짜 쓰는 말로 가자.',
    ja: 'はい、教科書はおしまい。ここからは街で本当に使う話し方でいくぞ。',
    zh: '行了，课本合上。现在开始说街上真正用的话。',
    hi: 'बस, किताब बंद। अब वैसे बात करेंगे जैसे लोग सड़क पर करते हैं।',
    id: 'Oke, buku ditutup. Sekarang kita ngobrol seperti orang di jalanan.',
  },
};

/** Xarakterning birinchi gapi: tushuntirish tilida + shu xarakterga mos koreyscha ibora. */
export const personaLine = (c: CharacterId, lang: ExplainLang): string => `${LINES[c][lang]} [fr]${TARGET[c]}[/fr]`;

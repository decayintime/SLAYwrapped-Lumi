// Язык итогов: русский или английский. Выбирается на стартовом экране, по умолчанию как у таверны.

let LANG = 'ru';
export const setLang = l => { LANG = l === 'en' ? 'en' : 'ru'; };
export const lang = () => LANG;
export const tr = (ru, en) => LANG === 'en' ? en : ru;
export const fmt = n => Number(n).toLocaleString(LANG === 'en' ? 'en-US' : 'ru-RU');
// число с дробью: в русском запятая, в английском точка
export const dec = (n, d = 2) => LANG === 'en' ? n.toFixed(d) : n.toFixed(d).replace('.', ',');
// множественное число: три русские формы и две английские
export const pl = (n, ru, en) => {
    if (LANG === 'en') return Math.abs(n) === 1 ? en[0] : en[1];
    n = Math.abs(n) % 100; const m = n % 10;
    return n > 10 && n < 20 ? ru[2] : m > 1 && m < 5 ? ru[1] : m === 1 ? ru[0] : ru[2];
};
// слова, которые склоняются по числу
export const W = {
    msg: [['сообщение', 'сообщения', 'сообщений'], ['message', 'messages']],
    chr: [['персонаж', 'персонажа', 'персонажей'], ['character', 'characters']],
    day: [['день', 'дня', 'дней'], ['day', 'days']],
    word: [['слово', 'слова', 'слов'], ['word', 'words']],
    reply: [['ответ', 'ответа', 'ответов'], ['reply', 'replies']],
    ver: [['версия', 'версии', 'версий'], ['version', 'versions']],
    time: [['раз', 'раза', 'раз'], ['time', 'times']],
    swipe: [['свайп', 'свайпа', 'свайпов'], ['swipe', 'swipes']],
    pic: [['картинка', 'картинки', 'картинок'], ['picture', 'pictures']],
};
export const p = (n, k) => pl(n, W[k][0], W[k][1]);
// язык таверны лежит в localStorage; если его нет, берём язык браузера
export const guessLang = () => {
    try { const l = String(localStorage.getItem('language') || navigator.language || 'en').toLowerCase(); return /^(ru|uk|be|kk)/.test(l) ? 'ru' : 'en'; } catch { return 'en'; }
};

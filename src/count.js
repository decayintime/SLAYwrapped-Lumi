import { SLOP, STOP, TICS, VERBS, KINDS } from './data.js';

// Счетовод: читает чаты по одному, считает и выбрасывает текст. Модель здесь не участвует.

// английские служебные слова: без них у англоязычных чатов словом года выходит «that»
const STOP_EN = 'that this with from have they them their there then than what when where which while were been being would could should will your yours into onto over under about after before again just like only even still also back down more most much some such very well here him his her hers she the and but not you for are was had has its our out off too who whom whose why how any all can did does doing done each few both own same other another these those through until upon without within against between because during himself herself itself myself yourself themselves something anything nothing everything someone anyone maybe really quite rather though although almost already always never ever once know knew think thought said says tell told make made take took come came going gone want wanted look looked looking around away across along toward towards enough didn doesn don wasn weren isn aren couldn wouldn shouldn hadn hasn haven won'.split(' ');
// служебное, что не бывает «фирменной вещью» персонажа: союзы, числительные, обороты
const STOP_MORE = 'которое которого котором которому которым которыми которую такого такую себе чего чему кого кому слишком вместо около возле вокруг против ради сквозь внутри снаружи конечно никто ничто нечто кто-то где-то когда-то какой-то какая-то какие-то такой-то немного много мало больше меньше лучше хуже самое самая самые самого самой одни одного одной одном другое другие другого другую каждый каждая каждое каждого чтоб чтобы будто словно самом деле сторону стороны сторона раза разу сотня сотни тысяча тысячи тысяч двести триста четыреста пятьсот шестьсот семьсот восемьсот девятьсот двадцать тридцать сорок пятьдесят шестьдесят семьдесят восемьдесят девяносто одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать четыре пять шесть семь восемь девять десять полтора несколько тире кавычки кавычках ботов бота боты промпт промпта ролевая ролевую ролевой'.split(' ');
// слова, которые стоят после запятой в конце реплики, но обращением не являются
const NOT_NAME = new Set('кстати пожалуйста похуй конечно наверное значит короче ладно правда например впрочем наоборот спасибо блять блин честно слушай смотри знаешь понимаешь видишь говорю думаю никогда всегда сейчас потом тоже вообще просто серьёзно серьезно реально типа давай хорошо плохо нормально вместе сегодня завтра вчера здесь быстро медленно тихо однако может возможно пожалуй собственно кажется точно именно наконец привет пока прости извини спокойно босиком наверняка вроде походу нахуй нахер пиздец жесть понял поняла ясно господи боже чёрт черт дальше снова опять слегка немного чуть совсем почти даже разве неужели вдруг теперь тогда иногда обычно пополам навсегда надолго заранее сразу стоп стой стойте тормози погоди подожди постой хватит тихо тише молчи забей остынь проехали please though anyway anyways right okay yeah sure maybe really actually honestly seriously listen look wait stop come fine well then here there today tonight again already always never sorry thanks hello alright either instead somehow sometimes apparently obviously exactly indeed perhaps probably alone anymore before done none else twice once more less somewhere anywhere nowhere everyone someone anyone tomorrow yesterday closer harder faster slower deeper gone true sure enough'.split(' '));
const stop = new Set(STOP.split(/\s+/).concat(STOP_EN, STOP_MORE));
const dict = Object.entries(SLOP).map(([k, r]) => [k, new RegExp(r, 'gi')]);
const ticList = Object.entries(TICS).map(([k, r]) => [k, new RegExp('^(?:' + r + ')')]);
const verbList = Object.entries(VERBS).map(([k, r]) => [k, new RegExp(r, 'gi')]);
const kindList = Object.entries(KINDS).map(([k, r]) => [k, new RegExp(r, 'i')]);

const IMAGE = /сгенерир|сгненерир|картин|останови ролплей|ooc|оос|generate.*image/i;
// по имени помощника не узнать: это только первая догадка для галочки на стартовом экране, решает человек
export const HELPER_GUESS = /helper|assistant|ассистент|помощник/i;
const WORD = /[a-zа-яё]+(?:-[a-zа-яё]+)?/gi;


// у таверны за годы было три формата даты: ISO, «November 5, 2025 3:12pm» и «2023-7-12 @14h 22m 33s 123ms»
const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const parseDate = s => {
    if (typeof s === 'number') return new Date(s);
    s = String(s);
    let m = s.match(/^([A-Za-z]{3})[a-z]* (\d+), (\d{4}) (\d+):(\d+)\s*(am|pm)/i);
    if (m && MONTHS.includes(m[1].toLowerCase())) {
        return new Date(+m[3], MONTHS.indexOf(m[1].toLowerCase()), +m[2], +m[4] % 12 + (/pm/i.test(m[6]) ? 12 : 0), +m[5]);
    }
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s*@\s*(\d{1,2})h\s*(\d{1,2})m\s*(\d{1,2})s(?:\s*(\d{1,3})ms)?/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], +(m[7] || 0));
    const d = new Date(/^\d{12,}$/.test(s) ? +s : s);
    return isNaN(d) ? null : d;
};
const pad = n => String(n).padStart(2, '0');
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// словари без встроенных ключей: у обычного объекта уже есть «constructor», «toString» и прочие,
// и слово «constructor» в ответе бота ломало подсчёт. В таких словарях эти ключи ничем не заняты
const bag = () => Object.create(null);
const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
const top1 = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0] || null;
const wordsOf = t => (t.match(WORD) || []).length;
const stem = w => w.length < 5 ? w : w.replace(/(ами|ями|ого|его|ому|ему|ыми|ими|ах|ях|ов|ев|ей|ой|ый|ий|ая|яя|ое|ее|ые|ие|ом|ем|ам|ям|ую|юю|а|я|ы|и|у|ю|е|о)$/, '');
const snip = (t, n) => { t = t.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n).replace(/\s\S*$/, '') + '…' : t; };

// Живой текст ответа: думалки, трекеры и прочие блоки не считаются.
// Обычная разметка снимается, а всё в нестандартных тегах (<thinking>, <log>, <hud>…) выбрасывается целиком.
const HTML = new Set('div span b i u s em strong small p br hr ul ol li img a font h1 h2 h3 h4 h5 h6 table thead tbody tr td th center blockquote code pre sub sup q cite mark'.split(' '));
// строка думалки это «[МЕТКА…», «МЕТКА:» или пронумерованный шаг «0. META», просто слово в начале абзаца прозой остаётся
const OPEN = '\\[\\s*[A-Z]{2,}[A-Z0-9_/&-]*', STEP = '\\d+\\.\\s*[A-Z]{3,}\\b';
// плюс любая служебная метка латинскими капсами в начале строки: «[STEP 1: …]», «✅ SLOW PACE: …», «**BEAT:**», «CURRENT TURN OUTCOME:».
// русская проза так не начинается, а пресеты у всех свои, списком их не перечислить
const CAPS = '[A-Z][A-Z0-9_/&-]*(?: [A-Z0-9_/&-]+){0,4}';
const THINK = new RegExp(`^\\s*(?:${OPEN}|${STEP}|[-•*✅❌☑🎲\\s]*\\[?\\s*\\**${CAPS}\\**\\s*[:\\]])`, 'u');
// в английском тексте строка «ANNA: привет» это реплика, а не думалка. Там метка капсом считается служебной,
// только если она в скобках, выделена жирным, идёт после значка или буллета, либо это известное слово вроде PLAN или NOTES
const KNOWN = '(?:PLAN|PLANNING|THOUGHTS?|THINKING|ANALYSIS|REASONING|NOTES?|STEPS?|CHECK|CHECKLIST|DRAFT|OUTLINE|GOALS?|CONTEXT|SUMMARY|STATUS|TRACKER|BEAT|TONE|STYLE|RULES?|REMINDER|TASK|OUTPUT|INPUT|REVIEW|INTENT|STRATEGY)';
const THINK_EN = new RegExp(`^\\s*(?:${STEP}|[-•*\\s]*\\[\\s*\\**${CAPS}\\**\\s*[:\\]]|\\s*\\*\\*${CAPS}:?\\*\\*|\\s*[-•✅❌☑🎲]\\s*\\**${CAPS}\\**\\s*:|${KNOWN}(?: [A-Z0-9_/&-]+){0,3}\\s*:)`, 'u');
const tagList = s => new Set(String(s || '').toLowerCase().split(/[\s,<>/]+/).filter(k => /^[\w-]+$/.test(k)));
let skipTags = new Set(), keepTags = new Set(), cut = bag();
// Трекеры и панели, свёрстанные обычными тегами: таблицы, блоки кода, div с классом или с оформлением блока
// (рамка, фон, сетка), такие же span и p. Просто цветной <span> или <font> это реплика, она остаётся.
// Вырезанное видно на экране «Готово»; тег из поля «не вырезать» остаётся целиком
const BOX = /(?<![\w-])(?:border|background|box-shadow|grid|flex)[\w-]*\s*:|(?<![\w-])display\s*:\s*(?:flex|grid|inline-block|block|table)|(?<![\w-])(?:position|float)\s*:/i;
const cutBlocks = t => {
    if (!/<(?:div|table|pre|code|span|font|p|section)\b/i.test(t)) return t;
    const drop = k => { inc(cut, k); return ' '; };
    for (const k of ['table', 'pre', 'code']) if (!keepTags.has(k)) t = t.replace(new RegExp(`<${k}\\b[^>]*>[\\s\\S]*?<\\/${k}\\s*>`, 'gi'), () => drop(k));
    // div идут от самого вложенного наружу: оформленный вырезается целиком, простой раскрывается
    if (!keepTags.has('div')) for (let i = 0, hit = true; hit && i < 30; i++) {
        hit = false;
        t = t.replace(/<div\b([^>]*)>((?:(?!<div\b)[\s\S])*?)<\/div\s*>/gi, (m, attrs, inner) => { hit = true; return /\bclass\s*=/i.test(attrs) || BOX.test(attrs) ? drop('div') : ' ' + inner + ' '; });
    }
    return t.replace(/<(span|font|p|section)\b([^>]*)>[\s\S]*?<\/\1\s*>/gi, (m, tag, attrs) => BOX.test(attrs) && !keepTags.has(tag.toLowerCase()) ? drop(tag.toLowerCase()) : m);
};
const HTML_RE = new RegExp(`<\\/?(${[...HTML].join('|')})\\b[^>]*>`, 'gi');
export const norm = t => {
    t = t.replace(/\u2800/g, ' ').replace(/```[\s\S]*?```/g, ' ');
    const end = t.search(/<\/(?:think|thinking|reasoning)>/i), open = t.search(/<(?:think|thinking|reasoning)\b/i);
    if (end >= 0 && (open < 0 || open > end)) t = t.slice(t.indexOf('>', end) + 1); // начало думалки срезано, остался только конец
    t = cutBlocks(t);
    // обычный тег, который человек сам велел вырезать
    for (const k of skipTags) if (HTML.has(k)) t = t.replace(new RegExp(`<${k}\\b[^>]*>[\\s\\S]*?<\\/${k}\\s*>`, 'gi'), () => { inc(cut, k); return ' '; });
    // обычная разметка снимается первой: иначе думалка внутри <p> или <b> пряталась за ним и считалась прозой
    t = t.replace(HTML_RE, (m, tag) => keepTags.has(tag.toLowerCase()) ? m : ' ');
    t = t.replace(/<([a-zA-Z_][\w-]*)\b[^>]*>[\s\S]*?<\/\1\s*>/g, (m, tag) => {
        const k = tag.toLowerCase();
        if (keepTags.has(k)) return m;
        inc(cut, k);
        return ' ';
    });
    for (const k of skipTags) t = t.replace(new RegExp(`<${k}\\b[^>]*>[\\s\\S]*$`, 'i'), ' '); // свой тег без закрывающего
    t = t.replace(/<(?:think|thinking|reasoning)\b[^>]*>[\s\S]*$/i, ' '); // не закрытая думалка
    return t.replace(/<[^>]+>/g, ' ');
};
// строка трекера: «🕐 Время: …», «**Location:** …», кусок JSON, строка таблицы, «14:30 | Бар | дождь»
const TRACK = /^[^\p{L}\p{N}]*(?:INFOBLOCK|(?:Время|Локация|Дата|Погода|Место|Одежда|Настроение|Статус|Инвентарь|Отношения|Сезон|Time|Date|Location|Weather|Outfit|Clothes|Clothing|Mood|Status|Inventory|Season)\**\s*:)|^\s*[{}]|^\s*"[\w -]+":|^\s*\|/iu;
const isTrack = l => TRACK.test(l) || (l.length < 240 && l.split(' | ').length >= 3);
export const clean = t => {
    t = norm(t);
    // в русском сообщении любая метка латинским капсом служебная, в английском правило осторожнее.
    // английским считается сообщение почти без кириллицы: у русской прозы с длинной английской думалкой латиницы бывает больше
    const cyr = (t.match(/[а-яё]/gi) || []).length, lat = (t.match(/[a-z]/gi) || []).length;
    const think = cyr * 50 >= lat ? THINK : THINK_EN;
    const lines = t.split('\n'), out = [];
    let skip = false;
    for (const l of lines) {
        if (think.test(l)) { skip = true; continue; } // думалка без тегов идёт абзацами до пустой строки
        if (skip && !l.trim()) { skip = false; continue; }
        if (!skip && !isTrack(l)) out.push(l);
    }
    return out.join('\n').replace(/https?:\S+/g, ' ');
};

const normModel = k => {
    if (!k) return null;
    const raw = String(k).replace(/^\[.*?\]/, '').trim();
    if (!raw) return null;
    // Preserve Lumiverse's native `provider / model` display (e.g. `custom / glm-5-3`)
    if (raw.includes(' / ')) return raw.replace(/-\d{6,}$/, '').slice(0, 36);
    const s = raw.toLowerCase();
    let m = s.match(/claude-(opus|sonnet|haiku)-(\d)[-.]?(\d)?(?!\d)/);
    if (m) return m[1][0].toUpperCase() + m[1].slice(1) + ' ' + m[2] + (m[3] ? '.' + m[3] : '');
    m = s.match(/gemini-([\d.]+)-(pro|flash)/);
    if (m) return `Gemini ${m[1]} ${m[2][0].toUpperCase() + m[2].slice(1)}`;
    m = s.match(/gemini-(\d)-(\w+)/);
    if (m) return `Gemini ${m[1]} ${m[2][0].toUpperCase() + m[2].slice(1)}`;
    return raw.replace(/-\d{6,}$/, '').slice(0, 32);
};

// Слово года. У всех ботов одни и те же пальцы, глаза, голос, «секунда» и «медленно», и слово года у всех выходило одинаковым.
// Отсеиваем части тела, взгляд и голос, общие слова прозы, прилагательные и наречия: остаются вещи вроде «карман», «джинсы», «телефон»
const BLAND_RU = /^(?:пальц|палец|рук(?!ав)|ручк|глаз|голов|плеч|спин|колен|лиц[оау]?$|лицом|ладон|волос|губ|ше[яиюей]$|груд|бедр|бёдр|живот|кож[аиуе]$|ног[аиуе]?$|ногам|ступн|щек|щёк|подбород|челюст|лоб$|лба$|нос$|носа$|уш[иа]$|ухо$|бров|ресниц|зрач|локт|локот|запяст|кулак|затыл|висок$|тел[оау]?$|сердц|взгляд|голос|улыбк|ухмылк|шёпот|шепот|дыхани|слов[оау]?$|секунд|минут|мгновени|мест[оау]?$|человек|людей|звук|воздух|двер|стен[аыуе]?$|раз$|момент|время|времени|вещ|сторон|комнат|шаг|тон$|тоне$|тоном$)/;
// прилагательное узнаём по окончанию; отглагольные существительные («молчание») и «покой», «герой» не трогаем
const ADJ_RU = /(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ому|ему|ым|им|ыми|ими|ую|юю)$/;
const NOUN_RU = /(?:ание|ение|ятие|итие|ытие|ания|ения|анию|ению|анием|ением)$|^(?:покой|герой|бой|зной|прибой|слой|строй|рой|конвой|отбой|сценарий|гений)$/;
const ADV_RU = new Set('прямо медленно тихо ровно обратно вниз назад быстро снова почти сразу вдруг вокруг резко едва наконец почему тяжело глядя мягко коротко долго громко спокойно легко просто нормально хорошо плохо сильно слабо осторожно аккуратно внимательно неожиданно достаточно явно совсем вполне точно действительно спустя вновь опять туда сюда оттуда отсюда наверх вверх внутрь наружу рядом позади впереди сзади близко далеко ближе дальше выше ниже глубже громче тише медленнее быстрее чуть'.split(' '));
const BLAND_EN = /^(?:fingers?|hands?|eyes?|head|shoulders?|back|knees?|face|palms?|hair|lips?|neck|chest|hips?|thighs?|stomach|skin|legs?|feet|foot|cheeks?|chin|jaw|forehead|nose|ears?|brows?|eyebrows?|lashes|pupils?|elbows?|wrists?|fists?|body|arms?|throat|mouth|teeth|tongue|heart|belly|voice|gaze|look|glance|smile|smirk|grin|breath|words?|seconds?|moments?|minutes?|place|man|woman|person|people|sound|air|door|walls?|room|time|things?|way|side|bit|step|tone)$/;
const NOUN_LY = /^(?:family|jelly|lily|holly|ally|bully|rally|reply|supply|assembly|butterfly|firefly|anomaly|monopoly|melancholy|folly)$/;
const bland = w => /[а-яё]/.test(w) ? BLAND_RU.test(w) || ADV_RU.has(w) || (ADJ_RU.test(w) && !NOUN_RU.test(w)) : BLAND_EN.test(w) || (/^[a-z]{3,}ly$/.test(w) && !NOUN_LY.test(w));

// латинское имя с затесавшейся кириллической буквой («Sаsuke» с русской «а») приводим к латинице, иначе это для склейки другое имя.
// Трогаем только слова, где смешаны оба алфавита: обычные русские имена не меняются
const LOOKALIKE = { а: 'a', в: 'b', е: 'e', ё: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i' };
const sameLetters = w => /[a-z]/.test(w) && /[а-яёі]/.test(w) ? w.replace(/[авеёкмнорстухі]/g, ch => LOOKALIKE[ch]) : w;

// делит сообщение игрока на ООС и роль. ООС пишут по-разному: «OOC: …», «(ooc …)», «[*OOC: …*]», «**OOC:**»,
// «{ООС …}» русскими буквами, «(( … ))», «[[ … ]]», строка с «// …». Сообщение целиком в круглых скобках тоже ООС
const OOC_WORD = '[oо][oо][cс](?!\\p{L})';
const OOC_START = new RegExp(`^[\\s*_~]*[([{]?[\\s*_~]*${OOC_WORD}|^\\/\\/`, 'iu');
const OOC_PART = new RegExp(`[([{][\\s*_~]*${OOC_WORD}[^)\\]}]*[)\\]}]?|(?<!\\p{L})${OOC_WORD}\\s*[:—-][^\\n]*|\\(\\([^)]+\\)\\)|\\[\\[[^\\]]+\\]\\]|(?:^|\\n)\\s*\\/\\/[^\\n]*|останови ролплей[^\\n]*`, 'giu');
const split = t => {
    t = t.trim();
    if (OOC_START.test(t) || /^останови ролплей/i.test(t) || /^\(.*\)$/s.test(t)) return { ooc: t, rp: '' };
    const parts = [...t.matchAll(OOC_PART)].map(x => x[0]);
    let rp = t;
    for (const x of parts) rp = rp.replace(x, ' ');
    if (!/\p{L}/u.test(rp)) rp = ''; // от роли остались одни звёздочки и скобки
    return { ooc: parts.join(' '), rp };
};

// Смут: слова трёх уровней и баллы. Однозначное слово даёт 3 балла, характерное 2, слово обстановки 1.
// Сообщение откровенное, если набрало 5 баллов и в нём есть хотя бы одно однозначное слово или два характерных.
// Все слова проверяются с начала слова: иначе «трах» находится в слове «страх»
const hotList = (list, en) => list.map(r => new RegExp((en ? '(?<![a-z])' : '(?<![а-яё])') + '(?:' + r + ')', 'i'));
const HOT3 = [...hotList(['член(?:а|у|ом|е|ы)?(?![а-яё])', 'клитор', 'оргазм', 'эрекци', 'влагалищ|вагин', 'сперм', 'минет', 'отсос(?:ал|ать|и|у)', 'презерватив', '(?:вы|от|за|по|на)?трах(?:а|н|ал|ать)', 'промежност', 'насажива', 'вош[её]л в не[её]|вошла в него', 'анус|анальн', 'дроч', 'мастурб']),
    ...hotList(['cock', 'pussy', 'clit', 'cum(?:s|ming)?(?![a-z])', 'orgasm|climax', 'erection|hard-?on', 'blowjob', 'condom'], true)];
const HOT2 = [...hotList(['конч(?:ил|ила|ает|аю|ить|у)(?![а-яё])', 'смазк', 'стояк', 'киск', 'головк', 'сосок|соск(?:и|ов|ам|а)(?![а-яё])', 'возбужд', 'набух', '(?:за)?стон(?:ет|ал|ала|ы|ать|ом)?(?![а-яё])', 'толчк|толчок|толкнулся', 'ягодиц', 'выгнул|выгиба', 'латекс', 'плоть', 'раздвин', 'ширинк', 'обнаж[её]н|нагот', 'трусик|лифчик|бюстгальтер']),
    ...hotList(['thrust', 'moan', 'nipple', 'arous', 'naked|nude'], true)];
const HOT1 = hotList(['б[её]др', 'пульсир', 'судорог', 'матрас|простын', 'впил', 'ускорил|темп(?![а-яё])', 'поцел|целова', 'кружев', 'глубже', 'влажн', 'растягив', 'стенки']);
const hits = (list, t) => { let n = 0; for (const re of list) if (re.test(t)) n++; return n; };
const isHot = t => { const s = hits(HOT3, t), m = hits(HOT2, t); if (!s && m < 2) return false; return 3 * s + 2 * m + hits(HOT1, t) >= 5; };

// файл аватарки персоны: «thumbnail?type=persona&file=123-Mira.png» у новых таверн, «User Avatars/123-Mira.png» у старых
const personaFile = s => {
    s = String(s || '');
    const m = s.match(/[?&]file=([^&]+)/);
    if (m) { try { return decodeURIComponent(m[1]); } catch { return m[1]; } }
    const k = s.indexOf('User Avatars/');
    return k >= 0 ? s.slice(k + 13) : null;
};

// по несколько запросов сразу: по одному сотни карточек грузятся минуту
async function pool(items, n, fn) {
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (next < items.length) { const i = next++; await fn(items[i], i); } }));
}

// встроенный ассистент Таверны (кнопка на стартовом экране) не считается вообще: его карточка создаётся сама.
// Если ассистентом на стартовом экране выбрали свою карточку, это обычный персонаж, часто основной в ролке: его считаем
export function ourChars(ctx = SillyTavern.getContext()) {
    return (ctx.characters || []).filter(ch => ch.avatar !== 'default_Assistant.png');
}

async function listChats(ctx, post, onList, light, year) {
    const out = [];
    let done = 0;
    const chars = ourChars(ctx);
    await pool(chars, light ? 3 : 6, async ch => {
        let list = [];
        // полный список, не simple: сервер сам говорит дату последнего сообщения и число сообщений каждого чата
        try { const res = await post('/api/characters/chats', { avatar_url: ch.avatar }); if (res.ok) list = await res.json(); } catch { /* карточка без чатов */ }
        onList?.(++done, chars.length);
        if (!Array.isArray(list)) return;
        for (const f of list) {
            const id = f.file_id ?? String(f.file_name || '').replace(/\.jsonl$/, ''); // в старых таверных file_id не было
            if (!id) continue;
            // чат закончился раньше нужного года: скачивать его незачем, хватит даты и числа сообщений
            const last = f.last_mes ? parseDate(f.last_mes) : null;
            out.push({ id, dir: ch.avatar.replace(/\.[^.]+$/, ''), avatar: ch.avatar, card: ch.name, old: last && last.getFullYear() < year ? { last, items: +f.chat_items || 0 } : null, get: () => post('/api/chats/get', { ch_name: ch.name, file_name: id, avatar_url: ch.avatar }) });
        }
    });
    for (const g of ctx.groups || []) {
        for (const id of g.chats || []) out.push({ id: String(id), dir: 'group:' + g.name, avatar: null, group: g.name, members: Array.isArray(g.members) ? g.members : [], get: () => post('/api/chats/group/get', { id }) });
    }
    return out;
}

// hideTop: карточки (имя файла без .png), которые считаются во всех цифрах, но не попадают в рейтинги персонажей
// light: телефон или слабое устройство, меньше чатов в памяти одновременно
// source: свой способ достать список чатов (для приложений, где нет таверны), tokens: свой счётчик токенов
export async function runCount({ year, onProgress, onList, isCancelled, skip, keep, hideTop = [], light = false, source = null, tokens: countTokens = null }) {
    const hideDirs = new Set(hideTop);
    skipTags = tagList(skip); keepTags = tagList(keep); cut = bag();
    const ctx = source ? null : SillyTavern.getContext();
    const post = (u, b) => fetch(u, { method: 'POST', headers: ctx.getRequestHeaders(), body: JSON.stringify(b) });
    const t0 = performance.now();

    const listed = source ? await source(year, onList) : await listChats(ctx, post, onList, light, year), files = listed.filter(f => !f.old);
    if (isCancelled?.()) return null;
    const seen = new Set(), swipes = new Map(), C = bag(), W = bag(), lower = bag(), cap = bag(), V = bag(), Vs = bag(), shortMsgs = bag();
    const G = new Map();
    const months = Array.from({ length: 12 }, () => ({ n: 0, chars: bag(), models: bag() }));
    const stamps = []; // время и персонаж каждого сообщения года: из них считаются сессии и самый плотный день
    const byDay = bag(), hours = Array(24).fill(0), models = bag(), tics = bag(), slop = bag(), modelSlop = bag(), playerSlop = bag(), verbs = bag();
    const ooc = { msgs: 0, words: 0, kinds: bag(), chars: bag(), stopRp: 0 };
    const rp = { msgs: 0, words: 0 };
    const sum = { total: 0, botCount: 0, userCount: 0, botWords: 0, userWords: 0, reasoningWords: 0, night: 0, rpReplies: 0, rpWords: 0 };
    let longest = null, firstOfYear = null, lastAt = null, sinceGc = 0, picTotal = 0, lastHot = false;
    const hotKeys = new Set(), smut = { scenes: 0, msgs: 0 };
    const personas = bag(); // от чьего лица ты писала: имя персоны и её аватарка лежат в каждом твоём сообщении
    // длина ответа в токенах: копим знаки, а токенайзер таверны вызываем один раз на горсти сообщений, чтобы узнать токенов на знак
    const tok = { u: 0, uN: 0, b: 0, bN: 0, uS: [], bS: [] };
    // горсть выбирается по хэшу сообщения, а не случайно: при пересчёте те же сообщения и те же цифры
    const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
    const sample = (list, key, t) => {
        const h = hash(key);
        if (list.length < 80) { list.push([h, t]); return; }
        let mi = 0;
        for (let i = 1; i < 80; i++) if (list[i][0] > list[mi][0]) mi = i;
        if (h < list[mi][0]) list[mi] = [h, t];
    };

    // групповой чат: каждая реплика засчитывается персонажу, который её написал (в сообщении лежит файл его карточки),
    // твоя реплика тому, кто ответил следующим, а если после тебя никто не ответил, тому, кто говорил перед тобой.
    // Так персонажи из групп попадают в рейтинги вместе со своими личными чатами, а не уходят безликой «группе»
    // имя без регистра и значков над буквами: «Renee» в сообщении это карточка «Renée»
    const fold = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const cardByFile = new Map(), cardByName = new Map();
    for (const ch of ctx?.characters || []) { if (!ch?.avatar) continue; cardByFile.set(ch.avatar, ch); if (ch.name && !cardByName.has(fold(ch.name))) cardByName.set(fold(ch.name), ch.avatar); }
    const groupWho = (f, chat) => {
        const inGroup = new Map();
        for (const a of f.members) { const ch = cardByFile.get(a); if (ch?.name && !inGroup.has(fold(ch.name))) inGroup.set(fold(ch.name), a); }
        const of = m => {
            const nm = typeof m.name === 'string' ? m.name.replace(/\s+/g, ' ').trim() : '';
            const a = (typeof m.original_avatar === 'string' && m.original_avatar) || (nm && (inGroup.get(fold(nm)) || cardByName.get(fold(nm))));
            if (a) { const ch = cardByFile.get(a); return [a.replace(/\.[^.]+$/, ''), ch ? a : null, ch?.name || nm || null]; } // карточку удалили: считаем без портрета
            return nm ? ['name:' + nm, null, nm] : null;
        };
        const who = chat.map(m => m && !m.is_user && typeof m.mes === 'string' && !m.extra?.type ? of(m) : null);
        let near = null;
        for (let i = who.length - 1; i >= 0; i--) { if (chat[i]?.is_user) who[i] = near; else if (who[i]) near = who[i]; }
        near = null;
        for (let i = 0; i < who.length; i++) { if (chat[i]?.is_user) who[i] ??= near; else if (who[i]) near = who[i]; }
        return who;
    };

    const person = (dir, avatar, card) => C[dir] ??= { dir, avatar, card, names: bag(), all: 0, allUser: 0, y: 0, yUser: 0, words: 0, yReal: 0, days: new Set(), months: Array(12).fill(0), firstEver: null, lastEver: null, onlyImages: true, last: null };

    const takeBot = (m, c, d) => {
        const txt = clean(m.mes), w = wordsOf(txt), tech = hideDirs.has(c.dir);
        lastHot = !tech && isHot(txt);
        sum.botCount++; sum.botWords += w;
        swipes.set(d.key, Math.max(swipes.get(d.key) || 0, m.swipes?.length || 1));
        if (m.extra?.reasoning) sum.reasoningWords += wordsOf(m.extra.reasoning);
        const model = normModel(m.extra?.model);
        if (model) { inc(models, model); inc(months[d.getMonth()].models, model); }
        if (!longest || w > longest.w) longest = { w, dir: c.dir, text: snip(txt, 120) };
        if (tech) return w;

        tok.b += txt.length; tok.bN++; sample(tok.bS, d.key, txt);
        sum.rpReplies++; sum.rpWords += w;
        const ms = model ? modelSlop[model] ??= { replies: 0, words: 0, hits: 0 } : null;
        if (ms) { ms.replies++; ms.words += w; }
        for (const [k, re] of dict) {
            const hits = txt.match(re);
            if (!hits) continue;
            inc(slop, k, hits.length);
            if (ms) ms.hits += hits.length;
        }
        const t = txt.toLowerCase().match(WORD) || [];
        for (let i = 0; i < t.length; i++) {
            const x = t[i];
            for (const [k, re] of ticList) if (re.test(x)) { inc(tics, k); break; }
            if (x.length > 3 && !stop.has(x)) {
                const o = W[stem(x)] ??= { n: 0, forms: bag(), by: bag() };
                o.n++; inc(o.forms, x); inc(o.by, c.dir);
            }
            if (i + 3 <= t.length) {
                const g = [x, t[i + 1], t[i + 2]];
                if (g.filter(y => y.length > 3 && !stop.has(y)).length >= 2) {
                    const key = g.join(' '), o = G.get(key);
                    if (o) { o.n++; o.by.add(c.dir); } else G.set(key, { n: 1, by: new Set([c.dir]) });
                }
            }
        }
        for (const x of txt.match(/(?<![А-ЯЁа-яёA-Za-z])[а-яёa-z]+(?:-[а-яёa-z]+)?/g) || []) inc(lower, x);
        for (const x of txt.matchAll(/[а-яёa-z,]\s([А-ЯЁA-Z][а-яёa-z]+)/g)) inc(cap, x[1].toLowerCase());
        for (const x of txt.matchAll(/[,—]\s+([а-яёa-z]{4,12})(?=[.!?,…]\s*(?:["»”]|$|\n))/gm)) if (!stop.has(x[1])) { const o = V[x[1]] ??= { n: 0, by: bag() }; o.n++; inc(o.by, c.dir); }
        for (const x of txt.matchAll(/(?:^|["«“„]|[—–]\s)([А-ЯЁA-Z][а-яёa-z]{3,11})(?=[,!])/gm)) inc(Vs, x[1].toLowerCase());
        if (++sinceGc > 400) { sinceGc = 0; if (G.size > (light ? 120000 : 300000)) for (const [k, o] of G) if (o.n < 2) G.delete(k); }
        return w;
    };

    const takeUser = (m, c, d) => {
        const txt = norm(m.mes), w = wordsOf(txt);
        sum.userCount++; sum.userWords += w;
        if (hideDirs.has(c.dir)) return w;
        tok.u += txt.length; tok.uN++; sample(tok.uS, d.key, txt);
        c.uChars = (c.uChars || 0) + txt.length; c.uN = (c.uN || 0) + 1;
        const p = split(txt);
        if (p.ooc) {
            ooc.msgs++; ooc.words += wordsOf(p.ooc); inc(ooc.chars, c.dir);
            ooc.stopRp += (p.ooc.match(/останови ролплей/gi) || []).length;
            for (const [k, re] of kindList) if (re.test(p.ooc)) inc(ooc.kinds, k);
            // в «словечки» идёт сама просьба, без обёртки [ooc: …] и скобок
            const s = p.ooc.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^(?:[(\[{\s*_~]|\/\/)*(?:[oо][oо][cс](?!\p{L}))?[\s:—.*_~-]*/u, '').replace(/[)\]}\s*_~.]+$/u, '');
            if (s && s.length <= 40) inc(shortMsgs, s);
        }
        if (p.rp.trim()) {
            rp.msgs++; rp.words += wordsOf(p.rp);
            for (const [k, re] of verbList) { const h = p.rp.match(re); if (h) inc(verbs, k, h.length); }
            for (const [k, re] of dict) { const h = p.rp.match(re); if (h) inc(playerSlop, k, h.length); }
        }
        return w;
    };

    // пауза, чтобы страница успела перерисоваться. Не setTimeout: в свёрнутой вкладке браузер растягивает его до секунды
    const breathe = () => new Promise(r => { const ch = new MessageChannel(); ch.port1.onmessage = () => { ch.port1.close(); r(); }; ch.port2.postMessage(0); });
    let tick = performance.now();
    const takeChat = async (f, chat) => {
        const who = Array.isArray(f.members) ? groupWho(f, chat) : null;
        const one = who ? null : person(f.dir, f.avatar, f.card);
        let userYet = false; // всё, что бот написал до первой реплики игрока, это приветствие автора карточки
        let idx = 0, hotAt = -99; // сцена: откровенные сообщения подряд. Новая начинается, если восемь сообщений до этого было тихо
        for (const m of chat) {
            idx++;
            // длинный чат считаем кусками: на слабом телефоне страница иначе замирала на секунду и дольше
            if (performance.now() - tick > 40) { await breathe(); tick = performance.now(); if (isCancelled?.()) return; }
            if (typeof m?.mes !== 'string' || !m.mes.trim() || !m.send_date || m.extra?.type) continue;
            const d = parseDate(m.send_date);
            if (!d) continue;
            const s = who?.[idx - 1], c = one || (s ? person(...s) : person(f.dir, null, f.group)); // в группе никто не ответил: как раньше, под названием группы
            if (m.is_user) userYet = true;
            const greeting = !m.is_user && !userYet;
            // ветки чата повторяют сообщения: одно и то же у одного персонажа в ту же секунду считаем один раз.
            // у старых дат точность до минуты, там добавляем длину первого варианта текста
            const coarse = !d.getSeconds() && !d.getMilliseconds();
            d.key = `${f.dir}|${d.getTime()}${coarse ? '|' + (m.swipes?.[0] ?? m.mes).length : ''}`;
            const key = d.key + (m.is_user ? 'u' : 'b');
            if (seen.has(key)) {
                if (!m.is_user && !greeting && swipes.has(d.key)) swipes.set(d.key, Math.max(swipes.get(d.key), m.swipes?.length || 1));
                if (hotKeys.has(d.key)) hotAt = idx; // то же сообщение из другой ветки: сцена уже посчитана
                continue;
            }
            seen.add(key);
            c.all++;
            if (!c.firstEver || d < c.firstEver) c.firstEver = d;
            if (!c.lastEver || d > c.lastEver) c.lastEver = d;
            if (m.is_user) {
                c.allUser++;
                if (!IMAGE.test(m.mes)) c.onlyImages = false;
                if (!c.last || d > c.last.d) { const said = split(norm(m.mes)).rp.trim(); if (said) c.last = { d, text: snip(said, 90) }; }
            } else if (m.name) inc(c.names, m.name);
            if (d.getFullYear() !== year) continue;
            // картинки из ответов (SillyTavern /user/images/ и Lumiverse /api/v1/images/): по каждому персонажу держим случайную горсть
            if (!m.is_user && m.mes.includes('<img')) for (const x of m.mes.matchAll(/<img[^>]+src=(["'])((?:\/user\/images\/|\/api\/v1\/images\/).*?)\1/gi)) { // адрес до своей же кавычки: в имени папки бывает апостроф
                picTotal++; c.picN = (c.picN || 0) + 1; c.pics ??= [];
                if (c.pics.length < 24) c.pics.push(x[2]); else if (Math.random() < 24 / c.picN) c.pics[Math.floor(Math.random() * 24)] = x[2];
            }

            sum.total++;
            lastHot = false;
            const w = m.is_user ? takeUser(m, c, d) : greeting ? 0 : takeBot(m, c, d);
            if (lastHot) {
                hotKeys.add(d.key); smut.msgs++;
                if (idx - hotAt > 8) { smut.scenes++; c.smut = (c.smut || 0) + 1; }
                hotAt = idx;
            }
            c.y++; if (m.is_user) c.yUser++;
            if (!greeting) c.yReal++; // приветствие карточки перепиской не считается
            c.words += w; c.days.add(dayKey(d)); c.months[d.getMonth()]++;
            months[d.getMonth()].n++; inc(months[d.getMonth()].chars, c.dir);
            inc(byDay, dayKey(d)); hours[d.getHours()]++; stamps.push([d.getTime(), c.dir]);
            if (d.getHours() < 6) sum.night++;
            if (!lastAt || d > lastAt) lastAt = d;
            if (m.is_user && !hideDirs.has(c.dir) && typeof m.name === 'string' && m.name.trim()) {
                const nm = m.name.replace(/\s+/g, ' ').trim(), pe = personas[nm.toLowerCase()] ??= { n: 0, names: bag(), av: bag() };
                pe.n++; inc(pe.names, nm);
                const av = personaFile(m.force_avatar);
                if (av) inc(pe.av, av);
            }
            if (m.is_user && !hideDirs.has(c.dir) && (!firstOfYear || d < firstOfYear.d)) { const said = norm(m.mes); firstOfYear = { d, dir: c.dir, text: snip(split(said).rp.trim() || said, 170) }; }
        }
    };
    for (const f of listed) if (f.old) {
        const c = person(f.dir, f.avatar, f.card);
        c.all += f.old.items; c.allUser += f.old.items >> 1; c.onlyImages = false;
        if (!c.firstEver || f.old.last < c.firstEver) c.firstEver = f.old.last;
        if (!c.lastEver || f.old.last > c.lastEver) c.lastEver = f.old.last;
    }
    // Скачиваем по несколько чатов сразу, а считаем строго по порядку списка. Ветки чата повторяют сообщения,
    // иногда с правками: если считать в порядке «кто первым скачался», цифры от запуска к запуску немного гуляли
    files.sort((a, b) => a.dir < b.dir ? -1 : a.dir > b.dir ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const ready = new Map();
    let done = 0, turn = 0, line = Promise.resolve(), waiting = [];
    const drain = async () => {
        while (ready.has(turn)) {
            const chat = ready.get(turn); ready.delete(turn);
            if (Array.isArray(chat) && !isCancelled?.()) await takeChat(files[turn], chat);
            turn++; onProgress?.(++done, files.length);
            waiting.splice(0).forEach(r => r());
        }
    };
    let failed = 0;
    await pool(files, light ? 2 : 5, async (f, i) => {
        if (isCancelled?.()) return;
        // если один большой чат качается долго, остальные не копим в памяти без счёта: ждём очереди
        while (i - turn > (light ? 2 : 5) && !isCancelled?.()) await new Promise(r => waiting.push(r));
        let chat = null;
        try { chat = await (await f.get()).json(); } catch (e) { failed++; console.warn('[SLAYwrapped] чат не прочитан', f.dir, e); } // битый файл пропускаем, но говорим, сколько таких
        ready.set(i, chat);
        await (line = line.then(drain));
    });
    await line;
    if (isCancelled?.()) return null;
    if (!sum.total) return { empty: true, files: files.length };

    // версии одной карточки считаем одним человеком
    // у группы своё название, а не имя самого разговорчивого участника. Если в сообщениях имени нет, берём имя карточки, а не файла («Mira1.png»)
    const nameOf = c => c.dir.startsWith('group:') ? c.dir.slice(6) : top1(c.names)?.[0] || c.card || c.dir;
    // версии одной карточки: «Mira», «Mira ALT», «Mira Kovacs 2», «Mira2», «mira_kovacs» один человек, «Mira Lund» другой.
    // хвосты версий (слова капсом, числа, скобки, всё после |) отбрасываются, короткое имя должно быть началом длинного
    const tokens = c => nameOf(c).replace(/[(\[].*?[)\]]/g, ' ').split(/[|￤]/)[0].trim().split(/[\s_]+/)
        .filter((w, i) => i === 0 || !/^[^\p{Ll}]+$/u.test(w))
        .map(w => sameLetters(w.toLowerCase().replace(/[^\p{L}\p{N}'-]/gu, '').replace(/(?<=\p{L})\d+$/u, ''))).filter(Boolean);
    const groups = [], isPrefix = (a, b) => a.every((w, i) => w === b[i]);
    // длинные имена первыми: «Mira» потом пристанет к самой активной из подходящих Мир
    for (const x of Object.values(C).map(c => ({ c, t: tokens(c) })).sort((a, b) => b.t.length - a.t.length)) {
        // карточка на нескольких персонажей («Mira и Kai», «A & B», «A x B», «A/B», «A, B, C») ни с кем не склеивается,
        // иначе просто «Mira» могла уйти к ней. Смотрим имя без скобок и хвоста после |
        const base = nameOf(x.c).replace(/[(\[].*?[)\]]/g, ' ').split(/[|￤]/)[0];
        const multi = /,|\/|(?:^|\s)(?:и|&|and|x|х|×|\+)(?=\s|$)/iu.test(base);
        const solo = x.c.dir.startsWith('group:') || multi || !x.t.length;
        const g = solo ? null : groups.filter(g => g.t && isPrefix(x.t, g.t)).sort((a, b) => b.y - a.y)[0];
        if (g) { g.list.push(x.c); g.y += x.c.y; } else groups.push({ t: solo ? null : x.t, list: [x.c], y: x.c.y });
    }
    const P = bag(), dirPerson = bag();
    groups.forEach((g, gi) => g.list.forEach(c => {
        const p = P[gi] ??= { name: nameOf(c), dir: c.dir, avatar: c.avatar, versions: 0, y: 0, yReal: 0, yUser: 0, all: 0, allUser: 0, words: 0, days: new Set(), firstEver: c.firstEver, lastEver: c.lastEver, onlyImages: true, maxY: -1, last: null };
        dirPerson[c.dir] = p;
        p.versions++; p.y += c.y; p.yReal += c.yReal; p.yUser += c.yUser; p.all += c.all; p.allUser += c.allUser; p.words += c.words;
        c.days.forEach(x => p.days.add(x));
        if (nameOf(c).length < p.name.length) p.name = nameOf(c);
        if (c.y > p.maxY) { p.maxY = c.y; p.dir = c.dir; p.avatar = c.avatar; }
        // у карточки с пустым чатом дат нет: не даём ей затереть даты остальных версий
        if (c.firstEver && (!p.firstEver || c.firstEver < p.firstEver)) p.firstEver = c.firstEver;
        if (c.lastEver && (!p.lastEver || c.lastEver > p.lastEver)) p.lastEver = c.lastEver;
        if (!c.onlyImages) p.onlyImages = false;
        if (c.last && (!p.last || c.last.d > p.last.d)) p.last = c.last;
        if (c.pics) (p.pics ??= []).push(...c.pics);
        if (c.smut) p.smut = (p.smut || 0) + c.smut;
        if (c.uN) { p.uChars = (p.uChars || 0) + c.uChars; p.uN = (p.uN || 0) + c.uN; }
    }));
    const people = Object.values(P), active = people.filter(p => p.yReal > 0).sort((a, b) => b.y - a.y); // карточка, где открыли чат и ушли, персонажем года не считается
    const pname = dir => dirPerson[dir]?.name || dir;
    const hidden = p => Object.keys(dirPerson).some(d => dirPerson[d] === p && hideDirs.has(d));
    const lean = p => ({ name: p.name, avatar: p.avatar, y: p.y, words: p.words, versions: p.versions });

    const now = lastAt;
    const grave = active.filter(p => !hidden(p) && p.firstEver.getFullYear() === year && p.allUser >= 1 && p.allUser <= 5 && !p.onlyImages && now - p.lastEver > 14 * 864e5);

    // самый долгий перерыв с персонажем внутри года
    const gaps = [];
    for (const p of active) {
        if (p.y <= 30 || hidden(p)) continue;
        const ds = [...p.days].sort();
        for (let i = 1; i < ds.length; i++) {
            const g = Math.round((new Date(ds[i]) - new Date(ds[i - 1])) / 864e5);
            if (!gaps[0] || g > gaps[0].gap) gaps[0] = { ...lean(p), gap: g, to: ds[i] };
        }
    }

    const days = Object.entries(byDay).sort();
    const peak = days.reduce((a, d) => d[1] > a[1] ? d : a, days[0]);
    stamps.sort((a, b) => a[0] - b[0]);
    // кто занимал день и сессию: самый частый персонаж и его доля. Помощник сюда не попадает
    const lead = list => { const n = bag(); for (const [, dir] of list) if (!hideDirs.has(dir)) n[dir] = (n[dir] || 0) + 1; const [dir, k] = top1(n) || []; return dir ? { name: pname(dir), avatar: dirPerson[dir]?.avatar || null, n: k, share: k / list.length } : null; };
    const peakDay = { date: peak[0], n: peak[1], avg: Math.round(sum.total / days.length), who: lead(stamps.filter(([t]) => dayKey(new Date(t)) === peak[0])) };
    const weekday = Array(7).fill(0);
    for (const [t] of stamps) weekday[(new Date(t).getDay() + 6) % 7]++; // с понедельника
    // сессия: сообщения с перерывами не больше получаса. Сове ищем самую долгую ночную, жаворонку дневную
    const owl = sum.night / sum.total > .3, runs = [];
    let from = 0;
    for (let i = 1; i <= stamps.length; i++) if (i === stamps.length || stamps[i][0] - stamps[i - 1][0] > 30 * 6e4) { runs.push(stamps.slice(from, i)); from = i; }
    const nightRun = r => r.some(([t]) => new Date(t).getHours() < 6);
    const sessPool = runs.filter(r => nightRun(r) === owl), longRun = (sessPool.length ? sessPool : runs).reduce((a, r) => r.at(-1)[0] - r[0][0] > a.at(-1)[0] - a[0][0] ? r : a);
    const session = { from: longRun[0][0], to: longRun.at(-1)[0], n: longRun.length, night: nightRun(longRun), owl, who: lead(longRun) };
    let run = 1, best = { n: 1, end: days[0][0] };
    for (let i = 1; i < days.length; i++) {
        run = Math.round((new Date(days[i][0]) - new Date(days[i - 1][0])) / 864e5) === 1 ? run + 1 : 1;
        if (run > best.n) best = { n: run, end: days[i][0] };
    }

    // поиск странностей
    const form = o => top1(o.forms)[0];
    const cyr = Object.keys(W).filter(k => /[а-яё]/.test(k)).length > Object.keys(W).length / 2;
    // в русских чатах латиница это обычно промпты картинок и обрывки разметки
    const isThing = w => (lower[w] || 0) >= 5 && (lower[w] || 0) > (cap[w] || 0) && (!cyr || /[а-яё]/.test(w));
    const allWords = Object.values(W).sort((a, b) => b.n - a.n);
    // глагол узнаём по набору форм: «передал, передала, передали». У существительного на -л («журнал») таких нет
    const isVerb = o => { const fs = Object.keys(o.forms); return fs.some(f => /[аеиоуыяё]л$/.test(f) && (fs.includes(f + 'а') || fs.includes(f + 'и') || fs.includes(f + 'о'))) || fs.some(f => /(?:ть|ться|тся|ешь|ишь|ете|ите|ает|яет|ует|еет|ёс|ёк)$/.test(f)); };
    const isName = w => (cap[w] || 0) > (lower[w] || 0);
    const yearWords = allWords.filter(o => isThing(form(o)) && !isVerb(o) && !bland(form(o))).slice(0, 2).map(o => [form(o), o.n]);
    const perChar = active.filter(p => !hidden(p)).slice(0, 16).map(p => {
        const dirs = Object.keys(dirPerson).filter(d => dirPerson[d] === p);
        const mine = o => dirs.reduce((s, d) => s + (o.by[d] || 0), 0);
        const ws = allWords.filter(o => o.n >= 12 && mine(o) >= 12 && mine(o) / o.n > .6 && isThing(form(o)) && !isVerb(o)).map(o => [form(o), mine(o)]).sort((a, b) => b[1] - a[1]).slice(0, 6);
        return { name: p.name, ws };
    }).filter(x => x.ws.length);
    // «руки в карманах» и «руки в карманы» одна фраза; фразы с именами («посмотрел на лизу») штампами не считаются
    const PG = bag();
    for (const [k, o] of G) {
        if (o.n < 4) continue;
        const ws = k.split(' ');
        if (ws.some(isName)) continue;
        const g = PG[ws.map(stem).join(' ')] ??= { n: 0, top: k, topN: 0, by: new Set() };
        g.n += o.n; o.by.forEach(d => g.by.add(d));
        if (o.n > g.topN) { g.top = k; g.topN = o.n; }
    }
    const phrases = Object.values(PG).filter(g => g.n >= 12 && g.by.size >= 4).sort((a, b) => b.n - a.n)
        .filter((g, i, all) => { const pairs = k => { const w = k.split(' ').map(stem); return [w[0] + ' ' + w[1], w[1] + ' ' + w[2]]; }; const mine = pairs(g.top); return !all.slice(0, i).some(h => h.keep && pairs(h.top).some(x => mine.includes(x))) && (g.keep = true); })
        .slice(0, 15).map(g => [g.top, g.n]);
    // русские окончания глаголов и наречий отсекаются только у русских слов: иначе пропадают английские «babe», «love», «kiddo»
    const BAD = /(ть|ся|л|ла|ло|ли|ого|ено|ано|о|е|ь)$|^(блят|бляд|сука|пизд|значит|почему|зачем|тише|тишина|правда|короче|понял)/;
    const address = Object.entries(V).filter(([w]) => (!/[а-яё]/.test(w) || (!BAD.test(w) && !/ю$/.test(w))) && !NOT_NAME.has(w) && (Vs[w] || 0) >= 2 && V[w].n >= 5).sort((a, b) => b[1].n - a[1].n).slice(0, 12).map(([w, o]) => [w, o.n, pname(top1(o.by)[0])]);

    // «продолжи ролевую», «продолжи ролевую pov kai», «продолжи ролевую от лица kai» это одна просьба:
    // склеиваем по первому слову, а если оно короткое («не», «ты»), по двум. Подпись целиком, если один вариант даёт хотя бы половину, иначе начало с многоточием
    const said = bag();
    // просьбы про картинки, разметку и напоминания модели это не словечки, а настройка: в папочку не идут
    const TECH_OOC = /сгенерир|сгненерир|картин|(?<![а-яё])арт(?![а-яё])|image|picture|html|блок|block|промпт|prompt|напоминани|reminder|токен|token/i;
    for (const [k, n] of Object.entries(shortMsgs)) {
        if (TECH_OOC.test(k)) continue;
        const ws = k.split(' '), head = ws.slice(0, ws[0].replace(/[^а-яёa-z]/g, '').length >= 5 ? 1 : 2).join(' ').replace(/[.,!?…:]+$/, ''), g = said[head] ??= { n: 0, top: k, topN: 0, kinds: 0 };
        g.n += n; g.kinds++;
        if (n > g.topN) { g.top = k; g.topN = n; }
    }
    const repeats = Object.entries(said).filter(([, g]) => g.n >= 5).sort((a, b) => b[1].n - a[1].n).slice(0, 5)
        .map(([head, g]) => [(g.kinds === 1 || g.topN >= g.n / 2 ? g.top : head + '…').replace(/[.,]+$/, ''), g.n]);

    // альбом: у каждого из топа до шести адресов на выбор, плюс горсть случайных персонажей не из топа
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const picUrl = u => { try { u = decodeURI(u); } catch { /* адрес уже как есть */ } return encodeURI(u).replace(/'/g, '%27'); };
    const album = (list, n) => list.filter(p => p.pics?.length).map(p => ({ name: p.name, urls: shuffle([...new Set(p.pics)]).slice(0, n).map(picUrl) }));
    const topPeople = active.filter(p => !hidden(p)).slice(0, 5);
    const pics = { total: picTotal, top: album(topPeople, 20), rnd: shuffle(album(active.filter(p => !hidden(p) && !topPeople.includes(p)), 6)).slice(0, 12) };

    // персона года: версии склеены по имени без учёта регистра. Образы это файлы аватарок, одинаковые картинки потом склеит экран «Готово»
    const pTop = Object.values(personas).sort((a, b) => b.n - a.n)[0];
    const persona = pTop && pTop.n >= 30 ? { name: top1(pTop.names)[0], n: pTop.n, looks: Object.entries(pTop.av).sort((a, b) => b[1] - a[1]).slice(0, 24), used: Object.keys(personas).length } : null;

    // токенов на знак у каждой стороны свой: у русского текста и у английского он разный. Если токенайзер не ответил, берём оценку таверны (3,35 знака на токен)
    // Через Chat Completion таверна считает токены у себя. Через Text Completion она может отдать текст на подсчёт самому бэкенду
    // (KoboldCpp, ooba, Tabby), а он бывает на чужом сервере. Тогда считаем встроенным токенайзером Llama 3: он работает только внутри таверны
    const viaBackend = !countTokens && ctx && ctx.mainApi !== 'openai';
    const localCount = async text => {
        const r = await fetch('/api/tokenizers/llama3/encode', { method: 'POST', headers: ctx.getRequestHeaders(), body: JSON.stringify({ text }) });
        if (!r.ok) throw new Error(r.status);
        return (await r.json()).count;
    };
    const tokRate = async list => {
        const text = list.sort((a, b) => a[0] - b[0]).map(x => x[1]).join('\n\n').slice(0, 60000);
        try { const n = await (countTokens ? countTokens(text) : viaBackend ? localCount(text) : ctx.getTokenCountAsync(text)); if (n > 0 && text.length) return n / text.length; } catch { /* без токенайзера */ }
        return 1 / 3.35;
    };
    let tokAvg = null;
    if (tok.uN >= 20 && tok.bN >= 20) {
        const ku = await tokRate(tok.uS), kb = await tokRate(tok.bS);
        const avg = p => ({ name: p.name, avatar: p.avatar, avg: Math.round(p.uChars / p.uN * ku) });
        const by = active.filter(p => !hidden(p) && p.uN >= 40).map(avg).sort((a, b) => b.avg - a.avg);
        tokAvg = { me: Math.round(tok.u / tok.uN * ku), bot: Math.round(tok.b / tok.bN * kb), n: tok.uN, hi: by.length >= 2 ? by[0] : null, lo: by.length >= 2 ? by.at(-1) : null };
    }

    const rerolls = [...swipes.values()].reduce((s, n) => s + n - 1, 0);
    const slopRows = Object.entries(slop).sort((a, b) => b[1] - a[1]);
    const slopTotal = slopRows.reduce((s, r) => s + r[1], 0);
    const slopModels = Object.entries(modelSlop).filter(([, m]) => m.replies >= 60).map(([k, m]) => [k, +(m.hits / m.words * 1000).toFixed(1)]).sort((a, b) => b[1] - a[1]);
    const playerSlopTotal = Object.values(playerSlop).reduce((s, n) => s + n, 0);

    return {
        year, cyr, files: files.length, skipped: listed.length - files.length, failed, sec: Math.round((performance.now() - t0) / 1000), ...sum,
        people: active.filter(p => !hidden(p)).slice(0, 5).map(lean), helpers: active.filter(hidden).map(lean), peopleAll: active.map(p => ({ name: p.name, avatar: p.avatar })), charsActive: active.length, newChars: active.filter(p => p.firstEver.getFullYear() === year).length,
        months: months.map(m => ({ n: m.n, char: top1(Object.fromEntries(Object.entries(m.chars).filter(([d]) => !hideDirs.has(d))))?.[0] && pname(top1(Object.fromEntries(Object.entries(m.chars).filter(([d]) => !hideDirs.has(d))))[0]), model: top1(m.models)?.[0] || null })),
        lastMonth: lastAt.getMonth(), peak, peakDay, weekday, session, streak: best, activeDays: days.length, hours, rerolls,
        models: Object.entries(models).sort((a, b) => b[1] - a[1]), tics, yearWords,
        slop: Object.fromEntries(slopRows), slopRows, slopTotal, slopRate: sum.rpWords ? slopTotal / sum.rpWords * 1000 : 0, slopModels,
        ooc: { ...ooc, top: pname(top1(ooc.chars)?.[0]), repeats },
        rp: { ...rp, avg: rp.msgs ? Math.round(rp.words / rp.msgs) : 0, verbs, slop: playerSlop, slopRate: rp.words ? playerSlopTotal / rp.words * 1000 : 0 },
        botAvg: sum.rpReplies ? Math.round(sum.rpWords / sum.rpReplies / 10) * 10 : 0,
        grave: grave.map(p => ({ ...lean(p), last: p.last?.text || '' })), gap: gaps[0] || null, longest: longest && { ...longest, name: pname(longest.dir) },
        firstOfYear: firstOfYear && { at: firstOfYear.d.toISOString(), name: pname(firstOfYear.dir), avatar: dirPerson[firstOfYear.dir]?.avatar || null, text: firstOfYear.text },
        smut: { ...smut, top: active.filter(p => p.smut && !hidden(p)).sort((a, b) => b.smut - a.smut).slice(0, 3).map(p => [p.name, p.smut]) },
        pics, persona, perChar, phrases, tokens: tokAvg, address, cutTags: Object.entries(cut).sort((a, b) => b[1] - a[1]).slice(0, 12),
    };
}

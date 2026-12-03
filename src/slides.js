import { BINGO, EN } from './data.js';
import { tr, fmt as f, dec, p, pl, lang } from './lang.js';

// Слайды в стиле «Кинетика»: крупная типографика, смена цвета посреди слайда, буквы по одной.
// Все подписи на двух языках: tr('по-русски', 'in English').

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MIN = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const MFULL = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const WD = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'], WDEN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const WDPO = ['понедельникам', 'вторникам', 'средам', 'четвергам', 'пятницам', 'субботам', 'воскресеньям'];
const WD2 = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'], WD2EN = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'];
const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const MEN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dm = s => { const [, m, d] = s.slice(0, 10).split('-'); return tr(+d + ' ' + MON[+m - 1], MEN[+m - 1] + ' ' + +d); };
const cnt = n => `<span class="cnt" data-to="${n}">${f(n)}</span>`;
const short = n => String(n).replace(/\s+/g, ' ').trim();
// названия штампов и видов ООС хранятся по-русски, в английском показе берутся из словаря
const lab = k => lang() === 'en' ? (EN[k] || k) : k;
// адрес портрета: по умолчанию как в таверне, другое приложение подставляет свой через setFace
let face = avatar => avatar ? `/characters/${encodeURIComponent(avatar).replace(/'/g, '%27')}` : '';
export const setFace = fn => { if (fn) face = fn; };
export const faceUrl = avatar => face(avatar);
const ph = (avatar, cls = 'ph', style = '') => avatar ? `<div class="${cls}" style="background-image:url('${faceUrl(avatar)}');${style}"></div>` : `<div class="${cls} noface" style="${style}"></div>`;

// буквы по одной: каждое слово в своей обёртке, чтобы переносилось только между словами
const split = (text, cls = '', style = '') => {
    let i = 0;
    const html = String(text).split(' ').map(w => `<span class="w">${[...w].map(ch => `<b style="--i:${i++}">${esc(ch)}</b>`).join('')}</span>`).join(' ');
    return `<div class="d split ${cls}" style="${style}">${html}</div>`;
};
// слайд, который перекрашивается посреди показа: содержимое лежит в двух слоях, верхний наезжает кругом
// цвета слайда дублируются в data-атрибуты: тема SLAY выбирает по ним. По атрибуту style нельзя, браузер переписывает его при показе
const sec = (vars, inner, { flip = false, cls = '', attrs = '' } = {}) => {
    const c = vars.match(/--c:var\(--(\w+)\)/)?.[1] || '', c2 = vars.match(/--c2:var\(--(\w+)\)/)?.[1] || '';
    const data = `data-c="${c}"${c2 ? ` data-c2="${c2}"` : ''} ${attrs}`;
    return flip
        ? `<section class="s flip ${cls}" style="${vars}" ${data}><div class="layer">${inner}</div><div class="layer dup">${inner}</div></section>`
        : `<section class="s ${cls}" style="${vars}" ${data}>${inner}</section>`;
};
const tape = (w, pos) => `<div class="tape ${pos}">${Array(10).fill(esc(w)).join(' ')}</div>`;

// порог решает, какая реакция покажется
function reactions(R, v) {
    const pct = Math.round(R.night / R.total * 100), total = R.botWords + R.userWords, stampEvery = Math.max(1, Math.round(R.botCount / (R.slopRows[0]?.[1] || 1))), tolstoy = total / 460000;
    const done = R.months.slice(0, R.lastMonth).filter(m => m.n);
    const hi = done.length ? done.reduce((x, m) => m.n > x.n ? m : x) : null, lo = done.length ? done.reduce((x, m) => m.n < x.n ? m : x) : null;
    const n = Math.round(tolstoy), first = R.people[0], spiky = hi && lo && hi.n / lo.n > 5, others = R.models.length - 1, pics = R.pics?.total || 0, sw = R.rerolls / Math.max(1, R.botCount);
    const pk = R.peakDay, pkx = pk ? Math.round(pk.n / Math.max(1, pk.avg)) : 0;
    const wk = R.weekday?.some(Boolean) ? { max: Math.max(...R.weekday), min: Math.min(...R.weekday), hi: R.weekday.indexOf(Math.max(...R.weekday)), lo: R.weekday.indexOf(Math.min(...R.weekday)) } : null;
    const ss = R.session && R.session.to - R.session.from >= 60 * 6e4 ? R.session : null, ssH = ss ? Math.round((ss.to - ss.from) / 36e5) : 0;
    const tk = R.tokens, tx = tk ? tk.bot / Math.max(1, tk.me) : 0, txn = Math.round(tx);
    const L = {
        cover: R.charsActive > 40 ? tr('нам нужно поговорить', 'sit down, there are questions') : tr('скромный год', 'a modest year'),
        words: (tolstoy >= 1.5 ? tr(`Это ${n} ${pl(n, ['"Война и мир"', '"Войны и мира"', '"Войн и миров"'], ['', ''])}.`, `That's ${n} copies of War and Peace.`) : tolstoy >= 1 ? tr('Это одна "Война и мир".', "That's one War and Peace.") : tr('Пара хороших рассказов.', 'A couple of decent short stories.'))
            + tr(` Твоих тут ${f(R.userWords)}, остальное боты, пока ты ${v('жала', 'жал')} "продолжи".`, ` ${f(R.userWords)} of them are yours. The rest is the bots, while you kept hitting "continue".`),
        quizYes: tr('Ну ещё бы.', 'Obviously.'),
        quizNo: tr('Не-а.', 'Yeah, right.'),
        main: first ? `${f(first.y)} ${p(first.y, 'msg')}` + (first.versions > 1 ? tr(` и ${first.versions} ${p(first.versions, 'ver')} одной карточки. ` + (first.versions > 10 ? `Ты ${v('собирала', 'собирал')} его, как Франкенштейна.` : 'С любимыми не расставайтесь.'), ` and ${first.versions} versions of the same card. ` + (first.versions > 10 ? 'You built this one like Frankenstein.' : 'Never part with the ones you love.')) : '.') : '',
        top: R.charsActive > 30 ? tr(`Это уже гарем: ${R.charsActive} ${p(R.charsActive, 'chr')}.`, `That's a harem: ${R.charsActive} characters.`) : R.charsActive < 4 ? tr('Избирательно.', 'Few are this loyal.') : tr(`Всего ${R.charsActive} ${p(R.charsActive, 'chr')}.`, `${R.charsActive} characters in total.`),
        // имя персоны тут не склоняется: оно стоит в заголовке, а чужие имена («Robin», «Тео») в падеж не поставить
        persona: R.persona ? tr(`${f(R.persona.n)} ${p(R.persona.n, 'msg')} в этой роли. Вот этот образ ты ${v('носила', 'носил')} чаще всего.`, `${f(R.persona.n)} ${p(R.persona.n, 'msg')} in this role. This is the look you wore most.`) : '',
        night: pct > 30 ? tr('Ты сова.', 'Night owl.') : pct < 10 ? tr('Жаворонок.', 'Early bird.') : tr('Почти режим.', 'Almost a schedule.'),
        nightSub: pct > 30 ? tr('Nuff said.', 'The numbers agree.') : pct < 10 ? tr('В таверне, серьёзно?', 'In a tavern, seriously?') : tr('Подозрительно нормально.', 'Suspiciously normal.'),
        months: (spiky ? tr(`В ${MIN[R.months.indexOf(hi)]} ${f(hi.n)}, в ${MIN[R.months.indexOf(lo)]} ${lo.n}.`, `${MEN[R.months.indexOf(hi)]}: ${f(hi.n)}. ${MEN[R.months.indexOf(lo)]}: ${lo.n}.`) : tr('Ровный год.', 'A steady year.'))
            + tr(` Рекорд: ${R.streak.n} ${p(R.streak.n, 'day')} подряд.`, ` Record: ${R.streak.n} ${p(R.streak.n, 'day')} in a row.`),
        monthsB: spiky ? tr('Ты в порядке?', 'Are you okay?') : tr('Как по расписанию.', 'Like clockwork.'),
        swipes: sw > .5 ? tr(`Боты старались, ты ${v('свайпала', 'свайпал')}.`, 'The bots tried. You swiped.')
            : sw > .12 ? tr(`Свайп на каждый ${Math.round(1 / sw)}-й ответ. Придирчиво.`, `A swipe for every ${Math.round(1 / sw)} replies. Picky.`)
            : tr(`${v('Святая', 'Святой')}, всё принимаешь.`, 'A saint. You take what you get.'),
        models: R.models[0] ? tr(`${f(R.models[0][1])} ${p(R.models[0][1], 'reply')}, вы уже как родные. `, `${f(R.models[0][1])} ${p(R.models[0][1], 'reply')}, you are basically family. `)
            + (R.models.length > 5 ? tr(`Было ещё ${others}. Мы никому не скажем.`, `There were ${others} others. I won't tell.`) : R.models.length === 1 ? tr(v('Однолюбка.', 'Однолюб.'), 'One and only.') : tr(`Было ещё ${others}.`, `There ${others === 1 ? 'was' : 'were'} ${others} more.`)) : '',
        slopModel: tr('Рейтинг нечестный, но ей стыдно.', 'The ranking is unfair, but it is embarrassed anyway.'),
        ooc: (R.ooc.msgs / Math.max(1, R.ooc.msgs + R.rp.msgs) > .2 ? tr('Ты вообще играешь или ставишь пьесу?', 'Are you playing or staging a play?') : tr('Ты веришь в ботов.', 'You trust your bots.'))
            + tr(` В ООС ${f(R.ooc.words)} ${p(R.ooc.words, 'word')}.`, ` ${f(R.ooc.words)} ${p(R.ooc.words, 'word')} out of character.`),
        praise: (R.ooc.kinds['запреты'] || 0) > (R.ooc.kinds['похвала'] || 0) ? tr('Боты тебя боятся, и правильно делают.', 'The bots fear you, and they should.') : tr(v('Добрая мама.', 'Добрый папа.'), 'A kind parent.'),
        mirror: R.rp.slopRate > R.slopRate ? tr('Посмотри в зеркало.', 'Look in the mirror.') : tr('Ты пишешь чище ботов.', 'You write cleaner than the bots.'),
        stamp: (stampEvery === 1 ? tr('По одному в каждом ответе. ', 'One in every reply. ') : tr(`По одному на каждые ${stampEvery} ${p(stampEvery, 'reply')}. `, `One in every ${stampEvery} ${p(stampEvery, 'reply')}. `))
            + (R.slopRows[0]?.[0] === 'не X, а Y' ? tr('Это не стиль, а диагноз.', 'This is not a style, it is a diagnosis.') : tr('Твой слоп года.', 'Your cliché of the year.')),
        grave: R.grave.length ? tr('Пара сообщений и тишина: ', 'A couple of messages, then silence: ') + R.grave.slice(0, 6).map(g => short(g.name)).join(', ') + '.' : tr(v('Никого не бросила.', 'Никого не бросил.'), 'You dropped no one.'),
        gapKick: tr('Зато к бывшим ты возвращаешься', 'But you do go back to your exes'),
        peak: pk ? tr(`Обычно у тебя ${f(pk.avg)} ${p(pk.avg, 'msg')} в день.`, `You usually write ${f(pk.avg)} ${p(pk.avg, 'msg')} a day.`) + (pkx >= 2 ? tr(` Этот был в ${pkx} ${pl(pkx, ['раз', 'раза', 'раз'], ['', ''])} плотнее.`, ` This one was ${pkx} times busier.`) : '') : '',
        weekLine: wk ? tr(`${f(wk.max)} ${p(wk.max, 'msg')} по ${WDPO[wk.hi]}. По ${WDPO[wk.lo]} ${wk.max / Math.max(1, wk.min) >= 1.6 ? 'почти вдвое ' : ''}меньше: ${f(wk.min)}.`, `${f(wk.max)} ${p(wk.max, 'msg')} on ${WDEN[wk.hi]}s. On ${WDEN[wk.lo]}s, just ${f(wk.min)}.`) : '',
        week: wk ? (wk.hi >= 5 ? tr('Выходные для таверны.', 'Weekends are for the tavern.') : tr(`По ${WDPO[wk.hi]} ты пропадаешь в таверне.`, `On ${WDEN[wk.hi]}s you vanish into the tavern.`)) : '',
        session: ss ? (ss.night ? tr('Сон для слабаков!', 'Sleep? Never heard of it.')
            // днём по длине: от шести часов рабочий день, от двух подработка, меньше перерыв. Часы те же, что крупно на слайде
            : ssH >= 6 ? tr('Целый рабочий день, только в таверне.', 'A full working day, just in the tavern.')
            : ssH >= 2 ? tr('Подработка в таверне.', 'A side gig in the tavern.')
            : tr('Чисто перерывчик в таверне.', 'Just a quick break in the tavern.')) : '',
        first: tr(`Так начался год. Дальше было ещё ${f(R.total - 1)} ${p(R.total - 1, 'msg')}.`, `That is how the year began. ${f(R.total - 1)} more ${p(R.total - 1, 'msg')} followed.`),
        smut: tr('Не осуждаем.', 'No judgement.'),
        tok: !tk ? '' : tx >= 1.5 ? tr(`Боты отвечают ${txn > tx ? 'почти ' : ''}в ${txn} ${pl(txn, ['раз', 'раза', 'раз'], ['', ''])} длиннее тебя.`, `The bots write ${txn > tx ? 'almost ' : ''}${txn} times as much per reply as you do.`)
            : tx > .67 ? tr('С ботами вы пишете почти поровну.', 'You and the bots write about the same.') : tr('Ты пишешь длиннее ботов. Кто тут кого отыгрывает?', 'You write longer than the bots. Who is playing whom here?'),
        pics: pics ? `${f(pics)} ${p(pics, 'pic')} ` + tr('за год. ', 'this year. ') + (pics > 500 ? tr('Галерея трещит.', 'The gallery is bursting.') : tr('Скромный альбом.', 'A modest album.')) : '',
    };
    const archetype = pct > 30 && R.charsActive > 30 ? tr(v('Роковая сова', 'Роковой филин'), 'Fatal Night Owl') : pct > 30 ? tr(v('Ночная сова', 'Ночной филин'), 'Night Owl')
        : sw > .4 ? tr(v('Вечная придира', 'Вечный придира'), 'Eternal Nitpicker') : R.charsActive > 30 ? tr('Коллекционер ботов', 'Bot Collector') : tr(v('Тихий омут', 'Тихий омут'), 'Quiet Loyalist');
    return { L, pct, total, archetype };
}

// искры темы SLAY: у каждого вида слайда свои пустые места. [x%, y%, размер в cqw]
const SPARKS = {
    cover: [[68, 56, 11], [84, 65, 5], [60, 67, 3.5]],
    num: [[64, 40, 16], [84, 53, 6], [56, 55, 4]],
    opts: [[72, 62, 12], [60, 72, 5], [88, 73, 4]],
    top: [[8, 77, 10], [24, 86, 4.5], [4, 88, 3]],
    persona: [[84, 9, 7], [92, 16, 3]],
    moon: [[10, 51, 9], [28, 59, 4.5], [6, 63, 3]],
    bars: [[66, 51, 13], [85, 62, 5], [56, 64, 3.5]],
    deck: [[10, 61, 10], [27, 70, 4], [82, 64, 6]],
    models: [[68, 33, 13], [86, 45, 5], [58, 46, 3.5]],
    duel: [[76, 11, 10], [90, 21, 4.5], [8, 52, 6]],
    kinds: [[8, 59, 10], [25, 68, 4], [3, 70, 3]],
    stamp: [[66, 55, 14], [84, 67, 5.5], [56, 69, 3.5]],
    word: [[8, 15, 13], [27, 27, 5], [4, 30, 3.5]],
    grave: [[66, 50, 14], [84, 62, 5], [56, 64, 3.5]],
    first: [[76, 22, 11], [66, 30, 4.5]],
    peak: [[82, 74, 9], [72, 80, 4]],
    session: [[80, 68, 9], [68, 76, 4]],
    tok: [[12, 30, 8], [22, 36, 3.5]],
    rewind: [[78, 18, 12], [66, 27, 5], [88, 31, 3.5]],
};
// ширина пузыря: у длинной стороны 88%, у короткой по корню из соотношения, чтобы площадь шла за числом
const bw = (a, b) => a >= b ? 88 : Math.max(46, Math.round(88 * Math.sqrt(a / Math.max(1, b))));
const sp = k => (SPARKS[k] || []).map(([x, y, z], i) => `<i class="sp" style="--x:${x}%;--y:${y}%;--z:${z}cqw;--dl:${-i * .9}s"></i>`).join('');
const MARK = '<div class="slay-mark"><b>SLAY</b><i></i><span>wrapped</span></div>';

// формы шутника: модель заполняет поля, вёрстка своя
const SLOT_THEMES = [['var(--rose)', 'var(--ink)'], ['var(--lemon)', 'var(--ink)'], ['var(--ultra)', 'var(--bone)'], ['var(--mint)', 'var(--moss)'], ['var(--pepper)', 'var(--ink)'], ['var(--bone)', 'var(--ink)']];
function slotHtml(x, i, findAvatar) {
    const [c, fg] = SLOT_THEMES[i % SLOT_THEMES.length];
    const face = n => findAvatar(n), q = ['"', '"'];
    const F = {
        list: () => `<div class="kick pop">${esc(x.title)}</div><ol class="sig${x.items.length <= 3 ? ' few' : ''}">${x.items.map((it, k) => `<li class="pop" style="--i:${k + 1}">${ph(face(it.name), 'ph round')}<div><b>${esc(it.name)}</b><p>${it.words.map(([w, n]) => `<span>${esc(w)} ${n}</span>`).join('')}</p><small>${esc(it.joke)}</small></div></li>`).join('')}</ol>`,
        word: () => `<div class="kick pop">${esc(x.kicker)}</div>${split(x.word, 'fit', 'margin-top:3cqw')}<div class="d pop" style="--i:1;font-size:18cqw;margin-top:2cqw">${f(x.n)}</div>${face(x.char) ? ph(face(x.char), 'ph arch pop', '--i:2;flex:1;min-height:0;margin:4cqw 8cqw 0') : ''}<div class="say pop push" style="--i:3;margin-top:4cqw">${esc(x.joke)}</div>`,
        score: () => `<div class="kick pop">${esc(x.kicker)}</div>${face(x.char) ? ph(face(x.char), 'ph arch pop', '--i:1;flex:1;min-height:0;margin:4cqw 8cqw 0') : ''}<div class="score pop" style="--i:2;margin-top:4cqw"><div><b>${x.a[1]}</b><span>${esc(x.a[0])}</span></div><i class="ser">:</i><div><b>${x.b[1]}</b><span>${esc(x.b[0])}</span></div></div><div class="ser big2 pop push" style="--i:3">${esc(x.joke)}</div>`,
        duel: () => `${sp('duel')}<div class="kick pop">${esc(x.kicker)}</div><div class="duel pop" style="--i:1"><div class="blobA"><b>${x.a[1]}</b><span>${esc(x.a[0])}</span></div><div class="blobB"><b>${x.b[1]}</b><span>${esc(x.b[0])}</span></div></div><div class="say pop push" style="--i:2">${esc(x.joke)}</div>`,
        quote: () => `<div class="kick pop">${esc(x.kicker)}</div><div class="ser quote pop" style="--i:1">${q[0]}${esc(String(x.quote).replace(/^["«„“]+|["»“”]+$/g, ''))}${q[1]}</div><div class="kick pop" style="--i:2;margin-top:3cqw">${esc(x.who)}</div><div class="d pop push" style="--i:3;font-size:9cqw;line-height:.95">${esc(x.joke)}</div>`,
        stickers: () => `<div class="kick pop">${esc(x.kicker)}</div><div class="sticks">${x.items.map(([w, n], k) => `<span class="stick pop" style="--i:${k + 1};--r:${[-4, 3, -2, 2][k % 4]}deg;${k % 2 ? 'align-self:flex-end' : ''}">${esc(w)} <b>${n}</b></span>`).join('')}</div><div class="d pop push" style="--i:${x.items.length + 1};font-size:10cqw;line-height:.95">${esc(x.joke)}</div>`,
    };
    return sec(`--c:${c};--f:${fg}`, F[x.form](), { cls: 'slot' });
}

export function baseLines(R, gender = 'f') { return reactions(R, (a, b) => gender === 'm' ? b : a).L; }

// pics: картинки для альбома, их выбирает и проверяет index.js: [{ name, url, rnd }]
export function buildSlides(R, { gender = 'f', slots = [], archetype = '', lines: rewrite = {}, pics = [], looks = [], noSwipes = false, place = ['в таверне', 'in the tavern'] }) {
    const v = (a, b) => gender === 'm' ? b : a;
    const X0 = reactions(R, v), { pct, total } = X0, X = { ...X0.L, ...rewrite }; // lines: подписи, переписанные ведущим
    const [first, second, third] = R.people;
    const fst = R.firstOfYear, fstAt = fst ? new Date(fst.at) : null;
    const pk = R.peakDay, pkDate = pk ? new Date(pk.date + 'T12:00:00') : null;
    const wk = R.weekday?.some(Boolean) ? { max: Math.max(...R.weekday), min: Math.min(...R.weekday), hi: R.weekday.indexOf(Math.max(...R.weekday)), lo: R.weekday.indexOf(Math.min(...R.weekday)) } : null;
    const ss = R.session && R.session.to - R.session.from >= 60 * 6e4 ? R.session : null, ssM = ss ? Math.round((ss.to - ss.from) / 6e4) : 0, ssH = Math.round(ssM / 60);
    const maxM = Math.max(...R.months.map(m => m.n), 1), tk = R.tokens;
    const findAvatar = n => { const q = String(n || '').toLowerCase().trim(); if (!q) return null; return (R.peopleAll.find(p => p.name.toLowerCase() === q) || R.peopleAll.find(p => p.name.toLowerCase().includes(q) || q.includes(p.name.toLowerCase().split(/\s+/)[0])))?.avatar || null; };
    const closed = BINGO.map(k => (R.slop[k] || 0) >= 10);
    const lines = [0, 1, 2, 3, 4].flatMap(i => [[0, 1, 2, 3, 4].map(j => i * 5 + j), [0, 1, 2, 3, 4].map(j => j * 5 + i)]).concat([[0, 6, 12, 18, 24], [4, 8, 12, 16, 20]]).filter(l => l.every(i => closed[i])).length;
    const closedN = closed.filter(Boolean).length;
    const quiz = [first, second, third].filter(Boolean);
    const order = quiz.length === 3 ? [quiz[2], quiz[0], quiz[1]] : quiz;
    const cmp = [['фыркнул', tr(v('фыркнула', 'фыркнул'), 'scoffed')], ['промурлыкал', tr(v('промурлыкала', 'промурлыкал'), 'purred')]];
    const kinds = Object.entries(R.ooc.kinds).sort((a, b) => b[1] - a[1]).slice(0, 5);
    // если штампов в чатах не нашлось, на карточке вместо них свайпы
    const third3 = R.slopTotal > 0 || noSwipes ? [tr('штампов', 'clichés'), R.slopTotal] : [tr('свайпов', 'swipes'), R.rerolls];
    // слов меньше миллиона: в тысячах с k («840k», «3,4k»), меньше тысячи просто числом. «0,0 млн» выглядело как ошибка
    const mln = total >= 995e3 ? (lang() === 'en' ? (total / 1e6).toFixed(1) + 'M' : (total / 1e6).toFixed(1).replace('.', ',') + ' млн')
        : total >= 1e3 ? (total < 9950 ? dec(total / 1e3, 1) : Math.round(total / 1e3)) + 'k' : f(total);

    // итоговая карточка: тройка главных и шесть цифр. Те же данные уходят в сохраняемую картинку
    const trio = R.people.slice(0, 3).map(c => ({ name: short(c.name).split(' ')[0], avatar: c.avatar, y: f(c.y) }));
    const stats = [[tr('персонажей', 'characters'), f(R.charsActive)], [tr('слов', 'words'), mln], [tr('после полуночи', 'after midnight'), pct + '%'], [tr('дней подряд', 'days in a row'), f(R.streak.n)],
        noSwipes ? [tr('сообщений', 'messages'), f(R.total)] : [tr('свайпов', 'swipes'), f(R.rerolls)], tk ? [tr('токенов в ответе', 'tokens per reply'), f(tk.me)] : [tr('штампов', 'clichés'), f(R.slopTotal)]];
    const foot = [R.yearWords[0] ? tr('слово года: ', 'word of the year: ') + R.yearWords[0][0] : '', lines ? tr('слопобинго', 'slop bingo') + ' ×' + lines : ''];

    const S = [
        sec('--c:var(--ink);--f:var(--bone);--c2:var(--lemon);--f2:var(--ink);--fd:2.9s', `
  <i class="ring"></i>${sp('cover')}
  ${MARK}
  ${split(String(R.year), 'cover', 'margin-top:14cqw')}
  <div class="say pop" style="--i:4;margin-top:6cqw;max-width:80%">${R.charsActive} ${p(R.charsActive, 'chr')}.<br>${R.streak.n} ${p(R.streak.n, 'day')} ${tr('подряд', 'in a row')}.</div>
  <div class="push"><span class="pill slam ln" style="--d:3.4s">${esc(X.cover)}</span></div>`, { flip: true }),

        // заставка перед первым сообщением года: пауза без цифр
        fst?.text && sec('--c:var(--ink);--f:var(--bone)', `
  ${sp('rewind')}<div class="kick pop">${tr('Отмотаем назад', 'Rewind')}</div>
  ${split(tr('С чего начался год', 'How the year began'), 'rewind')}
  <div class="ser pop" style="--i:3;font-size:10cqw;line-height:1;margin-top:4cqw;color:var(--rose)">${tr('Помнишь?', 'Remember?')}</div>`),

        fst?.text && sec('--c:var(--bone);--f:var(--ink)', `
  ${sp('first')}<div class="kick pop">${tr('Первое сообщение года', 'First message of the year')}</div>
  <div class="first-date pop" style="--i:1"><div class="d">${tr(fstAt.getDate() + ' ' + MON[fstAt.getMonth()], MEN[fstAt.getMonth()] + ' ' + fstAt.getDate())}</div><div class="ser">${tr('в', 'at')} ${String(fstAt.getHours()).padStart(2, '0')}:${String(fstAt.getMinutes()).padStart(2, '0')}</div></div>
  <div class="first-who pop" style="--i:2">${ph(fst.avatar, 'ph')}<div>${esc(short(fst.name))}<small>${tr('первый чат года', 'the first chat of the year')}</small></div></div>
  <div class="ser first-q pop ln" style="--i:3">${esc(fst.text)}</div>
  <div class="say pop push ln" style="--i:4">${esc(X.first)}</div>`),

        sec('--c:var(--ultra);--f:var(--bone);--c2:var(--bone);--f2:var(--ultra);--fd:3s', `
  ${sp('num')}<div class="kick pop">${tr('За год ты и боты написали', 'This year you and the bots wrote')}</div>
  <div class="d fit" style="margin-top:4cqw">${cnt(total)}</div>
  <div class="ser pop" style="--i:2;font-size:19cqw;line-height:.9;margin-top:1cqw">${p(total, 'word')}.</div>
  <div class="say pop push ln" style="--i:3">${esc(X.words)}</div>`, { flip: true }),

        quiz.length === 3 && sec('--c:var(--ice);--f:var(--ink)', `
  ${sp('opts')}<div class="kick pop">${tr('Вопрос на засыпку', 'Pop quiz')}</div>
  ${split(tr('Кто лучший?', "Who's number one?"), '', 'font-size:17cqw;margin-top:2cqw')}
  <div class="opts">${order.map((c, k) => `<button class="pop" style="--i:${k + 2}" data-a="${c === first ? 1 : 0}">${ph(c.avatar, 'ph arch')}<span>${esc(short(c.name))}</span></button>`).join('')}</div>
  <div class="verdict ser push ln" data-yes="${esc(X.quizYes)}" data-no="${esc(X.quizNo)}"></div>`, { attrs: 'data-lock' }),

        first && sec('--c:var(--pepper);--f:var(--ink)', `
  ${tape(short(first.name).split(' ')[0].toUpperCase(), 'top')}${tape('×' + f(first.y), 'bottom r')}
  <div class="kick pop">${tr('Главный персонаж года', 'Character of the year')}</div>
  ${ph(first.avatar, 'ph arch pop', '--i:1;flex:1;min-height:0;margin:5cqw 4cqw 0')}
  ${split(short(first.name), 'fit', 'margin-top:5cqw')}
  <div class="say pop ln" style="--i:3;margin-top:2cqw">${esc(X.main)}</div>`),

        tk && sec('--c:var(--ultra);--f:var(--bone)', `
  ${sp('tok')}<div class="kick pop">${tr('Твой средний ответ', 'Your average reply')}</div>
  <div class="bub">
    <div class="me pop" style="--i:1;width:${bw(tk.me, tk.bot)}%"><b>${cnt(tk.me)}</b><span>${tr(pl(tk.me, ['токен', 'токена', 'токенов'], ['', '']) + ' у тебя', (tk.me === 1 ? 'token' : 'tokens') + ' from you')}</span></div>
    <div class="bot pop${tk.bot >= tk.me ? ' big' : ''}" style="--i:2;width:${bw(tk.bot, tk.me)}%"><i style="width:92%"></i><i style="width:80%"></i><i style="width:88%"></i><i style="width:60%"></i><b>${cnt(tk.bot)}</b><span>${tr(pl(tk.bot, ['токен', 'токена', 'токенов'], ['', '']) + ' у ботов', (tk.bot === 1 ? 'token' : 'tokens') + ' from the bots')}</span></div>
  </div>
  ${tk.hi && tk.hi.avg > tk.lo.avg ? `<div class="who2">${[[tk.hi, tr('тут ты пишешь больше всего', 'where you write the most')], [tk.lo, tr('а тут меньше всего', 'and where you write the least')]].map(([x, t], k) => `<div class="pop" style="--i:${k + 3}">${ph(x.avatar, 'ph')}<div>${esc(short(x.name))}<small>${t}: ${f(x.avg)}</small></div></div>`).join('')}</div>` : ''}
  <div class="say pop push ln" style="--i:5">${esc(X.tok)}</div>`),

        R.people.length >= 3 && sec('--c:var(--bone);--f:var(--ink)', `
  ${R.helpers?.length ? '' : sp('top')}${split(tr('Топ-', 'Top ') + R.people.length, '', 'font-size:22cqw')}
  <ol class="top">${R.people.map((c, i) => `<li class="pop" style="--i:${i + 1}"><span class="d n">${i + 1}</span><span class="nm">${esc(short(c.name))}<small>${f(c.y)} ${p(c.y, 'msg')}</small></span>${ph(c.avatar, 'ph round')}</li>`).join('')}</ol>
  ${R.helpers?.length ? `<div class="aside pop" style="--i:6">${tr('вне рейтинга, помощник', 'off the chart, helper')}: ${R.helpers.map(h => `${esc(short(h.name))} · ${f(h.y)}`).join(', ')}</div>` : ''}
  <div class="say pop push ln" style="--i:7">${esc(X.top)}</div>`),

        // персона года: самый частый образ крупно, остальные плиткой с числом сообщений, в последней клетке сколько всего образов
        R.persona && looks.length && sec('--c:var(--ink);--f:var(--bone)', `
  ${sp('persona')}<div class="kick pop">${tr('Персона года', 'Persona of the year')}</div>
  ${split(short(R.persona.name), 'fit', 'margin-top:2cqw')}
  ${looks.length > 1
        ? `<div class="wardrobe">${looks.slice(0, 8).map((x, k) => `<div class="ph pop${k ? '' : ' main'}" style="--i:${Math.min(k + 1, 6)};background-image:url('${x.url}')"><small>${f(x.n)}</small></div>`).join('')}<div class="more pop" style="--i:6"><b>${looks.length}</b><span>${pl(looks.length, ['образ', 'образа', 'образов'], ['look', 'looks'])}</span></div></div>`
        : `<div class="ph arch pop" style="--i:1;flex:1;min-height:0;margin:5cqw 4cqw 0;background-image:url('${looks[0].url}')"></div>`}
  <div class="say pop push ln" style="--i:7">${esc(X.persona)}</div>`),

        pics.length >= 2 && sec('--c:var(--ink);--f:var(--bone)', `
  <div class="kick pop">${tr('Альбом года', 'Album of the year')}</div>
  <div class="album">${pics.map((c, k) => `<figure class="pop blurred${c.rnd ? ' rnd' : ''}" style="--i:${k + 1};--r:${[-2, 1.5, -1, 2, -1.5, 1][k % 6]}deg"><div class="ph" style="background-image:url('${c.url}')"></div><button class="peek" data-act="peek">${tr('ткни', 'tap')}</button><figcaption>${c.rnd ? tr('рандом: ', 'random: ') : ''}${esc(short(c.name))}</figcaption><button data-act="pic" data-k="${k}" aria-label="${tr('Найти другую', 'Find another')}"><svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5"/></svg></button></figure>`).join('')}</div>
  <div class="say pop ln" style="--i:8;margin-top:4cqw">${esc(X.pics)}</div>
  <div class="ser pop ln" style="--i:9;font-size:5.4cqw;line-height:1.05;margin-top:1.6cqw">${tr('Понятия не имею, что там. На всякий случай всё заблюрено: ткни, если рядом никого нет.', 'No idea what is in there. Blurred just in case: tap if nobody is watching.')}</div>`, { cls: 'pics', attrs: 'data-slow' }),

        sec('--c:var(--ink);--f:var(--bone)', `
  <i class="moon"></i>${sp('moon')}
  <div class="kick pop">${tr('После полуночи', 'After midnight')}</div>
  <div class="d nowrap" style="margin-top:3cqw;font-size:36cqw">${cnt(pct)}<span class="ser" style="font-size:20cqw">%</span></div>
  <div class="say pop" style="--i:2;margin-top:3cqw;max-width:54%">${tr(`всей переписки. В 9 утра за год было ${R.hours[9]} ${p(R.hours[9], 'msg')}.`, `of all messages. At 9 a.m. the whole year saw ${R.hours[9]} ${p(R.hours[9], 'msg')}.`)}</div>
  ${split(X.night, 'push ln', 'font-size:18cqw')}
  <div class="ser pop ln" style="--i:4;font-size:9cqw;margin-top:1cqw">${esc(X.nightSub)}</div>`),

        ss && sec('--c:var(--ink);--f:var(--bone)', `
  ${sp('session')}<div class="kick pop">${ss.night ? tr('Самая долгая ночная сессия', 'Your longest night session') : tr('Самая долгая дневная сессия', 'Your longest day session')}</div>
  <div class="clock pop" style="--i:1"><div class="t">${hm(ss.from)}</div><div class="arrow"></div><div class="t">${hm(ss.to)}</div></div>
  <div class="clock-sub pop" style="--i:1"><span>${dm(new Date(ss.from - new Date(ss.from).getTimezoneOffset() * 6e4).toISOString())}</span><span>${new Date(ss.from).toDateString() === new Date(ss.to).toDateString() ? '' : dm(new Date(ss.to - new Date(ss.to).getTimezoneOffset() * 6e4).toISOString())}</span></div>
  <div class="dur pop" style="--i:2"><div class="d">${ssH >= 1 ? ssH : ssM}</div><div class="ser">${ssH >= 1 ? pl(ssH, ['час', 'часа', 'часов'], ['hour', 'hours']) : pl(ssM, ['минута', 'минуты', 'минут'], ['minute', 'minutes'])}<br>${tr('без перерыва', 'non-stop')}</div></div>
  ${ss.who ? `<div class="peak-who pop" style="--i:3">${ph(ss.who.avatar, 'ph')}${f(ss.n)} ${p(ss.n, 'msg')}, ${ss.who.share > .95 ? tr('все ', 'all with ') + esc(short(ss.who.name)) : tr('больше всего ', 'mostly ') + esc(short(ss.who.name))}</div>` : ''}
  <div class="ser pop push ln" style="--i:4;font-size:10cqw;line-height:1">${esc(X.session)}</div>`),

        sec('--c:var(--mint);--f:var(--moss);--c2:var(--moss);--f2:var(--mint);--fd:3.2s', `
  ${sp('bars')}${split(tr('Актив по месяцам', 'The year as a heartbeat'), '', 'font-size:11cqw')}
  <div class="bars" style="margin-top:6cqw">${R.months.map((m, i) => `<i class="${m.n && m.n < maxM / 8 ? 'lo' : ''}" style="--i:${i};height:${Math.max(1.5, m.n / maxM * 100)}%" data-tip="${tr(MFULL[i], MEN[i])}: ${f(m.n)}"></i>`).join('')}<b class="montip"></b></div>
  <div class="kick pop" style="--i:3;display:flex;justify-content:space-between;margin-top:1.5cqw"><span>${tr('янв', 'jan')}</span><span>${tr('июл', 'jul')}</span><span>${tr('дек', 'dec')}</span></div>
  <div class="push"><div class="say pop ln" style="--i:4">${esc(X.months)}</div><div class="ser pop ln" style="--i:5;font-size:14cqw;line-height:1">${esc(X.monthsB)}</div></div>`, { flip: true }),

        pk && pk.n > 1 && sec('--c:var(--rose);--f:var(--ink)', `
  ${sp('peak')}<div class="kick pop">${tr('Самый плотный день', 'Your busiest day')}</div>
  <div class="cal pop" style="--i:1"><div class="top">${tr(MFULL[pkDate.getMonth()].toLowerCase(), MEN[pkDate.getMonth()])} ${pkDate.getFullYear()}</div><div class="num">${pkDate.getDate()}</div><div class="wd">${tr(WD[(pkDate.getDay() + 6) % 7], WDEN[(pkDate.getDay() + 6) % 7])}</div></div>
  <div class="peak-n pop" style="--i:2"><div class="d">${cnt(pk.n)}</div><div class="ser">${p(pk.n, 'msg')}<br>${tr('за сутки', 'in one day')}</div></div>
  ${pk.who ? `<div class="peak-who pop" style="--i:3">${ph(pk.who.avatar, 'ph')}${pk.who.share > .95 ? tr('все до одного ', 'every single one: ') + esc(short(pk.who.name)) : tr('больше всего ', 'mostly ') + esc(short(pk.who.name)) + ` (${f(pk.who.n)})`}</div>` : ''}
  <div class="say pop push ln" style="--i:4">${esc(X.peak)}</div>`),

        wk && sec('--c:var(--ultra);--f:var(--bone)', `
  <div class="kick pop">${tr('Твой день недели', 'Your day of the week')}</div>
  ${split(tr(WD[wk.hi], WDEN[wk.hi]), 'fit', 'margin-top:3cqw')}
  <div class="week pop" style="--i:2">${R.weekday.map((n, i) => `<div class="${i === wk.hi ? 'hi' : i === wk.lo ? 'lo' : ''}"><i style="height:${Math.max(4, n / wk.max * 100)}%"></i><b>${tr(WD2[i], WD2EN[i])}</b></div>`).join('')}</div>
  <div class="say pop push ln" style="--i:3">${esc(X.weekLine)}</div>
  <div class="ser pop ln" style="--i:4;font-size:9cqw;line-height:1;margin-top:2cqw">${esc(X.week)}</div>`),

        R.rerolls > 0 && sec('--c:var(--ice);--f:var(--ink)', `
  ${sp('deck')}<div class="d fit">${cnt(R.rerolls)}</div>
  <div class="say pop" style="--i:1;margin-top:2cqw">${p(R.rerolls, 'swipe')} ${tr('на', 'across')} ${f(R.total)} ${p(R.total, 'msg')}</div>
  <div class="deck" style="margin-top:7cqw">${[0, 1, 2, 3].map(k => `<div class="card" style="--k:${k};--s:${k % 2 ? 1 : -1}">${tr('нет', 'nope')}</div>`).join('')}</div>
  ${split(X.swipes, 'push ln', 'font-size:12cqw')}`),

        R.smut?.scenes > 0 && sec('--c:var(--pepper);--f:var(--ink);--c2:var(--ink);--f2:var(--rose);--fd:3.1s', `
  <div class="kick pop">${tr('Всякая смута', 'Smut of the year')}</div>
  <div class="d fit" style="margin-top:2cqw">${cnt(R.smut.scenes)}</div>
  <div class="ser pop" style="--i:1;font-size:13cqw;line-height:.95">${tr(`${pl(R.smut.scenes, ['раз', 'раза', 'раз'], ['', ''])} дошло до горячего.`, `${R.smut.scenes === 1 ? 'time' : 'times'} it got steamy.`)}</div>
  <div class="say pop" style="--i:2;margin-top:4cqw">${tr(`Это ${f(R.smut.msgs)} ${p(R.smut.msgs, 'msg')} с подробностями.`, `That is ${f(R.smut.msgs)} ${p(R.smut.msgs, 'msg')} with details.`)}${R.smut.top.length ? tr(' Чаще всего: ', ' Most often: ') + R.smut.top.map(([n, k]) => `${esc(short(n))} (${k})`).join(', ') + '.' : ''}</div>
  <div class="ser pop push ln" style="--i:3;font-size:13cqw;line-height:1">${esc(X.smut)}</div>`, { flip: true }),

        R.models.length > 0 && sec('--c:var(--ultra);--f:var(--bone)', `
  ${sp('models')}<div class="kick pop">${tr('Твой тип', 'Your type')}</div>
  ${split(R.models[0][0], 'fit', 'margin-top:2cqw;color:var(--lemon)')}
  <div class="say pop ln" style="--i:2;margin-top:3cqw">${esc(X.models)}</div>
  ${R.slopTotal > 0 && R.slopModels.length > 1 ? `<div class="slopcard pop push" style="--i:3">
    <div class="kick">${R.slopModels[0][0] === R.models[0][0] ? tr('И она же самая слоповая', 'And it is the sloppiest too') : tr('А самая слопная', 'And the sloppiest one')}</div>
    <div class="d" data-fit style="font-size:13cqw;margin:2cqw 0">${esc(R.slopModels[0][0])}</div>
    <div class="say"><b>${dec(R.slopModels[0][1], 1)}</b> ${tr('штампа на 1000 слов', 'clichés per 1,000 words')}</div>
    <div class="ser ln" style="font-size:6cqw;margin-top:1cqw">${esc(X.slopModel)}</div>
  </div>` : ''}`),

        ...slots.map((x, i) => slotHtml(x, i, findAvatar)),

        R.ooc.msgs >= 10 && sec('--c:var(--rose);--f:var(--ink);--c2:var(--ink);--f2:var(--rose);--fd:3s', `
  ${sp('num')}<div class="kick pop">${tr(`Ты ${v('вышла', 'вышел')} из роли`, 'You broke character')}</div>
  <div class="d fit" style="margin-top:2cqw">${cnt(R.ooc.msgs)}</div>
  <div class="ser pop" style="--i:1;font-size:16cqw;line-height:.95">${p(R.ooc.msgs, 'time')}.</div>
  <div class="say pop push ln" style="--i:2">${esc(X.ooc)}</div>`, { flip: true }),

        R.ooc.msgs >= 10 && sec('--c:var(--bone);--f:var(--ink)', `
  ${sp('kinds')}<div class="kick pop">${tr('Твои ООС за год', 'Your OOC this year')}</div>
  <div class="score pop" style="--i:1;margin-top:5cqw"><div><b style="color:var(--pepper)">${R.ooc.kinds['запреты'] || 0}</b><span>${tr('запретов', 'bans')}</span></div><i class="ser">:</i><div><b style="color:var(--ultra)">${R.ooc.kinds['похвала'] || 0}</b><span>${tr('похвалы', 'praise')}</span></div></div>
  <div class="kinds">${kinds.map(([k, n], i) => `<div class="pop" style="--i:${i + 2}"><span>${lab(k)}</span><i style="width:${n / kinds[0][1] * 44}cqw"></i><b>${n}</b></div>`).join('')}</div>
  ${split(X.praise, 'push ln', 'font-size:10cqw')}`),

        R.slopTotal > 0 && R.rp.words > 500 && sec('--c:var(--ink);--f:var(--bone)', `
  <div class="half"><div class="kick pop">${tr('Штампов на тысячу слов у ботов', 'Bot clichés per thousand words')}</div><div class="d" style="font-size:30cqw;margin-top:2cqw">${dec(R.slopRate)}</div>
    <div class="cmp pop" style="--i:1">${cmp.map(([k, lbl]) => `<div><span>${lbl}</span><b>${R.rp.verbs[k] || 0}</b><i class="ser">:</i><b>${R.tics[k] || 0}</b></div>`).join('')}<div class="kick" style="margin-top:1.5cqw;opacity:.7">${tr('ты : боты', 'you : bots')}</div></div></div>
  <div class="half"><div class="kick pop" style="--i:3">${tr('У тебя', 'Yours')}</div><div class="d" style="font-size:30cqw;margin-top:2cqw">${dec(R.rp.slopRate)}</div><div class="ser pop ln" style="--i:4;font-size:12cqw;line-height:1;margin-top:3cqw">${esc(X.mirror)}</div></div>`, { cls: 'mirror' }),

        R.slopRows.length > 0 && sec('--c:var(--rose);--f:var(--ink);--c2:var(--ink);--f2:var(--rose);--fd:2.6s', `
  ${sp('stamp')}<div class="kick pop">${tr('Главный слоп года', 'Cliché of the year')}</div>
  <div class="ser q pop" data-fit data-max="22" style="--i:1;margin-top:4cqw">${esc(lab(R.slopRows[0][0]))}</div>
  <div class="d" style="font-size:34cqw;margin-top:3cqw">${cnt(R.slopRows[0][1])}</div>
  <div class="say pop push ln" style="--i:3">${esc(X.stamp)}</div>`, { flip: true }),

        R.slopRows.length > 0 && sec('--c:var(--ultra);--f:var(--bone)', `
  <div class="kick pop">${tr('Слоп-бинго', 'Slop bingo')}</div>
  <div class="grid" style="margin-top:4cqw">${BINGO.map((k, i) => `<div class="${closed[i] ? 'x' : ''}" style="--i:${i}"><span>${lab(k)}</span>${closed[i] ? `<b>${R.slop[k]}</b>` : ''}</div>`).join('')}</div>
  <div class="push"><div class="d slam" style="--d:1.8s;color:var(--lemon);font-size:24cqw">${lines ? `${tr('БИНГО', 'BINGO')}<br>×${lines}` : tr('Почти', 'Almost')}</div><div class="kick pop" style="--i:12;margin-top:2cqw">${tr(`Закрыто ${closedN} из 25. Клетка считается от десяти раз.`, `${closedN} of 25 closed. A square counts from ten hits.`)}</div></div>`),

        R.yearWords.length > 0 && sec('--c:var(--lemon);--f:var(--ink)', `
  ${tape(R.yearWords[0][0].toUpperCase(), 'top')}${tape(R.yearWords[0][0].toUpperCase(), 'bottom r')}
  ${sp('word')}<div style="margin-top:auto"></div>
  <div class="kick pop">${tr('Слово года', 'Word of the year')}</div>
  ${split(R.yearWords[0][0], 'fit', 'margin:2cqw 0 3cqw')}
  <div class="say pop" style="--i:2">${f(R.yearWords[0][1])} ${p(R.yearWords[0][1], 'time')}.${R.yearWords[1] ? tr(` На втором месте ${esc(R.yearWords[1][0])}, ${f(R.yearWords[1][1])}.`, ` Runner-up: ${esc(R.yearWords[1][0])}, ${f(R.yearWords[1][1])}.`) : ''}</div>
  <div style="margin-bottom:auto"></div>`),

        sec('--c:var(--bone);--f:var(--ink)', `
  ${sp('grave')}<div class="d" style="font-size:40cqw">${R.grave.length}</div>
  ${split(R.grave.length ? tr(`${pl(R.grave.length, ['бота', 'ботов', 'ботов'], ['', ''])} ты просто ${v('бросила', 'бросил')}`, `${R.grave.length === 1 ? 'bot' : 'bots'} you just dropped`) : tr('брошенных ботов', 'dropped bots'), '', 'font-size:12cqw;margin-top:2cqw')}
  <div class="say pop push ln" style="--i:3">${esc(X.grave)}</div>`),

        R.gap && R.gap.gap >= 30 && sec('--c:var(--moss);--f:var(--mint)', `
  <div class="kick pop ln">${esc(X.gapKick)}</div>
  ${ph(R.gap.avatar, 'ph arch pop', '--i:1;flex:1;min-height:0;margin:4cqw 6cqw 0')}
  <div class="d pop nowrap" data-fit style="--i:2;font-size:20cqw;margin-top:4cqw">${R.gap.gap} <span class="ser" style="font-size:.6em">${p(R.gap.gap, 'day')} ${tr('тишины', 'of silence')}</span></div>
  <div class="say pop" style="--i:3">${tr(`и ${dm(R.gap.to)} ты снова ${v('написала', 'написал')}`, `and on ${dm(R.gap.to)} you wrote again`)}: ${esc(short(R.gap.name))}.</div>`),

        sec('--c:var(--lemon);--f:var(--ink)', `
  <div class="card pop">
    <div class="card-top">${MARK}<span class="by">bingo by @wewwajai</span></div>
    <div class="kick">${tr(`Мой ${R.year} ${place[0]}`, `My ${R.year} ${place[1]}`)}</div>
    <div class="d" data-fit data-max="14" data-lines="2" style="font-size:14cqw;margin-top:2cqw">${esc(archetype || X0.archetype)}</div>
    <div class="trio">${trio.map(c => `<div>${ph(c.avatar, 'ph')}<b>${esc(c.name)}</b><small>${c.y}</small></div>`).join('')}</div>
    <dl>${stats.map(([k, n]) => `<div><dt>${k}</dt><dd>${n}</dd></div>`).join('')}</dl>
    <div class="foot ser"><span>${esc(foot[0])}</span><span>${esc(foot[1])}</span></div>
  </div>
  <div class="btns pop" style="--i:2"><button data-act="save">${tr('Сохранить', 'Save')}</button><button data-act="again">${tr('Ещё раз', 'Again')}</button></div>`, { cls: 'final', attrs: 'data-lock data-final' }),
    ].filter(Boolean);

    return { html: S.join(''), card: { title: archetype || X0.archetype, year: R.year, chars: R.charsActive, words: total, mln, third: third3, pct, lines, name: first ? short(first.name) : '', avatar: first?.avatar, trio, stats, foot } };
}

import { HOST } from './host.js';
import { runCount, HELPER_GUESS, ourChars } from './count.js';
import { buildSlides, faceUrl, setFace } from './slides.js';
import { askJoker, buildFolder, buildPrompt, PERSONAS, PRIVATE } from './joker.js';
import { baseLines } from './slides.js';
import { tr, lang, setLang, guessLang, fmt } from './lang.js';

const KEY = 'slayWrapped';
const VERSION = '0.9.2'; // видно на стартовом экране: так понятно, какая сборка стоит у человека
const s = HOST.settings(KEY);
setFace(HOST.face);
s.pos ??= null;
s.gender ??= 'f';
s.tone ??= 'joker';
s.customHost ??= ''; // описание своего ведущего, его пишет сам человек на экране шутника
if (!(s.tone in PERSONAS)) s.tone = s.tone === 'roast' ? 'gore' : 'joker';
s.skipTags ??= '';
s.keepTags ??= '';
// язык: либо его задаёт приложение, либо по умолчанию как у таверны и меняется на стартовом экране
if (HOST.lang) setLang(HOST.lang()); else { s.lang ??= guessLang(); setLang(s.lang); }

const FONT = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,800&family=Instrument+Serif:ital@0;1&display=swap';
const GIFT_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>';
const CLOSE_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" style="display:block;margin:auto"><path d="M18 6 6 18M6 6l12 12"/></svg>';

const NO_JOKER = { slots: [], archetype: '', lines: {} };
let R = null, joker = { ...NO_JOKER }, cancelled = false, card = null;

// подсчёт и ответ шутника живут в браузере: после перезагрузки не надо считать заново
const cacheKey = y => `slayWrapped:${y}`;
// CACHE_V растёт, когда меняется состав подсчёта: старый кэш тогда не подхватывается
const CACHE_V = 1;
const saveCache = async () => { try { if (R) await HOST.cache.set(cacheKey(R.year), { v: CACHE_V, ver: VERSION, R, joker, at: Date.now() }); } catch (e) { console.warn('[SLAYwrapped] кэш', e); } };
const loadCache = async y => { try { const c = await HOST.cache.get(cacheKey(y)); return c && (c.v ?? 1) === CACHE_V ? c : null; } catch { return null; } };
// ответ шутника написан на одном языке: при другом языке итогов он не показывается, но и не теряется
const jk = () => (joker.lang || 'ru') === lang() ? joker : NO_JOKER;
const ago = t => new Date(t).toLocaleDateString(tr('ru-RU', 'en-US'), { day: 'numeric', month: 'long' });

// ---------- плавающая кнопка ----------

const fab = document.createElement('button');
fab.id = 'swr_fab';
fab.type = 'button';
fab.title = tr('Итоги года', 'Year in review');
fab.innerHTML = GIFT_SVG;

const root = document.createElement('div');
root.id = 'swr';
root.className = 'slay';
root.hidden = true;
// Приложение может запустить этот код заново (Tavo делает так при каждом входе в чат): прошлый экземпляр убирает за собой окно, обработчики и подсчёт
globalThis.__swrDispose?.();
document.getElementById('swr')?.remove();
HOST.noFab ? document.body.append(root) : document.body.append(root, fab);

function placeFab() {
    const size = 46, p = s.pos ?? { x: innerWidth - size - 14, y: Math.round(innerHeight * .55) };
    fab.style.left = Math.max(4, Math.min(innerWidth - size - 4, p.x)) + 'px';
    fab.style.top = Math.max(4, Math.min(innerHeight - size - 4, p.y)) + 'px';
}
placeFab();
addEventListener('resize', placeFab);

let drag = null, moved = false;
fab.addEventListener('pointerdown', e => { drag = { dx: e.clientX - fab.offsetLeft, dy: e.clientY - fab.offsetTop, x: e.clientX, y: e.clientY }; moved = false; fab.setPointerCapture(e.pointerId); });
fab.addEventListener('pointermove', e => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) moved = true;
    if (moved) { s.pos = { x: e.clientX - drag.dx, y: e.clientY - drag.dy }; placeFab(); }
});
fab.addEventListener('pointerup', () => { if (drag && moved) HOST.save(); drag = null; });
fab.addEventListener('pointercancel', () => { drag = null; });
fab.addEventListener('click', () => { if (!moved) open(); });

// ---------- экраны ----------

function switchLang(l) {
    s.lang = l; setLang(l); HOST.save();
    fab.title = tr('Итоги года', 'Year in review');
}

function open() {
    if (!document.getElementById('swr_font')) {
        const l = document.createElement('link');
        l.id = 'swr_font'; l.rel = 'stylesheet'; l.href = FONT;
        document.head.append(l);
    }
    root.hidden = false;
    R ? screenReady() : screenStart();
}
function close() { cancelled = true; root.hidden = true; root.innerHTML = ''; root.style.background = ''; nav = null; clearTimeout(timer); }

const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const frame = html => { root.style.background = ''; nav = null; root.innerHTML = `<button class="swr-x" type="button" aria-label="${tr('Закрыть', 'Close')}">${CLOSE_SVG}</button><div class="swr-page">${html}</div>`; root.querySelector('.swr-x').onclick = close; };

function screenStart() {
    const now = new Date(), y = now.getFullYear(), jan = now.getMonth() === 0; // в январе подводят итоги прошлого года
    frame(`<h1>${tr('Итоги', 'Wrapped')} ${jan ? y - 1 : y}</h1><span class="swr-ver">SLAYwrapped ${VERSION}</span>
<p>${tr('Посчитаем все твои чаты за год. Всё считается здесь, на твоём устройстве, модель не участвует и наружу ничего не уходит.', 'We will count all your chats for the year. Everything is counted here, on your device. No model is involved and nothing leaves it.')}</p>
${HOST.lang ? '' : '<label>Язык / Language<select id="swr_l"><option value="ru">Русский</option><option value="en">English</option></select></label>'}
${lang() === 'ru' ? '<label>Как к тебе обращаться<select id="swr_g"><option value="f">Ты написала</option><option value="m">Ты написал</option></select></label>' : ''}
<label>${tr('Какой год', 'Which year')}<select id="swr_y"><option>${y}</option><option>${y - 1}</option></select></label>
<details><summary>${tr('Думалки и теги', 'Thinking blocks and tags')}</summary>
<p class="swr-fine">${tr('Блоки в нестандартных тегах (&lt;thinking&gt;, трекеры) не считаются сами. Если нужно уточнить, перечисли теги через запятую.', 'Blocks in non-standard tags (&lt;thinking&gt;, trackers) are skipped automatically. To adjust that, list tags separated by commas.')}</p>
<label>${tr('Точно думалка или трекер, вырезать', 'Definitely thinking or a tracker, cut it')}<input id="swr_skip" placeholder="thinking, analysis"></label>
<label>${tr('Здесь лежит проза, не вырезать', 'This holds prose, keep it')}<input id="swr_keep" placeholder="story"></label>
</details>
<details id="swr_hd"><summary id="swr_hs"></summary>
<p class="swr-fine">${tr('Есть карточка, с которой ты не играешь, а просишь картинки, правки и советы? Отметь её. Сообщения с ней войдут в общий счёт, но в рейтинги персонажей и в штампы она не попадёт.', 'Got a card you do not play with but ask for pictures, edits and advice? Tick it. Its messages count toward the totals, but it stays out of character rankings and clichés.')}</p>
<input id="swr_hf" placeholder="${tr('найти по имени', 'search by name')}">
<div class="swr-list" id="swr_hl"></div>
</details>
<button class="swr-go" id="swr_run">${tr('Посчитать', 'Count')}</button>
<button class="swr-alt" id="swr_old" hidden></button>
<button class="swr-link" id="swr_forget" hidden></button>`);
    const lSel = root.querySelector('#swr_l');
    if (lSel) lSel.value = lang();
    // экран рисуется заново на новом языке: то, что уже введено, сначала запоминаем
    if (lSel) lSel.onchange = () => { keep(); switchLang(lSel.value); screenStart(); };
    // помощники: список карточек с галочками. Первая догадка по имени видна и снимается одним нажатием
    const cards = (HOST.cards ? HOST.cards() : ourChars().map(c => ({ key: String(c.avatar).replace(/\.[^.]+$/, ''), name: c.name || c.avatar }))).sort((a, b) => a.name.localeCompare(b.name));
    if (!Array.isArray(s.helpers)) s.helpers = cards.filter(c => HELPER_GUESS.test(c.name)).map(c => c.key);
    const picked = new Set(s.helpers.filter(k => cards.some(c => c.key === k)));
    const hl = root.querySelector('#swr_hl'), hf = root.querySelector('#swr_hf'), hs = root.querySelector('#swr_hs');
    const drawHelpers = () => {
        const q = hf.value.trim().toLowerCase(), title = tr('Бот-помощник', 'Helper bot');
        const list = cards.filter(c => !q || c.name.toLowerCase().includes(q)).sort((a, b) => picked.has(b.key) - picked.has(a.key)).slice(0, 60);
        hl.innerHTML = list.map(c => `<label class="swr-c"><input type="checkbox" value="${esc(c.key)}"${picked.has(c.key) ? ' checked' : ''}> ${esc(c.name)}</label>`).join('') || `<p class="swr-fine">${tr('Никого не нашлось.', 'Nobody found.')}</p>`;
        hs.textContent = picked.size ? `${title}: ${[...new Set(cards.filter(c => picked.has(c.key)).map(c => c.name))].join(', ')}` : title;
    };
    hl.onchange = e => { e.target.checked ? picked.add(e.target.value) : picked.delete(e.target.value); drawHelpers(); };
    hf.oninput = drawHelpers;
    drawHelpers();
    const gSel = root.querySelector('#swr_g');
    if (gSel) gSel.value = s.gender;
    if (jan) root.querySelector('#swr_y').value = y - 1;
    root.querySelector('#swr_skip').value = s.skipTags;
    root.querySelector('#swr_keep').value = s.keepTags;
    const ySel = root.querySelector('#swr_y'), old = root.querySelector('#swr_old'), forget = root.querySelector('#swr_forget');
    const peek = async () => {
        const c = await loadCache(+ySel.value);
        old.hidden = forget.hidden = !c?.R;
        if (!c?.R) return;
        // подсчёт хранится в этом браузере. Если его делала другая версия, цифры могут отличаться от новых
        const stale = c.ver !== VERSION;
        old.textContent = tr(`Открыть подсчёт от ${ago(c.at)}`, `Open the count from ${ago(c.at)}`) + (stale ? tr(' (старая версия, лучше пересчитать)', ' (older version, better recount)') : '');
        forget.hidden = false;
        forget.textContent = tr('Удалить сохранённый подсчёт', 'Delete the saved count');
        forget.onclick = async () => { try { await HOST.cache.del(cacheKey(+ySel.value)); } catch { /* нечего удалять */ } old.hidden = forget.hidden = true; };
        // шутки написаны на одном языке: если язык сменили, старый ответ шутника не показываем
        old.onclick = () => { R = c.R; joker = { ...NO_JOKER, ...(c.joker || {}) }; screenReady(); };
    };
    peek(); ySel.onchange = peek;
    const keep = () => {
        if (gSel) s.gender = gSel.value;
        s.skipTags = root.querySelector('#swr_skip').value;
        s.keepTags = root.querySelector('#swr_keep').value;
        s.helpers = [...picked];
        HOST.save();
    };
    root.querySelector('#swr_run').onclick = () => { keep(); screenCount(+root.querySelector('#swr_y').value); };
}

// телефон или слабое устройство: меньше чатов в памяти сразу
const LIGHT = matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) <= 4;

// портреты и картинки весят мегабайты: для слайдов делаем уменьшенные копии, пока человек смотрит на экран «Готово»
// 1200px @ 0.92 WebP keeps portraits crisp on high-DPI mobile screens
const small = new Map(), dead = new Set();
const faceUrls = html => [...new Set([...html.matchAll(/url\('([^']+)'\)/g)].map(m => m[1]))];
// true, если картинка существует и открылась
async function warmOne(u) {
    if (small.has(u)) return !dead.has(u);
    small.set(u, u);
    try {
        const res = await fetch(u);
        if (!res.ok) throw new Error(res.status);
        const bmp = await createImageBitmap(await res.blob());
        const k = Math.min(1, 1200 / bmp.width);
        if (k < 1) {
            const cv = document.createElement('canvas');
            cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
            cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
            const blob = await new Promise(r => cv.toBlob(r, 'image/webp', .92));
            if (blob) small.set(u, URL.createObjectURL(blob));
        }
        bmp.close?.();
        return true;
    } catch { dead.add(u); return false; }
}
const warmFaces = async html => { for (const u of faceUrls(html)) await warmOne(u); };

// альбом: по одной случайной картинке на каждого из топа и одна от случайного персонажа не из топа.
// Файл могли удалить, поэтому берём первую из перемешанных, которая открылась. Каждый показ выбирает заново
let pics = [];
const mix = a => [...a].sort(() => Math.random() - .5);
async function pickPics() {
    const out = [], firstAlive = async urls => { for (const u of mix(urls)) if (await warmOne(u)) return u; return null; };
    for (const c of R.pics?.top || []) { const u = await firstAlive(c.urls); if (u) out.push({ name: c.name, url: u }); }
    for (const c of mix(R.pics?.rnd || [])) { const u = await firstAlive(c.urls); if (u) { out.push({ name: c.name, url: u, rnd: true }); break; } }
    pics = out;
}
// кнопка «найти другую» на картинке альбома: у персонажа из топа берём другой его кадр, у случайного меняем и персонажа
async function rerollPic(k, fig) {
    const cur = pics[k];
    if (!cur || fig.classList.contains('busy')) return;
    fig.classList.add('busy');
    const pool = cur.rnd ? (R.pics?.rnd || []).flatMap(c => c.urls.map(url => ({ name: c.name, url, rnd: true }))) : ((R.pics?.top || []).find(c => c.name === cur.name)?.urls || []).map(url => ({ name: cur.name, url }));
    for (const c of mix(pool.filter(c => c.url !== cur.url))) {
        if (!await warmOne(c.url)) continue;
        pics[k] = c;
        fig.querySelector('.ph').style.backgroundImage = `url('${small.get(c.url) || c.url}')`;
        fig.querySelector('figcaption').textContent = (c.rnd ? tr('рандом: ', 'random: ') : '') + c.name.replace(/\s+/g, ' ').trim();
        fig.classList.add('blurred'); // что на новой картинке, тоже неизвестно
        break;
    }
    fig.classList.remove('busy');
}
// образы персоны года: разные файлы аватарок бывают одной картинкой. Сравниваем уменьшенные до 9×8 копии и склеиваем похожие
let looks = [];
async function lookHash(u) {
    const res = await fetch(u);
    if (!res.ok) throw new Error(res.status);
    const bmp = await createImageBitmap(await res.blob());
    const cv = document.createElement('canvas'); cv.width = 9; cv.height = 8;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(bmp, 0, 0, 9, 8); bmp.close?.();
    const d = g.getImageData(0, 0, 9, 8).data, px = i => d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11, bits = [];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits.push(px(y * 9 + x) > px(y * 9 + x + 1));
    return bits;
}
async function pickLooks() {
    const out = [];
    if (R.persona?.looks?.length && HOST.personaFace) for (const [file, n] of R.persona.looks) {
        const url = HOST.personaFace(file);
        let h;
        try { h = await lookHash(url); } catch { continue; } // аватарку удалили
        const same = out.find(x => x.h.filter((b, i) => b !== h[i]).length <= 8);
        if (same) same.n += n; else out.push({ h, url, n });
    }
    looks = out.sort((a, b) => b.n - a.n).map(({ url, n }) => ({ url, n }));
}
const story = () => { const j = jk(); return buildSlides(R, { gender: s.gender, slots: j.slots, archetype: j.archetype, lines: j.lines, pics, looks, noSwipes: HOST.noSwipes, place: HOST.place }); };

let runId = 0;
async function screenCount(year) {
    cancelled = false;
    const my = ++runId; // закрыли и запустили заново: прошлый подсчёт должен тихо остановиться
    const WAIT = tr(['Считаем твои грехи', 'Пересчитываем тире', 'Ищем запах озона', 'Открываем форточку', 'Опрашиваем свидетелей', 'Считаем кивки',
        'Ощущаем возвращение домой', 'Белим костяшки пальцев', 'Это был не подсчёт, это было наблюдение', 'Господи, ты это читаешь?', 'Раскайфовываемся'],
        ['Counting your sins', 'Recounting the em dashes', 'Sniffing for ozone', 'Opening a window', 'Questioning witnesses', 'Counting the nods',
        'Feeling like coming home', 'Whitening our knuckles', 'It wasn\'t a count, it was an observation', 'God, are you reading this?', 'Coming down from the high']);
    frame(`<h1 id="swr_w">${WAIT[0]}</h1><div class="swr-bar"><i></i></div><p id="swr_p">${tr('Собираем список чатов…', 'Collecting the chat list…')}</p>`);
    const bar = root.querySelector('.swr-bar i'), p = root.querySelector('#swr_p'), w = root.querySelector('#swr_w');
    let n = 0;
    const t = setInterval(() => { if (w.isConnected) w.textContent = WAIT[++n % WAIT.length]; }, 2500);
    const back = `<button class="swr-go" id="swr_back">${tr('Назад', 'Back')}</button>`;
    try {
        const res = await runCount({
            year, skip: s.skipTags, keep: s.keepTags, hideTop: s.helpers || [], light: LIGHT, source: HOST.source, tokens: HOST.tokens, isCancelled: () => cancelled || my !== runId || !root.isConnected,
            onList: (i, all) => { bar.style.width = i / all * 100 + '%'; p.textContent = tr(`Ищем чаты: карточка ${i} из ${all}`, `Looking for chats: card ${i} of ${all}`); },
            onProgress: (i, all) => { bar.style.width = i / all * 100 + '%'; p.textContent = tr(`Чат ${i} из ${all}`, `Chat ${i} of ${all}`); },
        });
        if (!res || my !== runId) return;
        if (res.empty) { frame(`<h1>${tr('Пусто', 'Empty')}</h1><p>${tr(`За ${year} год сообщений не нашлось. Прочитано файлов: ${res.files}.`, `No messages found for ${year}. Files read: ${res.files}.`)}</p>${back}`); root.querySelector('#swr_back').onclick = screenStart; return; }
        R = res; joker = { ...NO_JOKER };
        saveCache();
        screenReady();
    } catch (e) {
        console.error('[SLAYwrapped]', e);
        if (my !== runId || root.hidden) return;
        frame(`<h1>${tr('Не вышло', 'That failed')}</h1><p>${esc(e.message || e)}</p>${back}`);
        root.querySelector('#swr_back').onclick = screenStart;
    } finally { clearInterval(t); }
}

function screenReady() {
    const joker = jk(), ok = !!joker.slots.length || !!Object.keys(joker.lines || {}).length, own = joker.slots.filter(x => !x.auto).length, re = Object.keys(joker.lines || {}).length;
    frame(`<h1>${tr('Готово', 'Done')}</h1>
<p>${tr(`${fmt(R.total)} сообщений, ${R.files} файлов, ${R.sec} сек.`, `${fmt(R.total)} messages, ${R.files} files, ${R.sec} sec.`)}${R.failed ? tr(` Не удалось прочитать чатов: ${R.failed}.`, ` Chats that could not be read: ${R.failed}.`) : ''}${R.skipped ? tr(` Чатов из прошлых лет не читали: ${R.skipped}.`, ` Chats from earlier years left unread: ${R.skipped}.`) : ''}${ok ? tr(` Шутник написал слайдов: ${own} из 6${joker.auto ? `, ещё ${joker.auto} собрано из цифр без шутки` : ''}, переписал подписей: ${re}.${joker.asked > 1 ? ' Понадобилось два запроса.' : ''}`, ` The host wrote ${own} of 6 slides${joker.auto ? `, ${joker.auto} more built from the numbers without a joke` : ''}, and rewrote ${re} captions.${joker.asked > 1 ? ' It took two requests.' : ''}`) : ''}</p>
${R.helpers?.length ? `<p class="swr-fine">${tr('Вне рейтингов, как помощник', 'Off the rankings, as a helper')}: ${R.helpers.map(h => `${esc(h.name)} (${fmt(h.y)})`).join(', ')}.</p>` : ''}
${R.cutTags.length ? `<p class="swr-fine">${tr('Не считались теги', 'Tags that were skipped')}: ${R.cutTags.map(([k, n]) => `${esc(k)} (${n})`).join(', ')}. ${tr('Если здесь твоя проза, укажи тег при новом подсчёте.', 'If your prose lives in one of them, name the tag on the next count.')}</p>` : ''}
${joker.why?.length ? `<details><summary>${tr('Что шутник не осилил', 'What the host could not manage')}: ${joker.why.length}</summary><p class="swr-fine">${joker.why.map(esc).join('<br>')}</p></details>` : ''}
${HOST.lang ? '' : '<label>Язык / Language<select id="swr_rl"><option value="ru">Русский</option><option value="en">English</option></select></label>'}
<button class="swr-go" id="swr_show">${tr('Смотреть', 'Watch')}</button>
<button class="swr-alt" id="swr_joke">${ok ? tr('Позвать шутника ещё раз', 'Call the host again') : tr('Позвать шутника', 'Call the host')}</button>
<button class="swr-alt" id="swr_new">${tr('Посчитать заново', 'Count again')}</button>`);
    // пока человек читает экран, выбираем картинки для альбома и ужимаем портреты
    const prep = pickPics().then(pickLooks).then(() => warmFaces(story().html)).catch(e => console.warn('[SLAYwrapped] картинки', e));
    const show = root.querySelector('#swr_show');
    show.onclick = async () => {
        show.disabled = true; show.textContent = tr('Готовим картинки…', 'Preparing pictures…');
        await Promise.race([prep, new Promise(r => setTimeout(r, 8000))]); // дольше восьми секунд не ждём: покажем с тем, что успело
        if (show.isConnected) screenStory();
    };
    // язык можно сменить и здесь: цифры те же, пересчитывать не надо
    const rl = root.querySelector('#swr_rl');
    if (rl) { rl.value = lang(); rl.onchange = () => { switchLang(rl.value); screenReady(); }; }
    root.querySelector('#swr_joke').onclick = screenJoker;
    root.querySelector('#swr_new').onclick = () => { R = null; screenStart(); };
}

function screenJoker() {
    frame(`<h1>${tr('Шутник', 'The host')}</h1>
<p>${tr('Запрос к модели, которая сейчас подключена ' + HOST.place[0] + '. Чаты она не читает, только эту выжимку. Если каких-то слайдов не хватит, шутник спросит второй раз, уже только про них.', 'A request to the model currently connected ' + HOST.place[1] + '. It does not read your chats, only this digest. If some slides are missing, the host asks a second time, just for those.')}</p>
<pre id="swr_folder"></pre>
<details><summary>${tr('Показать запрос целиком', 'Show the full request')}</summary><pre id="swr_full"></pre></details>
<label class="swr-c"><input type="checkbox" id="swr_pieces"> ${tr('Добавить кусочки моего текста', 'Add snippets of my own text')}</label>
<label>${tr('Кто ведёт итоги', 'Who hosts the review')}<select id="swr_t">${Object.entries(PERSONAS).map(([k, c]) => `<option value="${k}">${tr(c.label, c.labelEn)}</option>`).join('')}</select></label>
<p class="swr-fine" id="swr_voice"></p>
<label id="swr_cw" hidden>${tr('Опиши ведущего: кто он и как пишет', 'Describe your host: who they are and how they write')}<textarea id="swr_cv" maxlength="3000" placeholder="${tr('Например: строгая учительница литературы. Ставит оценку каждому слайду, вздыхает над штампами и хвалит редкие удачные слова', 'For example: a strict literature teacher. Grades every slide, sighs at clichés and praises the rare good word')}"></textarea></label>
<p class="swr-err" id="swr_e"></p>
<button class="swr-go" id="swr_send">${tr('Отправить', 'Send')}</button>
<button class="swr-alt" id="swr_back">${tr('Назад', 'Back')}</button>`);
    const pre = root.querySelector('#swr_folder'), box = root.querySelector('#swr_pieces'), t = root.querySelector('#swr_t'), send = root.querySelector('#swr_send');
    const full = root.querySelector('#swr_full'), lines = Object.fromEntries(Object.entries(baseLines(R, s.gender)).filter(([k, v]) => v && !PRIVATE.has(k)));
    const show = () => { const folder = buildFolder(R, { pieces: box.checked, noSwipes: HOST.noSwipes }); pre.textContent = folder; full.textContent = buildPrompt(folder, { gender: s.gender, tone: t.value, custom: s.customHost, lines, app: HOST.name }); };
    t.value = s.tone; show(); box.onchange = show;
    // свой ведущий: поле для описания видно, только когда он выбран. Текст запоминается
    const cw = root.querySelector('#swr_cw'), cv = root.querySelector('#swr_cv');
    cv.value = s.customHost;
    cv.oninput = () => { s.customHost = cv.value; HOST.save(); show(); };
    const voice = () => {
        cw.hidden = t.value !== 'custom';
        root.querySelector('#swr_voice').textContent = t.value === 'custom'
            ? tr('Модель возьмёт из описания голос и манеру. Формат слайдов и проверки останутся как у всех ведущих.', 'The model takes the voice and manner from your description. The slide format and the checks stay the same as for every host.')
            : tr(PERSONAS[t.value].voice, PERSONAS[t.value].voiceEn);
    };
    voice(); t.onchange = () => { voice(); show(); };
    const back = root.querySelector('#swr_back');
    back.onclick = screenReady;
    send.onclick = async () => {
        if (t.value === 'custom' && !s.customHost.trim()) { root.querySelector('#swr_e').textContent = tr('Сначала опиши своего ведущего.', 'Describe your host first.'); cv.focus(); return; }
        s.tone = t.value; HOST.save();
        // модель с размышлениями может думать пару минут: показываем, сколько прошло, и даём отменить
        let stopped = false;
        const t0 = Date.now(), think = tr('Шутник думает…', 'The host is thinking…');
        const clock = setInterval(() => { const sec = Math.round((Date.now() - t0) / 1000); if (send.isConnected) send.textContent = `${think} ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }, 1000);
        send.disabled = true; send.textContent = think;
        root.querySelector('#swr_e').textContent = '';
        back.textContent = tr('Отменить', 'Cancel');
        back.onclick = () => { stopped = true; try { HOST.stop(); } catch { /* запрос уже закончился */ } };
        const idle = label => { send.disabled = false; send.textContent = label; back.textContent = tr('Назад', 'Back'); back.onclick = screenReady; };
        try {
            const r = await askJoker(R, { pieces: box.checked, gender: s.gender, tone: s.tone, custom: s.customHost, isCancelled: () => stopped, app: HOST.name, noSwipes: HOST.noSwipes, generate: HOST.generate, amountGen: HOST.amountGen?.() });
            joker = { ...r, lang: lang() };
            saveCache();
            // пока модель думала, окно могли закрыть или уйти в сторис: ответ сохранён, экран не трогаем
            if (send.isConnected) screenReady();
        } catch (e) {
            if (!stopped) console.error('[SLAYwrapped]', e);
            if (!send.isConnected) return;
            if (stopped) { idle(tr('Отправить', 'Send')); return; }
            root.querySelector('#swr_e').textContent = tr(`Шутник не справился: ${e.message || e}. Итоги работают и без него.`, `The host failed: ${e.message || e}. The review works without it.`) + (e.raw ? tr(` Модель прислала: ${e.raw}`, ` The model sent: ${e.raw}`) : '');
            idle(tr('Попробовать ещё раз', 'Try again'));
        } finally { clearInterval(clock); }
    };
}

// ---------- сторис ----------

let timer = null, nav = null; // nav: листание с клавиатуры, живёт, пока открыты слайды
const DEBUG = { on: location.search.includes('swrdebug'), still: location.search.includes('swrstill') };

function screenStory() {
    const built = story();
    built.html = built.html.replace(/url\('([^']+)'\)/g, (m, u) => `url('${small.get(u) || u}')`);
    card = built.card;
    root.innerHTML = `<button class="swr-x" type="button" aria-label="${tr('Закрыть', 'Close')}">${CLOSE_SVG}</button><div class="story" id="swr_st"><div class="prog"></div><div class="ss">${built.html}</div><div class="tap"><div></div><div></div></div></div>`;
    root.querySelector('.swr-x').onclick = close;
    const st = root.querySelector('#swr_st'), prog = st.querySelector('.prog'), ss = [...st.querySelectorAll('.s')];
    prog.innerHTML = ss.map(() => '<i><b></b></i>').join('');
    let cur = -1, outT, progT;
    // подгонка меряет вёрстку, это дорого: при смене слайда трогаем только его, а все сразу один раз, когда догрузились шрифты
    const within = (sel, scope) => { const all = [...st.querySelectorAll(sel)]; return scope ? all.filter(e => scope.contains(e)) : all; };
    // data-lines: больше строк нельзя. Длинный архетип на итоговой карточке иначе выталкивал низ карточки за край
    const fitAll = scope => within('[data-fit], .fit', scope).forEach(e => {
        let z = e.classList.contains('fit') ? 22 : (parseFloat(e.dataset.max) || parseFloat(e.style.fontSize) || 14); e.style.fontSize = z + 'cqw';
        while (e.scrollWidth > e.clientWidth && z > 6) e.style.fontSize = (z -= .5) + 'cqw';
        const lines = +e.dataset.lines, tall = () => e.offsetHeight > lines * parseFloat(getComputedStyle(e).lineHeight) + 2;
        if (lines) while (tall() && z > 6) e.style.fontSize = (z -= .5) + 'cqw';
    });
    // шутка модели может оказаться с длинным словом: уменьшаем, пока не влезет
    const fitWrap = scope => within('.slot .say, .slot .quote, .slot .d:not(.split), .slot .big2', scope).forEach(e => { let z = parseFloat(getComputedStyle(e).fontSize) / st.clientWidth * 100; while (e.scrollWidth > e.clientWidth && z > 3.5) e.style.fontSize = (z -= .3) + 'cqw'; });
    const shrink = e => { const z = parseFloat(getComputedStyle(e).fontSize) / st.clientWidth * 100; if (z > 2.6) e.style.fontSize = z * .93 + 'cqw'; };
    // подписи ведущего бывают длиннее заготовок: ужимаем текст, пока слайд не влезет по высоте
    // считаем только то, что стоит в потоке: кольца, луна и ленты нарочно вылезают за край
    const tall = box => { const pb = parseFloat(getComputedStyle(box).paddingBottom); return [...box.children].some(e => getComputedStyle(e).position !== 'absolute' && e.offsetTop + e.offsetHeight > box.clientHeight - pb + 2); };
    // у слайдов шутника ужимаем его текст: шутки и список с подписями
    const fitTall = sl => (sl.classList.contains('flip') ? sl.querySelectorAll('.layer') : [sl]).forEach(box => {
        const what = sl.classList.contains('slot') ? '.say, .quote, .d:not(.split), .big2, .stick' : '.ln';
        for (let k = 0; k < 14 && tall(box); k++) box.querySelectorAll(what).forEach(shrink);
        // offsetTop не зависит от анимации появления, scrollHeight зависит
        const sig = box.querySelector('.sig'), last = sig?.lastElementChild;
        for (let k = 0; last && k < 10 && last.offsetTop + last.offsetHeight > sig.clientHeight + 2; k++) sig.querySelectorAll('small, span, b').forEach(shrink);
    });
    document.fonts.ready.then(() => { fitAll(); fitWrap(); ss.forEach(fitTall); });

    // месяцы: подсказка при наведении, на телефоне по нажатию на столбик
    let touch = false;
    const showTip = (x, y) => {
        const bar = document.elementsFromPoint(x, y).find(e => e.dataset?.tip);
        const shown = ss[cur]?.querySelector('.montip.on');
        if (!bar) { if (shown) { shown.classList.remove('on'); resume(); } return false; }
        const box = bar.closest('.bars'), tip = box.querySelector('.montip');
        if (shown && shown !== tip) shown.classList.remove('on');
        tip.textContent = bar.dataset.tip;
        tip.classList.add('on');
        pause();
        const r = box.getBoundingClientRect(), b = bar.getBoundingClientRect();
        tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth, b.left - r.left + b.width / 2 - tip.offsetWidth / 2)) + 'px';
        tip.style.bottom = Math.min(r.height - tip.offsetHeight, r.bottom - b.top + 6) + 'px';
        return true;
    };
    // удержание пальца или мыши ставит сторис на паузу, как в инстаграме
    let holdT = null, held = false, downAt = 0;
    st.addEventListener('pointerdown', e => {
        touch = e.pointerType !== 'mouse';
        clearTimeout(holdT); held = false; downAt = performance.now();
        // на слайде с выбором (вопрос, финал) паузить нечего: долгое нажатие там обычный выбор, а не удержание
        if (!('lock' in (ss[cur]?.dataset || {}))) holdT = setTimeout(() => { held = true; pause(); }, 220);
    });
    // held гасит следующий клик; если клика не будет (палец увели за край), сбрасываем сами
    const release = () => { clearTimeout(holdT); if (held) { resume(); setTimeout(() => { held = false; }, 60); } };
    st.addEventListener('pointerup', release);
    st.addEventListener('pointercancel', release);
    st.addEventListener('pointerleave', release);
    st.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') showTip(e.clientX, e.clientY); });

    const countUp = el => {
        const to = +el.dataset.to, t0 = performance.now() + 400;
        const tick = t => { const p = Math.max(0, Math.min(1, (t - t0) / 1300)); el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 4)))); if (p < 1 && el.isConnected) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
    };
    function go(i, x, y) {
        if (!st.isConnected) return; // сторис закрыли, отложенные переходы больше не нужны
        if (i < 0) i = 0;
        if (i >= ss.length || i === cur) return;
        const fwd = i > cur, prev = ss[cur], el = ss[i];
        ss.forEach(e => e.classList.remove('out', 'wipe'));
        if (prev) { prev.classList.remove('on'); prev.classList.add('out'); }
        el.style.setProperty('--x', (x ?? 70) + '%'); el.style.setProperty('--y', (y ?? 50) + '%');
        void el.offsetWidth;
        el.classList.add('on');
        if (fwd && prev) el.classList.add('wipe');
        clearTimeout(outT); outT = setTimeout(() => prev?.classList.remove('out'), 650);
        cur = i;
        [...prog.children].forEach((b, k) => { b.className = k < i ? 'done' : k === i ? 'on' : ''; });
        // полоска прогресса берёт цвет текста слайда, а на слайде со сменой цвета перекрашивается вместе с ним
        const cs = getComputedStyle(el), f2 = cs.getPropertyValue('--f2').trim();
        prog.style.color = cs.color; clearTimeout(progT);
        // на низком экране слайд уже экрана: поля по бокам красим в цвет слайда, чтобы он выглядел во весь экран
        const phone = matchMedia('(max-width:600px)').matches;
        if (phone) root.style.background = cs.backgroundColor;
        if (el.classList.contains('flip') && f2) progT = setTimeout(() => { if (cur !== i) return; const d = getComputedStyle(el.querySelector('.layer.dup')); prog.style.color = d.color; if (phone) root.style.background = d.backgroundColor; }, (parseFloat(cs.getPropertyValue('--fd')) || 2.4) * 1000 + 450);
        const vd = el.querySelector('.verdict');
        if (vd) { vd.textContent = ''; delete el.dataset.answered; el.querySelectorAll('.opts button').forEach(b => b.classList.remove('pick', 'dim')); }
        fitAll(el); fitWrap(el); fitTall(el); // шрифт мог догрузиться позже первого подгона
        el.querySelectorAll('.cnt').forEach(countUp);
        arm(true);
    }
    // таймер слайда и полоска прогресса останавливаются и идут дальше вместе
    let left = 7500, armedAt = 0;
    function arm(fresh) {
        clearTimeout(timer); timer = null;
        if (fresh) {
            // на альбоме времени вдвое больше: там есть кнопки. Полоска прогресса идёт столько же и начинается заново
            left = 'slow' in ss[cur].dataset ? 15000 : 7500;
            prog.style.setProperty('--dur', left / 1000 + 's'); // на полоске, а не на всей сторис: иначе браузер пересчитывал стили всех слайдов разом
            const bar = prog.children[cur]?.firstChild;
            if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
        }
        const stop = DEBUG.still || 'lock' in ss[cur].dataset; // ?swrstill: без автопрокрутки, для проверки слайдов
        st.classList.toggle('paused', stop);
        if (stop) return;
        armedAt = performance.now();
        timer = setTimeout(() => go(cur + 1), left);
    }
    function pause() {
        if (!timer) return;
        clearTimeout(timer); timer = null;
        left = Math.max(300, left - (performance.now() - armedAt));
        st.classList.add('paused');
    }
    const resume = () => { if (!timer) arm(false); };
    // таверну свернули или ушли в другую вкладку: слайды ждут, а не листаются в пустоту
    const onVis = () => {
        if (!st.isConnected) { document.removeEventListener('visibilitychange', onVis); return; }
        if (document.hidden) pause(); else if (!held) resume();
    };
    document.addEventListener('visibilitychange', onVis);
    // с клавиатуры можно пройти и слайд с вопросом, дальше финала листать некуда
    nav = { next: () => { if (!('final' in ss[cur].dataset)) go(cur + 1); }, prev: () => go(cur - 1) };
    if (DEBUG.on) window.__swrGo = go;
    const pt = e => { const r = st.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100]; };
    const hit = e => {
        // палец отпустили после паузы: листать не надо. Но нажатие короче полусекунды это обычный неторопливый клик мышью, он листает
        if (held) { held = false; if (performance.now() - downAt > 500) return true; }
        if (touch && showTip(e.clientX, e.clientY)) return true;
        const b = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest?.('#swr button')).find(Boolean);
        if (!b || b.classList.contains('swr-x')) return false;
        if (b.dataset.a !== undefined) {
            const vd = ss[cur].querySelector('.verdict');
            vd.textContent = b.dataset.a === '1' ? vd.dataset.yes : vd.dataset.no;
            ss[cur].querySelectorAll('.opts button').forEach(o => { o.classList.toggle('pick', o === b); o.classList.toggle('dim', o !== b); });
            // второй тап по ответу не должен перелистнуть ещё один слайд
            const p = pt(e), next = cur + 1;
            if (!ss[cur].dataset.answered) { ss[cur].dataset.answered = 1; setTimeout(() => { delete ss[next - 1].dataset.answered; if (cur === next - 1) go(next, ...p); }, 1100); }
        }
        if (b.dataset.act === 'again') { ss[cur].classList.remove('on'); cur = -1; go(0); }
        if (b.dataset.act === 'save') saveCard(b);
        if (b.dataset.act === 'peek') { b.closest('figure').classList.remove('blurred'); arm(true); } // картинку открыли: время слайда идёт заново
        if (b.dataset.act === 'pic') rerollPic(+b.dataset.k, b.closest('figure')).then(() => arm(true)); // после замены слайд отсчитывает время заново
        return true;
    };
    const [prevZone, nextZone] = st.querySelectorAll('.tap div');
    nextZone.onclick = e => { if (!hit(e) && !('lock' in ss[cur].dataset)) go(cur + 1, ...pt(e)); };
    prevZone.onclick = e => { if (!hit(e)) go(cur - 1); };
    go(0);
}

// Пока итоги открыты, клавиши до таверны не доходят: её стрелки листают свайпы в чате под итогами, а это лишняя генерация.
// Слушаем на захвате, раньше обработчиков таверны. Печатать в своих полях это не мешает
const onKey = e => {
    if (root.hidden || !root.isConnected) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (!nav || e.target?.closest?.('input, select, textarea')) return;
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); nav.next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); nav.prev(); }
};
addEventListener('keydown', onKey, true);
globalThis.__swrDispose = () => { cancelled = true; runId++; clearTimeout(timer); removeEventListener('keydown', onKey, true); removeEventListener('resize', placeFab); root.remove(); fab.remove(); };

// ---------- карточка ----------

// кнопка показывает, что происходит: рисование занимает секунду, а молчаливый отказ выглядит как поломка
async function saveCard(btn) {
    if (btn?.dataset.busy) return;
    const label = btn?.textContent;
    if (btn) { btn.dataset.busy = 1; btn.textContent = tr('Сохраняю…', 'Saving…'); }
    try { await drawCard(); if (btn) btn.textContent = label; } catch (e) {
        console.error('[SLAYwrapped] карточка', e);
        if (btn) { btn.textContent = tr('Не вышло', 'Failed'); setTimeout(() => { if (btn.isConnected) btn.textContent = label; }, 2500); }
    } finally { if (btn) delete btn.dataset.busy; }
}

async function drawCard() {
    const W = 1080, H = 1920, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d'), m = 80;
    await Promise.all([document.fonts.load('800 60px "Bricolage Grotesque", sans-serif'), document.fonts.load('500 34px "Bricolage Grotesque", sans-serif'), document.fonts.load('italic 400 60px "Instrument Serif", serif')]);
    const ink = '#17171d', bone = '#fff5f9', pepper = '#db2777';
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#f472b6'); bg.addColorStop(1, '#f9a8d4');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // в старых браузерах скруглённых прямоугольников на холсте нет: там карточка выйдет с прямыми углами
    const round = (x, y, w, h, r) => g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
    const rr = (x, y, w, h, r) => { g.beginPath(); round(x, y, w, h, r); };
    rr(m + 26, m + 26, W - 2 * m, H - 2 * m, 54); g.fillStyle = pepper; g.fill();
    rr(m, m, W - 2 * m, H - 2 * m, 54); g.fillStyle = bone; g.fill(); g.lineWidth = 10; g.strokeStyle = ink; g.stroke();
    g.fillStyle = ink;
    const left = m + 70;
    g.font = '500 36px "Bricolage Grotesque", sans-serif'; g.fillText(tr(`Мой ${card.year} ${HOST.place[0]}`, `My ${card.year} ${HOST.place[1]}`), left, m + 120);
    // подпись SLAY ✦ wrapped справа в той же строке
    g.save(); g.textAlign = 'right';
    g.font = '800 26px "Bricolage Grotesque", sans-serif'; g.fillText('W R A P P E D', W - m - 70, m + 118);
    const ww = g.measureText('W R A P P E D').width;
    g.font = 'italic 800 44px "Bricolage Grotesque", sans-serif'; g.fillStyle = pepper; g.fillText('SLAY', W - m - 70 - ww - 40, m + 120);
    g.fillStyle = '#f472b6'; g.translate(W - m - 70 - ww - 22, m + 92); g.beginPath();
    g.moveTo(0, -16); g.bezierCurveTo(2.6, -2.6, 2.6, -2.6, 16, 0); g.bezierCurveTo(2.6, 2.6, 2.6, 2.6, 0, 16); g.bezierCurveTo(-2.6, 2.6, -2.6, 2.6, -16, 0); g.bezierCurveTo(-2.6, -2.6, -2.6, -2.6, 0, -16); g.fill();
    g.restore(); g.fillStyle = ink;
    // подпись автора маленькими буквами в правом верхнем углу карточки
    g.save(); g.textAlign = 'right'; g.font = '500 26px "Bricolage Grotesque", sans-serif'; g.fillStyle = '#17171d99';
    g.fillText('bingo by @wewwajai', W - m - 70, m + 62); g.restore();
    // архетип: из двух слов каждое на своей строке, как было. Длиннее: слова собираются в две строки, шрифт ужимается, пока не влезет
    let size = 136; g.font = `800 ${size}px "Bricolage Grotesque", sans-serif`;
    const maxW = W - 2 * m - 140, parts = card.title.split(' ');
    const lay = () => parts.length <= 2 ? parts : parts.reduce((out, w) => { const last = out.at(-1); if (last && g.measureText(last + ' ' + w).width <= maxW) out[out.length - 1] = last + ' ' + w; else out.push(w); return out; }, []);
    let words = lay();
    while ((words.length > 2 || Math.max(...words.map(l => g.measureText(l).width)) > maxW) && size > 60) { size -= 4; g.font = `800 ${size}px "Bricolage Grotesque", sans-serif`; words = lay(); }
    words.forEach((l, i) => g.fillText(l, left - 6, m + 150 + (i + 1) * size * .92));
    const top = m + 180 + words.length * size * .92;
    // тройка главных: первый портрет крупнее, все стоят на одной линии
    const inner = W - 2 * m - 140, gap = 24, trio = card.trio || [], unit = (inner - gap * 2) / 3.35, th = unit * 1.35 * 4 / 3;
    let tx = left;
    for (let i = 0; i < trio.length; i++) {
        const w = i ? unit : unit * 1.35, h = w * 4 / 3, y = top + th - h, r = [w / 2, w / 2, 24, 24];
        try {
            const im = new Image(); im.src = faceUrl(trio[i].avatar); await im.decode();
            const k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k;
            g.save(); g.beginPath(); round(tx, y, w, h, r); g.clip();
            g.drawImage(im, (im.width - sw) / 2, 0, sw, sh, tx, y, w, h); g.restore();
        } catch { g.beginPath(); round(tx, y, w, h, r); g.fillStyle = '#17171d18'; g.fill(); }
        g.beginPath(); round(tx, y, w, h, r); g.lineWidth = 8; g.strokeStyle = ink; g.stroke();
        g.textAlign = 'center'; g.fillStyle = ink;
        g.font = '800 36px "Bricolage Grotesque", sans-serif'; let nm = trio[i].name; while (g.measureText(nm).width > w && nm.length > 3) nm = nm.slice(0, -2) + '…';
        g.fillText(nm, tx + w / 2, top + th + 48);
        g.font = '500 30px "Bricolage Grotesque", sans-serif'; g.fillStyle = '#17171db0'; g.fillText(trio[i].y, tx + w / 2, top + th + 88);
        tx += w + gap;
    }
    g.textAlign = 'left';
    (card.stats || []).forEach(([k, v], i) => {
        const x = left + (i % 2) * 400, y = Math.round((top + th + 88 + H - m - 110) / 2) - 170 + Math.floor(i / 2) * 140;
        g.font = '500 30px "Bricolage Grotesque", sans-serif'; g.fillStyle = '#17171db0'; g.fillText(k, x, y);
        g.font = '800 78px "Bricolage Grotesque", sans-serif'; g.fillStyle = ink; g.fillText(v, x - 4, y + 78);
    });
    g.font = 'italic 400 44px "Instrument Serif", serif'; g.fillStyle = ink;
    g.fillText(card.foot?.[0] || '', left, H - m - 60);
    if (card.foot?.[1]) { g.textAlign = 'right'; g.fillText(card.foot[1], W - m - 70, H - m - 60); }
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const file = new File([blob], `${tr('итоги', 'wrapped')}-${card.year}.png`, { type: 'image/png' });
    if (HOST.saveFile) { await HOST.saveFile(c, file.name); return; }
    // «Поделиться» только на телефоне: на компьютере привычнее обычное скачивание. Отменили окно: значит, передумали, файл не навязываем
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return; } catch (e) { if (e?.name === 'AbortError') return; /* не вышло поделиться: скачаем */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

HOST.onOpen?.(open);
HOST.onLang?.(() => { setLang(HOST.lang()); fab.title = tr('Итоги года', 'Year in review'); if (!root.hidden && !root.querySelector('#swr_st')) (R ? screenReady() : screenStart()); });

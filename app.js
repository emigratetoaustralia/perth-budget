import { calculateBudget, cleanAnswers, visibleQuestions } from './calc.js';
import { saveAnswers, loadAnswers, deleteAnswers } from './store.js';
import { openWithCode, openWithKey } from './vault.js';
import { LINES, MISSING, NOTES } from './text.js';

const POST = 'https://www.patreon.com/emigratetoaustralia/posts/kolko-pari-predi-161126612';
const STARTOV = 'https://emigratetoaustralia.github.io/startov-paket/';
const STARTOV_POST = 'https://www.patreon.com/posts/158550273';
const load = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key, value) => { try { value == null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch {} };
const track = (path) => window.goatcounter?.count?.({ path, title: path, event: true }); // step names only, never amounts

let info, vault, prices;
let a = cleanAnswers();
const set = (change) => { a = cleanAnswers({ ...a, ...change }); saveAnswers(a); };

// ---------- Text helpers ----------
const number = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const aud = (n) => `<span class="ea-num">AUD\u00a0${number(n)}</span>`;
const range = (l) => (l.min === l.max ? aud(l.max) : `${aud(l.min)} до ${number(l.max)}`);
const months = (n) => `${n} ${n === 1 ? 'месец' : 'месеца'}`;
const weeks = (n) => `${n} ${n === 1 ? 'седмица' : 'седмици'}`;
const icon = (name) => `<svg class="ea-icon" viewBox="0 0 24 24" aria-hidden="true">${{
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>', alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', ext: '<path d="M7 17 17 7M8 7h9v9"/>',
  minus: '<path d="M6 12h12"/>', plus: '<path d="M6 12h12M12 6v12"/>', down: '<path d="m6 9 6 6 6-6"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
}[name]}</svg>`;

// ---------- Fields. data-kind says how the answer is read back ----------
const legend = (t) => (t ? `<legend class="ea-h3">${t}</legend>` : '');
const pick = (key, title, options, kind = 'text') => `<fieldset>${legend(title)}<div class="ea-stack">${options.map(([value, label, small]) =>
  `<label class="ea-choice"><input type="radio" name="${key}" data-kind="${kind}" value="${value}"${String(a[key]) === String(value) ? ' checked' : ''}>
  <span class="ea-choice__text">${label}${small ? `<small>${small}</small>` : ''}</span></label>`).join('')}</div></fieldset>`;
const money = (key, label, hint) => `<div class="ea-field"><label class="ea-field__label" for="${key}">${label}</label>
  <input class="ea-input" id="${key}" name="${key}" data-kind="amount" inputmode="numeric" autocomplete="off" value="${a[key] ?? ''}" placeholder="AUD" aria-describedby="${key}-hint"><p class="ea-note" id="${key}-hint">${hint}</p></div>`;
const count = (key, label, min, max, words = String) => `<div role="group" aria-label="${label}" class="ea-stack ea-stack--sm"><p class="ea-field__label">${label}</p><div class="count">
  <button class="ea-btn ea-btn--secondary" data-step="${key}" data-by="-1" data-min="${min}" data-max="${max}" aria-label="По-малко"${a[key] <= min ? ' disabled' : ''}>${icon('minus')}</button>
  <strong class="ea-h2" aria-live="polite">${words(a[key])}</strong>
  <button class="ea-btn ea-btn--secondary" data-step="${key}" data-by="1" data-min="${min}" data-max="${max}" aria-label="Повече"${a[key] >= max ? ' disabled' : ''}>${icon('plus')}</button></div></div>`;
const select = (key, label, options, hint = '') => `<div class="ea-field"><label class="ea-field__label" for="${key}">${label}</label>
  <select class="ea-input" id="${key}" name="${key}" data-kind="text">${options.map(([v, t]) => `<option value="${v}"${(a[key] ?? '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select>${hint ? `<p class="ea-note">${hint}</p>` : ''}</div>`;

// ---------- Steps ----------
const has = (q) => visibleQuestions(a).includes(q);
const ENGLISH = [['proof', 'Има доказан английски', 'Например образование на английски'], ['test', 'Ще се яви на изпит'], ['none', 'Без английски', 'Плаща се втора вноска за визата'], ['unsure', 'Още не е ясно', 'Смятаме от по-ниската до по-високата сума']];
const STEPS = {
  viza: { title: 'С каква виза заминаваш?', lead: 'От нея зависят таксите и субсидиите.', ready: () => a.visa,
    body: () => pick('visa', '', [['189', 'Виза 189', 'Постоянна, без номинация'], ['190', 'Виза 190', 'Постоянна, с номинация от щата'], ['491', 'Виза 491', 'Временна регионална, за 5 години'], ['482', 'Виза 482', 'Временна, със спонсор работодател']])
      + (has('sponsor491') ? pick('sponsor491', 'Кой те номинира?', [['state', 'Щатът', 'Плаща се такса за номинация'], ['family', 'Роднина в Австралия']]) : '') },
  semeistvo: { title: 'Кой пътува?', lead: 'Брой само хората, които заминават с теб.',
    body: () => pick('adults', '', [[1, 'Един възрастен'], [2, 'Двама партньори']], 'number')
      + `<fieldset>${legend('Деца')}<div class="ea-stack">${a.children.map((age, i) => `<div class="child"><div class="ea-field"><label class="ea-field__label" for="child-${i}">Дете ${i + 1}, възраст</label>
        <select class="ea-input" id="child-${i}" data-child="${i}">${Array.from({ length: 26 }, (_, n) => `<option value="${n}"${n === age ? ' selected' : ''}>${n === 0 ? 'Под 1 година' : n === 1 ? '1 година' : `${n} години`}</option>`).join('')}</select></div>
        <button class="ea-btn ea-btn--secondary" data-remove="${i}" aria-label="Махни дете ${i + 1}">${icon('close')}</button></div>`).join('')}
        ${a.children.length < 6 ? `<button class="ea-btn ea-btn--secondary start" data-do="child">${icon('plus')}Добави дете</button>` : ''}</div></fieldset>` },
  dokumenti: { title: 'Какво ти остава преди визата?', lead: 'Изпити, оценка и документи.',
    body: () => pick('mainEnglish', 'Твоят изпит по английски', [['test', 'Предстои ми'], ['done', 'Имам валиден резултат'], ...(a.visa === '482' ? [['exempt', 'Не ми трябва изпит']] : [])])
      + (has('partnerEnglish') ? pick('partnerEnglish', 'Английският на партньора', ENGLISH) : '')
      + (has('adultChildrenEnglish') ? pick('adultChildrenEnglish', 'Английският на децата над 18', ENGLISH) : '')
      + count('policeCountries', 'В колко държави сте живели над 12 месеца за последните 10 години?', 1, 10)
      + (has('skillsCost') ? money('skillsCost', 'Оценка на уменията', 'Виж таксата на твоята организация. Празно: смятаме по обичайните такси.') : '')
      + money('medicalCost', 'Медицински прегледи за всички', 'Питай клиниката, одобрена за прегледите. Празно: не влизат в сметката.')
      + money('translationsCost', 'Преводи на документи', 'Питай преводач за цена. Празно: не влизат в сметката.') },
  pat: { title: 'Как ще пристигнеш?', lead: 'Билети и първите седмици, докато намериш жилище.',
    body: () => money('flightsCost', 'Билети за всички', 'Ако вече знаеш цената. Празно: смятаме по обичайните цени.')
      + pick('stay', 'Къде ще живееш в началото?', [['temp', 'Временно жилище', 'Например апартамент за кратък престой'], ['friends', 'При близки', 'Без разход за жилище']])
      + count('firstWeeks', 'За колко време?', 0, 26, weeks)
      + (has('tempWeekly') ? money('tempWeekly', 'Цена на седмица', 'Ако вече имаш оферта. Празно: смятаме от ниска до висока цена.') : '') },
  dom: { title: 'Какво жилище ще наемеш?', lead: 'В Австралия броят само спалните, без хола.',
    body: () => pick('homeType', '', [['unit', 'Апартамент'], ['townhouse', 'Редова къща'], ['house', 'Къща с двор']])
      + count('bedrooms', 'Спални', 1, 5)
      + select('suburb', 'Квартал', [['', 'Още не знам'], ...info.suburbs.map((s) => [s.id, s.name])], 'Взимаме средния наем там.')
      + money('weeklyRent', 'Наем на седмица, ако го знаеш', 'Ако попълниш сума, тя замества средния наем.')
      + pick('pet', 'Ще водиш ли домашен любимец?', [[false, 'Не'], [true, 'Да', 'Собственикът може да поиска отделен депозит']], 'yes') },
  transport: { title: 'С какво ще се придвижваш?', lead: 'Извън центъра на Пърт повечето хора карат кола.',
    body: () => pick('transport', '', [['car', 'Ще купя кола'], ['public', 'Градски транспорт']])
      + (has('vehicleCost') ? money('vehicleCost', 'Цена на колата', 'Данъкът при покупка зависи от нея. Празно: смятаме по обичайна цена.') : '')
      + (has('drivers') ? count('drivers', 'Колко души ще сменят книжката си?', 1, 2) : '') },
  gradina: { title: 'Детска градина', lead: 'За децата до 4 години.', when: () => has('careDays'),
    body: () => count('careDays', 'Дни в седмицата', 0, 5)
      + (has('careDailyFee') ? money('careDailyFee', 'Такса на ден за едно дете', 'Празно: смятаме по средната такса в щата.') : '')
      + (has('familyIncome') ? money('familyIncome', 'Годишен доход на семейството', 'Бруто, в австралийски долари. От него зависи субсидията.') : '')
      + (has('parentsActive') ? pick('parentsActive', 'Всеки родител ще работи или учи над 48 часа на две седмици?', [[true, 'Да', 'До 100 часа със субсидия'], [false, 'Не', 'До 72 часа със субсидия'], [null, 'Не знам']], 'yes') : '') },
  rezerv: { title: 'Колко време да издържиш без доход?', lead: 'Броим от деня на пристигане.',
    body: () => count('livingMonths', 'Месеци', 0, 24, months)
      + pick('bufferPct', 'Резерв за непредвидени разходи', [[10, '10%'], [20, '20%', 'Препоръчваме'], [30, '30%']], 'number')
      + money('diningMonthly', 'Хранене навън на месец', 'По желание. Празно: не влиза в сметката.')
      + (a.children.some((n) => n < 18) ? money('kidsActivitiesMonthly', 'Занимания на децата на месец', 'Спорт, музика и други, общо за всички. По желание.') : '') },
};
const steps = () => Object.keys(STEPS).filter((s) => STEPS[s].when?.() ?? true);

// ---------- Results ----------
function part(id, title, small, p, open) {
  const rows = p.lines.filter((l) => l.included && l.max > 0).map((l) => {
    const note = NOTES[l.id]?.(l, aud) || (l.typed ? 'Твоя сума' : l.outdated ? 'Цената може вече да е сменена' : '');
    return `<div class="ea-row"><dt>${LINES[l.id]}${note ? `<small>${note}</small>` : ''}</dt><dd>${range(l)}</dd></div>`;
  }).join('');
  return `<details class="ea-card part" id="${id}"${open ? ' open' : ''}><summary><span class="ea-h3">${title}<small>${small}</small></span><strong class="sum">${range(p)}</strong>${icon('down')}</summary><dl class="ea-rows">${rows}</dl></details>`;
}
function results() {
  if (!prices) return gate();
  const r = calculateBudget(a, prices);
  const edit = (to, t) => `<a class="ea-chip" href="#${to}" aria-label="Промени: ${t}">${t}${icon('edit')}</a>`;
  const people = r.household.people;
  const chips = `<div class="ea-chips" role="group" aria-label="Промени отговорите си">${edit('viza', `Виза ${a.visa}`)}${edit('semeistvo', people === 1 ? '1 човек' : `${people} души`)}${edit('dom', info.suburbs.find((s) => s.id === a.suburb)?.name ?? 'Жилище')}${edit('transport', a.transport === 'car' ? 'Кола' : 'Градски транспорт')}${edit('rezerv', months(a.livingMonths))}</div>`;
  if (r.notIncluded.includes('rent')) {
    return { wide: false, html: `<form class="ea-stack ea-stack--lg" id="rent-form" novalidate><div class="ea-stack ea-stack--sm"><h1 class="ea-title" tabindex="-1">Липсва само наемът</h1>
      <p class="ea-lead">${a.suburb ? 'За такова жилище в този квартал няма среден наем.' : 'Без него сумата ще е грешна.'} Напиши колко очакваш да плащаш.</p></div>
      <div class="ea-field"><label class="ea-field__label" for="ask-rent">Наем на седмица</label><input class="ea-input" id="ask-rent" inputmode="numeric" autocomplete="off" placeholder="AUD" aria-describedby="ask-error"><p class="ea-field__error" id="ask-error" role="alert"></p></div>
      <button class="ea-btn ea-btn--primary ea-btn--full">Покажи бюджета</button><a class="ea-btn ea-btn--quiet start outdent" href="#dom">Избери квартал</a></form>` };
  }
  // The headline is an estimate, so it rounds to hundreds. The parts below stay exact.
  const t = r.total, top = Math.ceil(t.max / 100) * 100, low = Math.floor(t.min / 100) * 100, out = r.notIncluded.map((id) => (MISSING[id] ? `${LINES[id]}: ${MISSING[id]}` : LINES[id]));
  return {
    html: `<div class="ea-stack ea-stack--lg"><h1 class="ea-title" tabindex="-1">Твоят бюджет</h1>
      <section class="ea-card ea-card--total ea-stack ea-stack--sm"><p><strong>Приготви до</strong></p><div class="ea-amount"><small>AUD</small> ${number(top)}</div>
        <p>${t.min === t.max ? '' : `Най-малко ${aud(low)}. `}${a.livingMonths ? `Включва ${months(a.livingMonths)} без доход` : 'Без месечни разходи'}${a.bufferPct ? ` и ${a.bufferPct}% резерв` : ''}.</p></section>
      ${chips}
      ${out.length ? `<div class="ea-alert ea-alert--warn">${icon('alert')}<div><strong>Не влиза в сумата</strong><ul class="list">${out.map((x) => `<li>${x}</li>`).join('')}</ul></div></div>` : ''}
      ${part('before', 'Преди заминаване', 'Виза, изпити и документи', r.before)}
      ${part('arrival', 'При пристигане', 'Полет, жилище и придвижване', r.arrival)}
      ${part('monthly', 'На месец', 'След като се настаниш', r.monthly)}
      <section class="ea-card"><h2 class="ea-h3">Как се получава сумата</h2><dl class="ea-rows">
        <div class="ea-row"><dt>Преди заминаване</dt><dd>${range(r.before)}</dd></div><div class="ea-row"><dt>При пристигане</dt><dd>${range(r.arrival)}</dd></div>
        ${a.livingMonths ? `<div class="ea-row"><dt>${months(a.livingMonths)} живот в Пърт<small>Без наема, който вече си платил</small></dt><dd>${range(t.living)}</dd></div>` : ''}
        ${a.bufferPct ? `<div class="ea-row"><dt>Резерв, ${a.bufferPct}%</dt><dd>${range(t.buffer)}</dd></div>` : ''}</dl></section>
      ${nextStep()}
      <p class="ea-note">Цените са проверени на ${info.checked} Част от тях са приблизителни. Провери таксите за визата в сайта на Home Affairs, преди да платиш.</p>
      <button class="ea-btn ea-btn--quiet start outdent noprint" data-do="restart">Изтрий отговорите и започни отначало</button></div>`,
    bar: '<div class="ea-bar"><button class="ea-btn ea-btn--primary" data-do="print">Запази като PDF</button></div>',
  };
}
// Next step after the budget. People who already unlocked Стартов пакет on this device go straight to it.
function nextStep() {
  const own = load('ea-startov-key');
  return `<section class="ea-card ea-stack noprint" id="next"><h2 class="ea-h3">А какво трябва да свършиш и кога?</h2>
    <p>Стартов пакет подрежда задачите ти преди полета и през първите 30 дни в Пърт според датата на пристигане, визата и дали идваш с деца.</p>
    <a class="ea-btn ea-btn--secondary start" data-track="budget-to-startov${own ? '-app' : ''}" href="${own ? STARTOV : STARTOV_POST}" target="_blank" rel="noopener">${own ? 'Отвори' : 'Виж'} Стартов пакет${icon('ext')}</a>
    ${own ? '' : '<p class="ea-note">И двете приложения са включени в нивото Мигрант в Patreon.</p>'}</section>`;
}
function gate() {
  return { back: `#${steps().at(-1)}`, html: `<form class="ea-stack ea-stack--lg" id="gate" novalidate><div class="ea-stack ea-stack--sm"><h1 class="ea-title" tabindex="-1">Бюджетът ти е готов</h1>
    <p class="ea-lead">Въведи кода от Patreon, за да го видиш.</p></div><div class="ea-field"><label class="ea-field__label" for="code">Код за достъп</label>
    <input class="ea-input" id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="code-error"><p class="ea-field__error" id="code-error" role="alert"></p></div>
    <button class="ea-btn ea-btn--primary ea-btn--full">Отключи</button>
    <div class="ea-stack ea-stack--sm"><p class="ea-note">Нямаш код? Получаваш го с ниво Мигрант, заедно с другото приложение и подробните статии, или като купиш само това приложение в Patreon.</p><a class="ea-btn ea-btn--secondary ea-btn--full" data-track="budget-get-code" href="${POST}" target="_blank" rel="noopener">Вземи кода от Patreon${icon('ext')}</a></div></form>` };
}

// ---------- Moving between screens. The address holds the screen, so the phone's Back works ----------
const main = document.getElementById('main'), barEl = document.getElementById('bar'), back = document.getElementById('back');
let current = null;
const go = (to) => { location.hash = to; };
function stepScreen(name) {
  const list = steps(), i = list.indexOf(name), s = STEPS[name];
  return { html: `<div class="ea-stack ea-stack--lg"><div class="ea-progress"><div class="ea-progress__label"><span>Стъпка ${i + 1} от ${list.length}</span></div>
    <div class="ea-progress__track" role="progressbar" aria-label="Напредък" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${i + 1}"><div class="ea-progress__fill" data-width="${((i + 1) / list.length) * 100}"></div></div></div>
    <div class="ea-stack ea-stack--sm"><h1 class="ea-title" tabindex="-1">${s.title}</h1><p class="ea-lead">${s.lead}</p>${i || prices ? '' : '<p class="ea-note">Накрая ще ти трябва код от Patreon.</p>'}</div>${s.body()}</div>`,
  bar: `<div class="ea-bar">${i ? '<button class="ea-btn ea-btn--secondary" data-do="back">Назад</button>' : ''}<button class="ea-btn ea-btn--primary" data-do="next"${s.ready && !s.ready() ? ' disabled' : ''}>${i === list.length - 1 ? 'Виж бюджета' : 'Продължи'}</button></div>` };
}
function render() {
  let name = location.hash.slice(1);
  if (name !== 'budget' && !steps().includes(name)) name = a.visa && load('ea-budget-done') ? 'budget' : 'viza';
  if (name !== 'viza' && !a.visa) return location.replace('#viza');
  const screen = name === 'budget' ? results() : stepScreen(name);
  const moved = current && current.name !== name;
  current = { name, back: screen.back };
  main.innerHTML = screen.html;
  barEl.innerHTML = screen.bar ?? '';
  back.hidden = !screen.back;
  for (const el of main.querySelectorAll('[data-width]')) el.style.width = `${el.dataset.width}%`;
  if (moved) { main.querySelector('h1')?.focus({ preventScroll: true }); scrollTo(0, 0); }
}
// Redraw after an answer that changes the questions, and keep the focus where it was.
function redraw(selector) { const y = scrollY; render(); const el = selector && main.querySelector(selector); (el?.disabled ? el.parentElement.querySelector('button:enabled') : el)?.focus({ preventScroll: true }); scrollTo(0, y); }

document.addEventListener('click', (e) => {
  const out = e.target.closest('a[data-track]');
  if (out) return track(out.dataset.track);
  const el = e.target.closest('button[data-do],button[data-step],button[data-remove]');
  if (!el) return;
  const { do: what, step, by, min, max, remove } = el.dataset;
  if (step) { set({ [step]: Math.min(+max, Math.max(+min, a[step] + +by)) }); return redraw(`[data-step="${step}"][data-by="${by}"]`); }
  if (remove) { set({ children: a.children.filter((_, i) => i !== +remove) }); return redraw('[data-do=child]'); }
  if (what === 'child') { set({ children: [...a.children, 0] }); return redraw(`#child-${a.children.length - 1}`); }
  const list = steps(), i = list.indexOf(current.name);
  if (what === 'next') { track(`budget-${current.name}`); if (!list[i + 1]) save('ea-budget-done', '1'); go(list[i + 1] ?? 'budget'); }
  if (what === 'back') go(list[i - 1]);
  if (what === 'print') { track('budget-pdf'); for (const d of main.querySelectorAll('details')) d.open = true; print(); }
  if (what === 'restart') { deleteAnswers(); save('ea-budget-done', null); a = cleanAnswers(); go('viza'); }
});
back.addEventListener('click', () => go(current.back));

// "1.200", "1,200" and "1 200" are all twelve hundred: a dot or comma before exactly three digits only groups them.
const digits = (v) => { const t = v.replace(/[^\d.,]/g, '').replace(/[.,](?=\d{3}(?:\D|$))/g, '').replace(',', '.'), n = Number(t); return t && Number.isFinite(n) ? n : null; };
main.addEventListener('input', (e) => { if (e.target.dataset.kind === 'amount') set({ [e.target.name]: digits(e.target.value) }); });
main.addEventListener('change', (e) => {
  const { name, value, dataset } = e.target;
  if (dataset.child) { const children = [...a.children]; children[+dataset.child] = +value; set({ children }); const at = a.children.indexOf(+value); return redraw(`#child-${at}`); }
  if (!dataset.kind || dataset.kind === 'amount') return;
  const v = dataset.kind === 'number' ? +value : dataset.kind === 'yes' ? { true: true, false: false, null: null }[value] : value || null;
  set({ [name]: v });
  redraw(e.target.type === 'radio' ? `input[name="${name}"][value="${value}"]` : `#${name}`);
});
main.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (e.target.id === 'rent-form') {
    const rent = digits(document.getElementById('ask-rent').value);
    if (!rent) { document.getElementById('ask-error').textContent = 'Напиши сума, например 650.'; return document.getElementById('ask-rent').focus(); }
    set({ weeklyRent: rent }); render(); scrollTo(0, 0); return main.querySelector('h1').focus();
  }
  const input = document.getElementById('code'), error = document.getElementById('code-error'), button = e.target.querySelector('button');
  const fail = (t) => { error.textContent = t; input.setAttribute('aria-invalid', 'true'); input.focus(); };
  if (!input.value.trim()) return fail('Въведи кода от публикацията в Patreon.');
  button.disabled = true;
  const opened = await openWithCode(vault, input.value).catch(() => undefined);
  button.disabled = false;
  if (opened === undefined) return fail('Този браузър не може да отвори бюджета. Опитай с друг.');
  if (!opened) { track('budget-code-wrong'); return fail('Кодът не е верен. Провери го в Patreon, може да е сменен.'); }
  prices = opened.places; save('ea-budget-key', opened.key); track('budget-unlocked');
  render(); scrollTo(0, 0); main.querySelector('h1')?.focus();
});

// ---------- Theme ----------
const themeButton = document.getElementById('theme');
function paintTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  themeButton.innerHTML = icon(dark ? 'sun' : 'moon');
  themeButton.setAttribute('aria-label', dark ? 'Светла тема' : 'Тъмна тема');
}
themeButton.addEventListener('click', () => { const to = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = to; save('ea-theme', to); paintTheme(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => { if (!load('ea-theme')) { document.documentElement.dataset.theme = e.matches ? 'dark' : 'light'; paintTheme(); } });

// ---------- Start ----------
paintTheme();
try {
  const get = (file) => fetch(file).then((r) => { if (!r.ok) throw new Error(file); return r.json(); });
  [info, vault] = await Promise.all([get('info.json'), get('prices.json')]);
  const key = load('ea-budget-key');
  if (key) { prices = await openWithKey(vault, key); if (!prices) save('ea-budget-key', null); }
  a = loadAnswers() ?? a;
  addEventListener('hashchange', render);
  render();
} catch {
  main.innerHTML = '<div class="ea-empty"><h1 class="ea-h2">Приложението не се зареди</h1><p class="ea-lead">Провери интернета си и опитай пак.</p><a class="ea-btn ea-btn--primary" href="./">Опитай пак</a></div>';
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

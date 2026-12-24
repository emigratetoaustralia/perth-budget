// Every word the results show, by line id from calc.js.
export const LINES = {
  visa_main: 'Виза, основен кандидат', visa_partner: 'Виза, партньор', visa_adult_children: 'Виза, деца над 18 години', visa_children: 'Виза, деца',
  wa_nomination: 'Номинация от щата', main_english_test: 'Изпит по английски', skills_assessment: 'Оценка на уменията',
  partner_english_test: 'Изпит по английски за партньора', partner_second_instalment: 'Втора вноска за партньор без английски', partner_english_unsure: 'Партньор: изпит или втора вноска',
  adult_children_english_test: 'Изпит по английски, деца над 18', adult_children_second_instalment: 'Втора вноска, деца над 18 без английски', adult_children_english_unsure: 'Деца над 18: изпит или втора вноска',
  medicals: 'Медицински прегледи', medical_adults: 'Медицински прегледи, възрастни', medical_children: 'Медицински прегледи, деца', police_certificates: 'Свидетелства за съдимост', translations: 'Преводи на документи',
  flights: 'Самолетни билети', temp_accommodation: 'Временно жилище', bond: 'Депозит за жилището', rent_in_advance: 'Предплатен наем', pet_bond: 'Депозит за домашен любимец',
  car: 'Кола', car_duty: 'Данък при покупка на кола', car_transfer_fee: 'Прехвърляне на колата', licence_transfer: 'Смяна на шофьорската книжка',
  rent: 'Наем', groceries: 'Храна', utilities: 'Ток, вода и интернет', phones: 'Телефони', car_running: 'Гориво, сервиз, застраховка и регистрация', public_transport: 'Градски транспорт',
  dining: 'Хранене навън', kids_activities: 'Занимания на децата', childcare: 'Детска градина', ovhc: 'Здравна застраховка', school_fee: 'Такса за училище',
};
// Shown under a line when it needs explaining.
export const NOTES = {
  bond: (l) => (l.mayBeHigher ? 'Над AUD 1 200 на седмица няма таван. Може да поискат повече.' : 'Връща се, ако оставиш жилището в ред'),
  licence_transfer: (l) => (l.min === 0 ? 'Питай в DoT дали я сменяш с виза 491' : ''),
  childcare: (l, aud) => (l.subsidy === 'not_eligible' ? 'Без субсидия с тази виза' : l.subsidy === 'unknown' ? 'Без субсидията, която ще намали сумата' : l.withheldMax ? `След субсидията. До ${aud(l.withheldMax)} на месец може да ти върнат след края на финансовата година.` : ''),
  utilities: (l) => (l.min === l.max ? 'Без газ' : 'По-високата сума включва газ'),
  car_running: () => 'Без ремонти и гуми',
  flights: (l) => (l.typed ? '' : 'В последния момент билетите струват много повече'),
  temp_accommodation: (l) => (l.typed || l.min === l.max ? '' : 'Цените са много различни. Напиши своя, за да е по-точно.'),
  car: (l) => (l.typed || l.min === l.max ? '' : 'По обяви за малки коли на 10 до 14 години'),
  partner_second_instalment: () => 'Приблизителна сума. Провери я преди плащане.',
  adult_children_second_instalment: () => 'Приблизителна сума. Провери я преди плащане.',
  partner_english_unsure: () => 'Плаща се само едното',
  adult_children_english_unsure: () => 'Плаща се само едното',
};
// What to do about a cost with no reliable price.
const TYPE_IT = 'напиши своя сума';
export const MISSING = {
  medicals: 'питай клиниката и напиши сумата', translations: TYPE_IT, dining: TYPE_IT, kids_activities: TYPE_IT,
  school_fee: 'питай TAFE International WA', ovhc: 'поискай оферта от застраховател',
};

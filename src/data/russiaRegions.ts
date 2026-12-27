export type FederalDistrict =
  | 'Центральный'
  | 'Северо-Западный'
  | 'Южный'
  | 'Северо-Кавказский'
  | 'Приволжский'
  | 'Уральский'
  | 'Сибирский'
  | 'Дальневосточный';

export interface RussiaRegion {
  id: string;
  name: string;
  capital: string;
  district: FederalDistrict;
  lat: number;
  lon: number;
}

export const FEDERAL_DISTRICTS: FederalDistrict[] = [
  'Центральный',
  'Северо-Западный',
  'Южный',
  'Северо-Кавказский',
  'Приволжский',
  'Уральский',
  'Сибирский',
  'Дальневосточный',
];

export const RUSSIA_REGIONS: RussiaRegion[] = [
  // Центральный ФО (18)
  {id: 'moscow-city', name: 'Москва', capital: 'Москва', district: 'Центральный', lat: 55.7558, lon: 37.6173},
  {id: 'moscow-obl', name: 'Московская область', capital: 'Красногорск', district: 'Центральный', lat: 55.8311, lon: 37.3302},
  {id: 'belgorod', name: 'Белгородская область', capital: 'Белгород', district: 'Центральный', lat: 50.5954, lon: 36.5873},
  {id: 'bryansk', name: 'Брянская область', capital: 'Брянск', district: 'Центральный', lat: 53.2436, lon: 34.3634},
  {id: 'vladimir', name: 'Владимирская область', capital: 'Владимир', district: 'Центральный', lat: 56.129, lon: 40.4066},
  {id: 'voronezh', name: 'Воронежская область', capital: 'Воронеж', district: 'Центральный', lat: 51.6608, lon: 39.2003},
  {id: 'ivanovo', name: 'Ивановская область', capital: 'Иваново', district: 'Центральный', lat: 56.9972, lon: 40.9714},
  {id: 'kaluga', name: 'Калужская область', capital: 'Калуга', district: 'Центральный', lat: 54.5138, lon: 36.2612},
  {id: 'kostroma', name: 'Костромская область', capital: 'Кострома', district: 'Центральный', lat: 57.7679, lon: 40.9269},
  {id: 'kursk', name: 'Курская область', capital: 'Курск', district: 'Центральный', lat: 51.7304, lon: 36.1926},
  {id: 'lipetsk', name: 'Липецкая область', capital: 'Липецк', district: 'Центральный', lat: 52.6088, lon: 39.5992},
  {id: 'orel', name: 'Орловская область', capital: 'Орёл', district: 'Центральный', lat: 52.9708, lon: 36.0644},
  {id: 'ryazan', name: 'Рязанская область', capital: 'Рязань', district: 'Центральный', lat: 54.6292, lon: 39.7364},
  {id: 'smolensk', name: 'Смоленская область', capital: 'Смоленск', district: 'Центральный', lat: 54.7826, lon: 32.0453},
  {id: 'tambov', name: 'Тамбовская область', capital: 'Тамбов', district: 'Центральный', lat: 52.7212, lon: 41.4523},
  {id: 'tver', name: 'Тверская область', capital: 'Тверь', district: 'Центральный', lat: 56.8587, lon: 35.9176},
  {id: 'tula', name: 'Тульская область', capital: 'Тула', district: 'Центральный', lat: 54.1931, lon: 37.6173},
  {id: 'yaroslavl', name: 'Ярославская область', capital: 'Ярославль', district: 'Центральный', lat: 57.6261, lon: 39.8845},

  // Северо-Западный ФО (11)
  {id: 'spb', name: 'Санкт-Петербург', capital: 'Санкт-Петербург', district: 'Северо-Западный', lat: 59.9343, lon: 30.3351},
  {id: 'leningrad', name: 'Ленинградская область', capital: 'Гатчина', district: 'Северо-Западный', lat: 59.5681, lon: 30.1235},
  {id: 'karelia', name: 'Республика Карелия', capital: 'Петрозаводск', district: 'Северо-Западный', lat: 61.7873, lon: 34.3543},
  {id: 'komi', name: 'Республика Коми', capital: 'Сыктывкар', district: 'Северо-Западный', lat: 61.6688, lon: 50.8364},
  {id: 'arkhangelsk', name: 'Архангельская область', capital: 'Архангельск', district: 'Северо-Западный', lat: 64.5399, lon: 40.5158},
  {id: 'vologda', name: 'Вологодская область', capital: 'Вологда', district: 'Северо-Западный', lat: 59.2205, lon: 39.8915},
  {id: 'kaliningrad', name: 'Калининградская область', capital: 'Калининград', district: 'Северо-Западный', lat: 54.7104, lon: 20.4522},
  {id: 'murmansk', name: 'Мурманская область', capital: 'Мурманск', district: 'Северо-Западный', lat: 68.9707, lon: 33.075},
  {id: 'novgorod', name: 'Новгородская область', capital: 'Великий Новгород', district: 'Северо-Западный', lat: 58.5228, lon: 31.2698},
  {id: 'pskov', name: 'Псковская область', capital: 'Псков', district: 'Северо-Западный', lat: 57.8193, lon: 28.3318},
  {id: 'nenets', name: 'Ненецкий АО', capital: 'Нарьян-Мар', district: 'Северо-Западный', lat: 67.6382, lon: 53.0069},

  // Южный ФО (6)
  {id: 'adygea', name: 'Республика Адыгея', capital: 'Майкоп', district: 'Южный', lat: 44.6098, lon: 40.1007},
  {id: 'kalmykia', name: 'Республика Калмыкия', capital: 'Элиста', district: 'Южный', lat: 46.3078, lon: 44.2558},
  {id: 'krasnodar', name: 'Краснодарский край', capital: 'Краснодар', district: 'Южный', lat: 45.0355, lon: 38.9753},
  {id: 'astrakhan', name: 'Астраханская область', capital: 'Астрахань', district: 'Южный', lat: 46.3479, lon: 48.0336},
  {id: 'volgograd', name: 'Волгоградская область', capital: 'Волгоград', district: 'Южный', lat: 48.708, lon: 44.5133},
  {id: 'rostov', name: 'Ростовская область', capital: 'Ростов-на-Дону', district: 'Южный', lat: 47.2357, lon: 39.7015},

  // Северо-Кавказский ФО (7)
  {id: 'dagestan', name: 'Республика Дагестан', capital: 'Махачкала', district: 'Северо-Кавказский', lat: 42.9849, lon: 47.5047},
  {id: 'ingushetia', name: 'Республика Ингушетия', capital: 'Магас', district: 'Северо-Кавказский', lat: 43.167, lon: 44.8131},
  {id: 'kbr', name: 'Кабардино-Балкария', capital: 'Нальчик', district: 'Северо-Кавказский', lat: 43.4853, lon: 43.6071},
  {id: 'kchr', name: 'Карачаево-Черкесия', capital: 'Черкесск', district: 'Северо-Кавказский', lat: 44.2269, lon: 42.0468},
  {id: 'north-ossetia', name: 'Северная Осетия — Алания', capital: 'Владикавказ', district: 'Северо-Кавказский', lat: 43.0246, lon: 44.6818},
  {id: 'chechnya', name: 'Чеченская Республика', capital: 'Грозный', district: 'Северо-Кавказский', lat: 43.3178, lon: 45.6982},
  {id: 'stavropol', name: 'Ставропольский край', capital: 'Ставрополь', district: 'Северо-Кавказский', lat: 45.0445, lon: 41.969},

  // Приволжский ФО (14)
  {id: 'bashkortostan', name: 'Республика Башкортостан', capital: 'Уфа', district: 'Приволжский', lat: 54.7351, lon: 55.9587},
  {id: 'mari-el', name: 'Республика Марий Эл', capital: 'Йошкар-Ола', district: 'Приволжский', lat: 56.6344, lon: 47.8999},
  {id: 'mordovia', name: 'Республика Мордовия', capital: 'Саранск', district: 'Приволжский', lat: 54.1874, lon: 45.1839},
  {id: 'tatarstan', name: 'Республика Татарстан', capital: 'Казань', district: 'Приволжский', lat: 55.7961, lon: 49.1064},
  {id: 'udmurtia', name: 'Удмуртская Республика', capital: 'Ижевск', district: 'Приволжский', lat: 56.8526, lon: 53.2045},
  {id: 'chuvashia', name: 'Чувашская Республика', capital: 'Чебоксары', district: 'Приволжский', lat: 56.1439, lon: 47.2489},
  {id: 'perm', name: 'Пермский край', capital: 'Пермь', district: 'Приволжский', lat: 58.0105, lon: 56.2294},
  {id: 'kirov', name: 'Кировская область', capital: 'Киров', district: 'Приволжский', lat: 58.6036, lon: 49.668},
  {id: 'nizhny-novgorod', name: 'Нижегородская область', capital: 'Нижний Новгород', district: 'Приволжский', lat: 56.3269, lon: 44.0059},
  {id: 'orenburg', name: 'Оренбургская область', capital: 'Оренбург', district: 'Приволжский', lat: 51.7682, lon: 55.097},
  {id: 'penza', name: 'Пензенская область', capital: 'Пенза', district: 'Приволжский', lat: 53.195, lon: 45.0183},
  {id: 'samara', name: 'Самарская область', capital: 'Самара', district: 'Приволжский', lat: 53.1959, lon: 50.1002},
  {id: 'saratov', name: 'Саратовская область', capital: 'Саратов', district: 'Приволжский', lat: 51.5336, lon: 46.0343},
  {id: 'ulyanovsk', name: 'Ульяновская область', capital: 'Ульяновск', district: 'Приволжский', lat: 54.3142, lon: 48.4031},

  // Уральский ФО (6)
  {id: 'kurgan', name: 'Курганская область', capital: 'Курган', district: 'Уральский', lat: 55.441, lon: 65.3411},
  {id: 'sverdlovsk', name: 'Свердловская область', capital: 'Екатеринбург', district: 'Уральский', lat: 56.8389, lon: 60.6057},
  {id: 'tyumen', name: 'Тюменская область', capital: 'Тюмень', district: 'Уральский', lat: 57.153, lon: 65.5343},
  {id: 'chelyabinsk', name: 'Челябинская область', capital: 'Челябинск', district: 'Уральский', lat: 55.1644, lon: 61.4368},
  {id: 'khmao', name: 'Ханты-Мансийский АО', capital: 'Ханты-Мансийск', district: 'Уральский', lat: 61.0032, lon: 69.0189},
  {id: 'yanao', name: 'Ямало-Ненецкий АО', capital: 'Салехард', district: 'Уральский', lat: 66.5299, lon: 66.6145},

  // Сибирский ФО (10)
  {id: 'altai-rep', name: 'Республика Алтай', capital: 'Горно-Алтайск', district: 'Сибирский', lat: 51.9578, lon: 85.9606},
  {id: 'tuva', name: 'Республика Тыва', capital: 'Кызыл', district: 'Сибирский', lat: 51.7191, lon: 94.4378},
  {id: 'khakassia', name: 'Республика Хакасия', capital: 'Абакан', district: 'Сибирский', lat: 53.7212, lon: 91.4424},
  {id: 'altai-krai', name: 'Алтайский край', capital: 'Барнаул', district: 'Сибирский', lat: 53.3548, lon: 83.7698},
  {id: 'krasnoyarsk', name: 'Красноярский край', capital: 'Красноярск', district: 'Сибирский', lat: 56.0153, lon: 92.8932},
  {id: 'irkutsk', name: 'Иркутская область', capital: 'Иркутск', district: 'Сибирский', lat: 52.2871, lon: 104.305},
  {id: 'kemerovo', name: 'Кемеровская область', capital: 'Кемерово', district: 'Сибирский', lat: 55.3547, lon: 86.0873},
  {id: 'novosibirsk', name: 'Новосибирская область', capital: 'Новосибирск', district: 'Сибирский', lat: 55.0084, lon: 82.9357},
  {id: 'omsk', name: 'Омская область', capital: 'Омск', district: 'Сибирский', lat: 54.9885, lon: 73.3242},
  {id: 'tomsk', name: 'Томская область', capital: 'Томск', district: 'Сибирский', lat: 56.4846, lon: 84.9476},

  // Дальневосточный ФО (11)
  {id: 'buryatia', name: 'Республика Бурятия', capital: 'Улан-Удэ', district: 'Дальневосточный', lat: 51.8335, lon: 107.5841},
  {id: 'sakha', name: 'Республика Саха (Якутия)', capital: 'Якутск', district: 'Дальневосточный', lat: 62.0355, lon: 129.6755},
  {id: 'zabaykalsky', name: 'Забайкальский край', capital: 'Чита', district: 'Дальневосточный', lat: 52.0515, lon: 113.4712},
  {id: 'kamchatka', name: 'Камчатский край', capital: 'Петропавловск-Камчатский', district: 'Дальневосточный', lat: 53.0245, lon: 158.6435},
  {id: 'primorsky', name: 'Приморский край', capital: 'Владивосток', district: 'Дальневосточный', lat: 43.1155, lon: 131.8855},
  {id: 'khabarovsk', name: 'Хабаровский край', capital: 'Хабаровск', district: 'Дальневосточный', lat: 48.4802, lon: 135.0719},
  {id: 'amur', name: 'Амурская область', capital: 'Благовещенск', district: 'Дальневосточный', lat: 50.2907, lon: 127.5272},
  {id: 'magadan', name: 'Магаданская область', capital: 'Магадан', district: 'Дальневосточный', lat: 59.5612, lon: 150.8301},
  {id: 'sakhalin', name: 'Сахалинская область', capital: 'Южно-Сахалинск', district: 'Дальневосточный', lat: 46.9591, lon: 142.7381},
  {id: 'jewish-ao', name: 'Еврейская АО', capital: 'Биробиджан', district: 'Дальневосточный', lat: 48.7928, lon: 132.9239},
  {id: 'chukotka', name: 'Чукотский АО', capital: 'Анадырь', district: 'Дальневосточный', lat: 64.7336, lon: 177.5089},
];

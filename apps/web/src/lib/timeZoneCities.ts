import type { Language } from '../i18n/languages.js';

// The main city of every time zone, shown before anyone tells where they are. Loaded only then, so
// it stays out of the first bundle. Generated once from Open-Meteo's geocoder: GeoNames ids,
// coordinates and names, with missing Ukrainian names added by hand.
// Time zone | id | latitude | longitude | country | English | Ukrainian | Russian
const CITIES = `
Africa/Abidjan|2293538|5.35444|-4.00167|CI|Abidjan|Абіджан|Абиджан
Africa/Accra|2306104|5.55602|-0.1969|GH|Accra|Аккра|Аккра
Africa/Addis_Ababa|344979|9.02497|38.74689|ET|Addis Ababa|Аддис-Абеба|Аддис-Абеба
Africa/Algiers|2507480|36.73225|3.08746|DZ|Algiers|Алжир|Алжир
Africa/Asmera|343300|15.33805|38.93184|ER|Asmara|Асмара|Асмэра
Africa/Bamako|2460596|12.60915|-7.97522|ML|Bamako|Бамако|Бамако
Africa/Bangui|2389853|4.36122|18.55496|CF|Bangui|Бангі|Банги
Africa/Banjul|2413876|13.45274|-16.57803|GM|Banjul|Банжул|Банжул
Africa/Bissau|2374775|11.86357|-15.59767|GW|Bissau|Бісау|Бисау
Africa/Blantyre|931755|-15.78499|35.00854|MW|Blantyre|Блантайр|Блантайр
Africa/Brazzaville|2260535|-4.26613|15.28318|CG|Brazzaville|Браззавіль|Браззавиль
Africa/Bujumbura|425378|-3.38193|29.36142|BI|Bujumbura|Бужумбура|Бужумбура
Africa/Cairo|360630|30.06263|31.24967|EG|Cairo|Каїр|Каир
Africa/Casablanca|2553604|33.58831|-7.61138|MA|Casablanca|Касабланка|Касабланка
Africa/Conakry|2422465|9.53795|-13.67729|GN|Conakry|Конакрі|Конакри
Africa/Dakar|2253354|14.6937|-17.44406|SN|Dakar|Дакар|Дакар
Africa/Dar_es_Salaam|160263|-6.82349|39.26951|TZ|Dar es Salaam|Дар-ес-Салам|Дар-эс-Салам
Africa/Djibouti|223817|11.58901|43.14503|DJ|Djibouti|Джибуті|Джибути
Africa/Douala|2232593|4.04827|9.70428|CM|Douala|Дуала|Дуала
Africa/El_Aaiun|2462881|27.1418|-13.18797|EH|Laayoune|Ель-Аюн|Эль-Аюн
Africa/Freetown|2409306|8.48714|-13.2356|SL|Freetown|Фрітаун|Фритаун
Africa/Gaborone|933773|-24.65451|25.90859|BW|Gaborone|Габороне|Габороне
Africa/Harare|890299|-17.82772|31.05337|ZW|Harare|Хараре|Хараре
Africa/Johannesburg|993800|-26.20227|28.04363|ZA|Johannesburg|Йоганнесбург|Йоханнесбург
Africa/Juba|373303|4.85165|31.58247|SS|Juba|Джуба|Джуба
Africa/Kampala|232422|0.31628|32.58219|UG|Kampala|Кампала|Кампала
Africa/Khartoum|379252|15.55177|32.53241|SD|Khartoum|Хартум|Хартум
Africa/Kigali|202061|-1.94995|30.05885|RW|Kigali|Кігалі|Кигали
Africa/Kinshasa|2314302|-4.32758|15.31357|CD|Kinshasa|Кіншаса|Киншаса
Africa/Lagos|2332459|6.45407|3.39467|NG|Lagos|Лагос|Лагос
Africa/Libreville|2399697|0.39241|9.45356|GA|Libreville|Лібревіль|Либревиль
Africa/Lome|2365267|6.12874|1.22154|TG|Lomé|Ломе|Ломе
Africa/Luanda|2240449|-8.83682|13.23432|AO|Luanda|Луанда|Луанда
Africa/Lubumbashi|922704|-11.66089|27.47938|CD|Lubumbashi|Лубумбаші|Лубумбаши
Africa/Lusaka|909137|-15.40669|28.28713|ZM|Lusaka|Лусака|Лусака
Africa/Malabo|2309527|3.75578|8.78166|GQ|Malabo|Малабо|Малабо
Africa/Maputo|1040652|-25.96553|32.58322|MZ|Maputo|Мапуту|Мапуту
Africa/Maseru|932505|-29.31667|27.48333|LS|Maseru|Масеру|Масеру
Africa/Mbabane|934985|-26.31667|31.13333|SZ|Mbabane|Мбабане|Мбабане
Africa/Mogadishu|53654|2.03711|45.34375|SO|Mogadishu|Могадішо|Могадишо
Africa/Monrovia|2274895|6.30054|-10.7969|LR|Monrovia|Монровія|Монровия
Africa/Nairobi|184745|-1.28333|36.81667|KE|Nairobi|Найробі|Найроби
Africa/Ndjamena|2427123|12.10672|15.0444|TD|N'Djamena|Нджамена|Нджамена
Africa/Niamey|2440485|13.51366|2.1098|NE|Niamey|Ніамей|Ниамей
Africa/Nouakchott|2377450|18.08581|-15.9785|MR|Nouakchott|Нуакшот|Нуакшот
Africa/Ouagadougou|2357048|12.36566|-1.53388|BF|Ouagadougou|Уагадугу|Уагадугу
Africa/Porto-Novo|2392087|6.49646|2.60359|BJ|Porto-Novo|Порто-Ново|Порто-Ново
Africa/Sao_Tome|2410763|0.33756|6.7299|ST|São Tomé|Сан-Томе|Сан-Томе
Africa/Tripoli|2210247|32.88743|13.18733|LY|Tripoli|Триполі|Триполи
Africa/Tunis|2464470|36.81897|10.16579|TN|Tunis|Туніс|Тунис
Africa/Windhoek|3352136|-22.55941|17.08323|NA|Windhoek|Віндгук|Виндхук
America/Anchorage|5879400|61.21806|-149.90028|US|Anchorage|Анкоридж|Анкоридж
America/Antigua|3576022|17.12096|-61.84329|AG|St John's|Сент-Джонс|Сент-Джонс
America/Araguaina|3407357|-7.19111|-48.20722|BR|Araguaína|Araguaína|Арагуаина
America/Argentina/La_Rioja|3848950|-29.41328|-66.85637|AR|La Rioja|Ла-Ріоха|Ла-Риоха
America/Argentina/Rio_Gallegos|3838859|-51.6253|-69.25229|AR|Río Gallegos|Ріо-Гальєгос|Рио-Гальегос
America/Argentina/Salta|3838233|-24.80645|-65.41999|AR|Salta|Сальта|Сальта
America/Argentina/San_Juan|3837213|-31.53726|-68.52568|AR|San Juan|Сан-Хуан|Сан-Хуан
America/Argentina/San_Luis|3837056|-33.2914|-66.32467|AR|San Luis|Сан-Луїс|Сан-Луис
America/Argentina/Tucuman|3836873|-26.81601|-65.21051|AR|San Miguel de Tucumán|Сан-Мігель-де-Тукуман|Сан-Мигель-де-Тукуман
America/Argentina/Ushuaia|3833367|-54.81084|-68.31591|AR|Ushuaia|Ушуая|Ушуая
America/Aruba|3577154|12.52398|-70.02703|AW|Oranjestad|Ораньєстад|Ораньестад
America/Asuncion|3439389|-25.28646|-57.647|PY|Asunción|Асунсьйон|Асунсьон
America/Bahia|3450554|-12.97563|-38.49096|BR|Salvador|Салвадор|Салвадор
America/Barbados|3374036|13.10732|-59.62021|BB|Bridgetown|Бриджтаун|Бриджтаун
America/Belem|3405870|-1.45583|-48.50444|BR|Belém|Белен|Белен
America/Belize|3582677|17.49952|-88.19756|BZ|Belize City|Беліз|Белиз
America/Boa_Vista|3664980|2.81972|-60.67333|BR|Boa Vista|Боавішта|Боа-Виста
America/Bogota|3688689|4.60971|-74.08175|CO|Bogotá|Богота|Богота
America/Boise|5586437|43.6135|-116.20345|US|Boise|Бойсе|Бойсе
America/Buenos_Aires|3435910|-34.61315|-58.37723|AR|Buenos Aires|Буенос-Айрес|Буэнос-Айрес
America/Campo_Grande|3467747|-20.44278|-54.64639|BR|Campo Grande|Кампу-Гранді|Кампу-Гранди
America/Cancun|3531673|21.17429|-86.84656|MX|Cancún|Канкун|Канкун
America/Caracas|3646738|10.48801|-66.87919|VE|Caracas|Каракас|Каракас
America/Catamarca|3837702|-28.46957|-65.78524|AR|Catamarca|Сан-Фернандо-дель-Вайє-де-Катамарка|Сан-Фернандо-дель-Валье-де-Катамарка
America/Cayenne|3382160|4.9381|-52.33455|GF|Cayenne|Каєнна|Кайенна
America/Cayman|3580661|19.2866|-81.37436|KY|George Town|Джорджтаун|Джорджтаун
America/Chicago|4887398|41.85003|-87.65005|US|Chicago|Чикаго|Чикаго
America/Chihuahua|4014338|28.63528|-106.08889|MX|Chihuahua City|Чіуауа|Чиуауа
America/Ciudad_Juarez|4013708|31.72024|-106.46084|MX|Ciudad Juárez|Сьюдад-Хуарес|Сьюдад-Хуарес
America/Cordoba|3860259|-31.40648|-64.18853|AR|Córdoba|Кордова|Кордова
America/Costa_Rica|3621849|9.93388|-84.08489|CR|San José|Сан-Хосе|Сан-Хосе
America/Coyhaique|3894426|-45.57524|-72.06619|CL|Coyhaique|Coyhaique|Койайке
America/Creston|5932311|49.09987|-116.50211|CA|Creston|Creston|Creston
America/Cuiaba|3465038|-15.59611|-56.09667|BR|Cuiabá|Куяба|Куяба
America/Curacao|3513090|12.12246|-68.88641|CW|Willemstad|Віллемстад|Виллемстад
America/Dawson_Creek|5935804|55.75984|-120.2403|CA|Dawson Creek|Dawson Creek|Досон-Крик
America/Denver|5419384|39.73915|-104.9847|US|Denver|Денвер|Денвер
America/Detroit|4990729|42.33143|-83.04575|US|Detroit|Детройт|Детройт
America/Dominica|3575635|15.30174|-61.38808|DM|Roseau|Розо|Розо
America/Edmonton|5946768|53.55014|-113.46871|CA|Edmonton|Едмонтон|Эдмонтон
America/Eirunepe|3664321|-6.66028|-69.87361|BR|Eirunepé|Eirunepé|Eirunepé
America/El_Salvador|3583361|13.68935|-89.18718|SV|San Salvador|Сан-Сальвадор|Сан-Сальвадор
America/Fortaleza|3399415|-3.71722|-38.54306|BR|Fortaleza|Форталеза|Форталеза
America/Glace_Bay|5961564|46.19695|-59.95698|CA|Glace Bay|Glace Bay|Glace Bay
America/Godthab|3421319|64.18347|-51.72157|GL|Nuuk|Нуук|Нуук
America/Grenada|3579925|12.05288|-61.75226|GD|St. George's|Сент-Джорджес|Сент-Джоржес
America/Guadeloupe|3578599|16.23638|-61.53459|GP|Pointe-à-Pitre|Пуент-а-Пітр|Пуэнт-а-Питр
America/Guatemala|3598132|14.64072|-90.51327|GT|Guatemala City|Гватемала|Гватемала
America/Guayaquil|3657509|-2.19616|-79.88621|EC|Guayaquil|Ґуаякіль|Гуаякиль
America/Guyana|3378644|6.80448|-58.15527|GY|Georgetown|Джорджтаун|Джорджтаун
America/Halifax|6324729|44.64269|-63.57688|CA|Halifax|Галіфакс|Галифакс
America/Havana|3553478|23.13302|-82.38304|CU|Havana|Гавана|Гавана
America/Hermosillo|4004898|29.08874|-110.96677|MX|Hermosillo|Ермосійо|Эрмосильо
America/Indiana/Tell_City|4265717|37.95144|-86.76777|US|Tell City|Tell City|Телл-Сити
America/Indianapolis|4259418|39.76838|-86.15804|US|Indianapolis|Індіанаполіс|Индианаполис
America/Iqaluit|5983720|63.74697|-68.51727|CA|Iqaluit|Ікалуїт|Икалуит
America/Jamaica|3489854|17.99702|-76.79358|JM|Kingston|Кінгстон|Кингстон
America/Jujuy|3836564|-24.1928|-65.29342|AR|San Salvador de Jujuy|Сан-Сальвадор-де-Жужуй|Сан Сальвадор де Жужуй
America/Juneau|5554072|58.30194|-134.41972|US|Juneau|Джуно|Джуно
America/Kentucky/Monticello|4301224|36.82979|-84.84911|US|Monticello|Monticello|Монтиселло
America/Kralendijk|3513563|12.15|-68.26667|BQ|Kralendijk|Kralendijk|Кралендейк
America/La_Paz|3911925|-16.5|-68.15|BO|La Paz|Ла-Пас|Ла-Пас
America/Lima|3936456|-12.04318|-77.02824|PE|Lima|Ліма|Лима
America/Los_Angeles|5368361|34.05223|-118.24368|US|Los Angeles|Лос-Анджелес|Лос-Анджелес
America/Louisville|4299276|38.25424|-85.75941|US|Louisville|Луїсвілл|Луисвилл
America/Maceio|3395981|-9.66583|-35.73528|BR|Maceió|Масейо|Масейо
America/Managua|3617763|12.13282|-86.2504|NI|Managua|Манагуа|Манагуа
America/Manaus|3663517|-3.10194|-60.025|BR|Manaus|Манаус|Манаус
America/Marigot|3578851|18.06819|-63.08302|MF|Marigot|Маріго|Мариго
America/Martinique|3570675|14.60365|-61.07418|MQ|Fort-de-France|Фор-де-Франс|Форт-де-Франс
America/Mazatlan|3996322|23.22163|-106.41885|MX|Mazatlán|Масатлан|Масатлан
America/Mendoza|3844421|-32.88946|-68.84582|AR|Mendoza|Мендоса|Мендоса
America/Menominee|5001669|45.10776|-87.61427|US|Menominee|Menominee|Меномини
America/Merida|3523349|20.967|-89.62318|MX|Mérida|Меріда|Мерида
America/Mexico_City|3530597|19.42847|-99.12766|MX|Mexico City|Мехіко|Мехико
America/Moncton|6076211|46.09454|-64.7965|CA|Moncton|Монктон|Монктон
America/Monterrey|3995465|25.68435|-100.31721|MX|Monterrey|Монтеррей|Монтеррей
America/Montevideo|3441575|-34.90328|-56.18816|UY|Montevideo|Монтевідео|Монтевидео
America/Nassau|3571824|25.05823|-77.34306|BS|Nassau|Нассау|Нассау
America/New_York|5128581|40.71427|-74.00597|US|New York|Нью-Йорк|Нью-Йорк
America/Ojinaga|3994469|29.56689|-104.54487|MX|Ojinaga|Ojinaga|Охинага
America/Panama|3703443|8.9936|-79.51973|PA|Panama City|Панама|Панама
America/Paramaribo|3383330|5.86638|-55.16682|SR|Paramaribo|Парамарібо|Парамарибо
America/Phoenix|5308655|33.44838|-112.07404|US|Phoenix|Фінікс|Финикс
America/Port-au-Prince|3718426|18.54349|-72.33881|HT|Port-au-Prince|Порт-о-Пренс|Порт-о-Пренс
America/Port_of_Spain|3573890|10.66668|-61.51889|TT|Port of Spain|Порт-оф-Спейн|Порт-оф-Спейн
America/Porto_Velho|3662762|-8.76194|-63.90389|BR|Porto Velho|Порту-Велью|Порту-Велью
America/Puerto_Rico|4568127|18.46633|-66.10572|PR|San Juan|Сан-Хуан|Сан-Хуан
America/Punta_Arenas|3874787|-53.16282|-70.90922|CL|Punta Arenas|Пунта-Аренас|Пунта Аренас
America/Recife|3390760|-8.05389|-34.88111|BR|Recife|Ресіфі|Ресифи
America/Regina|6119109|50.45008|-104.6178|CA|Regina|Реджайна|Реджайна
America/Rio_Branco|3662574|-9.97472|-67.81|BR|Rio Branco|Ріу-Бранку|Риу-Бранку
America/Santarem|3389353|-2.44306|-54.70833|BR|Santarém|Santarém|Сантарен
America/Santiago|3871336|-33.45694|-70.64827|CL|Santiago|Сантьяго|Сантьяго
America/Santo_Domingo|3492908|18.47186|-69.89232|DO|Santo Domingo|Санто-Домінго|Санто-Доминго
America/Sao_Paulo|3448439|-23.5475|-46.63611|BR|São Paulo|Сан-Паулу|Сан-Паулу
America/Sitka|5557293|57.05315|-135.33089|US|Sitka|Ситка|Ситка
America/St_Johns|6324733|47.56494|-52.70931|CA|St. John's|Сент-Джонс|Сент-Джонс
America/St_Kitts|3575551|17.2955|-62.72499|KN|Basseterre|Бастер|Бастер
America/St_Lucia|3576812|13.9957|-61.00614|LC|Castries|Кастрі|Кастри
America/St_Thomas|4795467|18.3419|-64.9307|VI|Charlotte Amalie|Шарлотта-Амалія|Шарлота Амалия
America/St_Vincent|3577887|13.15527|-61.22742|VC|Kingstown|Кінгстаун|Кингстаун
America/Swift_Current|6160603|50.28337|-107.80135|CA|Swift Current|Свіфт-Каррент|Суифт-Каррент
America/Tegucigalpa|3600949|14.0818|-87.20681|HN|Tegucigalpa|Тегусігальпа|Тегусигальпа
America/Tijuana|3981609|32.5027|-117.00371|MX|Tijuana|Тіхуана|Тихуана
America/Toronto|6167865|43.65333|-79.38389|CA|Toronto|Торонто|Торонто
America/Vancouver|6173331|49.24966|-123.11934|CA|Vancouver|Ванкувер|Ванкувер
America/Whitehorse|6180550|60.71611|-135.05376|CA|Whitehorse|Вайтхорс|Уайтхорс
America/Winnipeg|6183235|49.8844|-97.14704|CA|Winnipeg|Вінніпег|Виннипег
Asia/Aden|415189|12.77957|45.03852|YE|Aden|Аден|Аден
Asia/Almaty|1526384|43.25249|76.9115|KZ|Almaty|Алмати|Алматы
Asia/Amman|250441|31.95522|35.94503|JO|Amman|Амман|Амман
Asia/Anadyr|2127202|64.73424|177.5103|RU|Anadyr|Анадир|Анадырь
Asia/Aqtau|610612|43.66105|51.17392|KZ|Aktau|Актау|Актау
Asia/Aqtobe|610611|50.27969|57.20718|KZ|Aktobe|Актобе|Актобе
Asia/Ashgabat|162183|37.95|58.38333|TM|Ashgabat|Ашгабат|Ашхабад
Asia/Atyrau|610529|47.1048|51.88427|KZ|Atyrau|Атирау|Атырау
Asia/Baghdad|98182|33.34058|44.40088|IQ|Baghdad|Багдад|Багдад
Asia/Bahrain|290340|26.22787|50.58565|BH|Manama|Манама|Манама
Asia/Baku|587084|40.37767|49.89201|AZ|Baku|Баку|Баку
Asia/Bangkok|1609350|13.75398|100.50144|TH|Bangkok|Бангкок|Бангкок
Asia/Barnaul|1510853|53.36199|83.72786|RU|Barnaul|Барнаул|Барнаул
Asia/Beirut|276781|33.89332|35.50157|LB|Beirut|Бейрут|Бейрут
Asia/Bishkek|1528675|42.87|74.59|KG|Bishkek|Бішкек|Бишкек
Asia/Brunei|1820906|4.89035|114.94006|BN|Bandar Seri Begawan|Бандар-Сері-Бегаван|Бандар-Сери-Бегаван
Asia/Calcutta|1261481|28.62137|77.2148|IN|New Delhi|Нью-Делі|Нью-Дели
Asia/Chita|2025339|52.04311|113.49171|RU|Chita|Чита|Чита
Asia/Colombo|1248991|6.93548|79.84868|LK|Colombo|Коломбо|Коломбо
Asia/Damascus|170654|33.5102|36.29128|SY|Damascus|Дамаск|Дамаск
Asia/Dhaka|1185241|23.7104|90.40744|BD|Dhaka|Дакка|Дакка
Asia/Dili|1645457|-8.55861|125.57361|TL|Dili|Ділі|Дили
Asia/Dubai|292223|25.07725|55.30927|AE|Dubai|Дубай|Дубай
Asia/Dushanbe|1221874|38.53575|68.77905|TJ|Dushanbe|Душанбе|Душанбе
Asia/Famagusta|146617|35.12489|33.94135|CY|Famagusta|Фамагуста|Фамагуста
Asia/Gaza|281133|31.50161|34.46672|PS|Gaza|Газа|Газа
Asia/Hebron|285066|31.52935|35.0938|PS|Hebron|Хеврон|Хеврон
Asia/Hong_Kong|1819729|22.27832|114.17469|HK|Hong Kong|Гонконг|Гонконг
Asia/Irkutsk|2023469|52.29566|104.29076|RU|Irkutsk|Іркутськ|Иркутск
Asia/Jakarta|1642911|-6.21462|106.84513|ID|Jakarta|Джакарта|Джакарта
Asia/Jayapura|2082600|-2.53371|140.71812|ID|Jayapura|Порт-Нумбай|Джаяпура
Asia/Jerusalem|281184|31.76904|35.21633|IL|Jerusalem|Єрусалим|Иерусалим
Asia/Kabul|1138958|34.52813|69.17233|AF|Kabul|Кабул|Кабул
Asia/Kamchatka|2122104|53.06393|158.6275|RU|Petropavlovsk-Kamchatskiy|Петропавловськ-Камчатський|Петропавловск-Камчатский
Asia/Karachi|1174872|24.8608|67.0104|PK|Karachi|Карачі|Карачи
Asia/Katmandu|1283240|27.70169|85.3206|NP|Kathmandu|Катманду|Катманду
Asia/Krasnoyarsk|1502026|56.03742|92.93136|RU|Krasnoyarsk|Красноярськ|Красноярск
Asia/Kuala_Lumpur|1735161|3.1412|101.68653|MY|Kuala Lumpur|Куала-Лумпур|Куала-Лумпур
Asia/Kuching|1735634|1.55|110.33333|MY|Kuching|Кучинг|Кучинг
Asia/Kuwait|285787|29.367|47.97429|KW|Kuwait City|Ель-Кувейт|Эль-Кувейт
Asia/Macau|1821274|22.20056|113.54611|MO|Macao|Макао|Макао
Asia/Magadan|2123628|59.56274|150.80211|RU|Magadan|Магадан|Магадан
Asia/Makassar|1622786|-5.14861|119.43194|ID|Makassar|Макасар|Макассар
Asia/Manila|1701668|14.6042|120.9822|PH|Manila|Маніла|Манила
Asia/Muscat|287286|23.58413|58.40778|OM|Muscat|Маскат|Маскат
Asia/Nicosia|146268|35.17284|33.35397|CY|Nicosia|Нікосія|Никосия
Asia/Novokuznetsk|1496990|53.75752|87.13599|RU|Novokuznetsk|Новокузнецьк|Новокузнецк
Asia/Novosibirsk|1496747|55.02259|82.93175|RU|Novosibirsk|Новосибірськ|Новосибирск
Asia/Omsk|1496153|54.99244|73.36859|RU|Omsk|Омськ|Омск
Asia/Oral|608668|51.24601|51.42558|KZ|Oral|Уральськ|Уральск
Asia/Phnom_Penh|1821306|11.56245|104.91601|KH|Phnom Penh|Пномпень|Пномпень
Asia/Pontianak|1630789|-0.03194|109.325|ID|Pontianak|Понтіанак|Понтианак
Asia/Pyongyang|1871859|39.03385|125.75432|KP|Pyongyang|Пхеньян|Пхеньян
Asia/Qatar|290030|25.28545|51.53096|QA|Doha|Доха|Доха
Asia/Qostanay|1519928|53.21435|63.62463|KZ|Kostanay|Костанай|Костанай
Asia/Qyzylorda|1519922|44.85278|65.50917|KZ|Kyzylorda|Кизилорда|Кызылорда
Asia/Rangoon|1298824|16.80528|96.15611|MM|Yangon|Янгон|Янгон
Asia/Riyadh|108410|24.68773|46.72185|SA|Riyadh|Ер-Ріяд|Эр-Рияд
Asia/Saigon|1566083|10.82302|106.62965|VN|Ho Chi Minh City|Хошимін|Хошимин
Asia/Sakhalin|2119441|46.9543|142.7356|RU|Yuzhno-Sakhalinsk|Южно-Сахалінськ|Южно-Сахалинск
Asia/Samarkand|1216265|39.65456|66.96445|UZ|Samarkand|Самарканд|Самарканд
Asia/Seoul|1835848|37.566|126.9784|KR|Seoul|Сеул|Сеул
Asia/Shanghai|1796236|31.22222|121.45806|CN|Shanghai|Шанхай|Шанхай
Asia/Singapore|1880252|1.28967|103.85007|SG|Singapore|Сінгапур|Сингапур
Asia/Taipei|1668341|25.05306|121.52639|TW|Taipei|Тайбей|Тайбэй
Asia/Tashkent|1512569|41.26465|69.21627|UZ|Tashkent|Ташкент|Ташкент
Asia/Tbilisi|611717|41.69143|44.83412|GE|Tbilisi|Тбілісі|Тбилиси
Asia/Tehran|112931|35.69439|51.42151|IR|Tehran|Тегеран|Тегеран
Asia/Thimphu|1252416|27.46609|89.64191|BT|Thimphu|Тхімпху|Тхимпху
Asia/Tokyo|1850147|35.6895|139.69171|JP|Tokyo|Токіо|Токио
Asia/Tomsk|1489425|56.50049|84.98216|RU|Tomsk|Томськ|Томск
Asia/Ulaanbaatar|2028462|47.90771|106.88324|MN|Ulaanbaatar|Улан-Батор|Улан-Батор
Asia/Urumqi|1529102|43.80096|87.60046|CN|Ürümqi|Урумчі|Урумчи
Asia/Vientiane|1651944|17.96667|102.6|LA|Vientiane|Вєнтьян|Вьентьян
Asia/Vladivostok|2013348|43.10562|131.87354|RU|Vladivostok|Владивосток|Владивосток
Asia/Yakutsk|2013159|62.03114|129.72289|RU|Yakutsk|Якутськ|Якутск
Asia/Yekaterinburg|1486209|56.85733|60.61529|RU|Yekaterinburg|Єкатеринбург|Екатеринбург
Asia/Yerevan|616052|40.17765|44.5126|AM|Yerevan|Єреван|Ереван
Atlantic/Azores|6941014|37.73952|-25.66874|PT|Ponta Delgada|Понта-Делгада|Понта-Делгада
Atlantic/Bermuda|3573197|32.2949|-64.78303|BM|Hamilton|Гамільтон|Гамильтон
Atlantic/Canary|2515270|28.10178|-15.41573|ES|Las Palmas de Gran Canaria|Лас-Пальмас-де-Гран-Канарія|Лас-Пальмас-де-Гран-Канария
Atlantic/Cape_Verde|3374333|14.93152|-23.51254|CV|Praia|Прая|Прая
Atlantic/Faeroe|2611396|62.00973|-6.77164|FO|Tórshavn|Торсгавн|Торсхавн
Atlantic/Madeira|2267827|32.66568|-16.92547|PT|Funchal|Фуншал|Фуншал
Atlantic/Reykjavik|3413829|64.13548|-21.89541|IS|Reykjavik|Рейк’явік|Рейкьявик
Australia/Adelaide|2078025|-34.92866|138.59863|AU|Adelaide|Аделаїда|Аделаида
Australia/Brisbane|2174003|-27.46794|153.02809|AU|Brisbane|Брисбен|Брисбен
Australia/Broken_Hill|2173911|-31.9652|141.4512|AU|Broken Hill|Брокен-Гілл|Брокен-Хилл
Australia/Darwin|2073124|-12.46113|130.84184|AU|Darwin|Дарвін|Дарвин
Australia/Hobart|2163355|-42.87936|147.3294|AU|Hobart|Гобарт|Хобарт
Australia/Melbourne|2158177|-37.814|144.96332|AU|Melbourne|Мельбурн|Мельбурн
Australia/Perth|2063523|-31.95224|115.8614|AU|Perth|Перт|Перт
Australia/Sydney|2147714|-33.86785|151.20732|AU|Sydney|Сідней|Сидней
Europe/Amsterdam|2759794|52.37403|4.88969|NL|Amsterdam|Амстердам|Амстердам
Europe/Andorra|3041563|42.50779|1.52109|AD|Andorra la Vella|Андорра-ла-Велья|Андорра-ла-Велья
Europe/Astrakhan|580497|46.34968|48.04076|RU|Astrakhan|Астрахань|Астрахань
Europe/Athens|264371|37.98376|23.72784|GR|Athens|Афіни|Афины
Europe/Belgrade|792680|44.80401|20.46513|RS|Belgrade|Белград|Белград
Europe/Berlin|2950159|52.52437|13.41053|DE|Berlin|Берлін|Берлин
Europe/Bratislava|3060972|48.14816|17.10674|SK|Bratislava|Братіслава|Братислава
Europe/Brussels|2800866|50.85045|4.34878|BE|Brussels|Брюсель|Брюссель
Europe/Bucharest|683506|44.43225|26.10626|RO|Bucharest|Бухарест|Бухарест
Europe/Budapest|3054643|47.49835|19.04045|HU|Budapest|Будапешт|Будапешт
Europe/Chisinau|618426|47.00902|28.85938|MD|Chișinău|Кишинів|Кишинёв
Europe/Copenhagen|2618425|55.67594|12.56553|DK|Copenhagen|Копенгаген|Копенгаген
Europe/Dublin|2964574|53.33306|-6.24889|IE|Dublin|Дублін|Дублин
Europe/Gibraltar|2411585|36.14474|-5.35257|GI|Gibraltar|Ґібралтар|Гибралтар
Europe/Guernsey|3042287|49.45981|-2.53527|GG|St Peter Port|Сент-Пітер-Порт|Сент-Питер-Порт
Europe/Helsinki|658225|60.16952|24.93545|FI|Helsinki|Гельсінкі|Хельсинки
Europe/Isle_of_Man|3042237|54.15|-4.48333|IM|Douglas|Дуглас|Дуглас
Europe/Istanbul|745044|41.01384|28.94966|TR|Istanbul|Стамбул|Стамбул
Europe/Jersey|3042091|49.18804|-2.10491|JE|Saint Helier|Сент-Гелієр|Сент-Хельер
Europe/Kaliningrad|554234|54.70639|20.51102|RU|Kaliningrad|Калінінград|Калининград
Europe/Kiev|703448|50.45466|30.5238|UA|Kyiv|Київ|Киев
Europe/Kirov|548408|58.59809|49.65783|RU|Kirov|Кіров|Киров
Europe/Lisbon|2267057|38.72509|-9.1498|PT|Lisbon|Лісабон|Лиссабон
Europe/Ljubljana|3196359|46.05108|14.50513|SI|Ljubljana|Любляна|Любляна
Europe/London|2643743|51.50853|-0.12574|GB|London|Лондон|Лондон
Europe/Luxembourg|2960316|49.60982|6.13268|LU|Luxembourg|Люксембург|Люксембург
Europe/Madrid|3117735|40.4165|-3.70256|ES|Madrid|Мадрид|Мадрид
Europe/Malta|2562305|35.89968|14.5148|MT|Valletta|Валлетта|Валлетта
Europe/Mariehamn|3041732|60.09726|19.93481|AX|Mariehamn|Марієгамн|Мариехамн
Europe/Minsk|625144|53.90019|27.56653|BY|Minsk|Мінськ|Минск
Europe/Monaco|2993458|43.73718|7.42145|MC|Monaco|Монако|Монако
Europe/Moscow|524901|55.75204|37.61781|RU|Moscow|Москва|Москва
Europe/Oslo|3143244|59.91273|10.74609|NO|Oslo|Осло|Осло
Europe/Paris|2988507|48.85341|2.3488|FR|Paris|Париж|Париж
Europe/Podgorica|3193044|42.44124|19.26309|ME|Podgorica|Подгориця|Подгорица
Europe/Prague|3067696|50.08804|14.42076|CZ|Prague|Прага|Прага
Europe/Riga|456172|56.946|24.10589|LV|Riga|Рига|Рига
Europe/Rome|3169070|41.89193|12.51133|IT|Rome|Рим|Рим
Europe/Samara|499099|53.20767|50.13553|RU|Samara|Самара|Самара
Europe/Sarajevo|3191281|43.84864|18.35644|BA|Sarajevo|Сараєво|Сараево
Europe/Saratov|498677|51.54048|45.9901|RU|Saratov|Саратов|Саратов
Europe/Simferopol|693805|44.95719|34.11079|UA|Simferopol|Сімферополь|Симферополь
Europe/Skopje|785842|41.99646|21.43141|MK|Skopje|Скоп'є|Скопье
Europe/Sofia|727011|42.69751|23.32415|BG|Sofia|Софія|София
Europe/Stockholm|2673730|59.32938|18.06871|SE|Stockholm|Стокгольм|Стокгольм
Europe/Tallinn|588409|59.43696|24.75353|EE|Tallinn|Таллінн|Таллин
Europe/Tirane|3183875|41.32744|19.81866|AL|Tirana|Тирана|Тирана
Europe/Ulyanovsk|479123|54.32824|48.38657|RU|Ulyanovsk|Ульяновськ|Ульяновск
Europe/Vaduz|3042030|47.14151|9.52154|LI|Vaduz|Вадуц|Вадуц
Europe/Vienna|2761369|48.20849|16.37208|AT|Vienna|Відень|Вена
Europe/Vilnius|593116|54.68916|25.2798|LT|Vilnius|Вільнюс|Вильнюс
Europe/Volgograd|472757|48.71378|44.4976|RU|Volgograd|Волгоград|Волгоград
Europe/Warsaw|756135|52.22977|21.01178|PL|Warsaw|Варшава|Варшава
Europe/Zagreb|3186886|45.81444|15.97798|HR|Zagreb|Загреб|Загреб
Europe/Zurich|2657896|47.36667|8.55|CH|Zurich|Цюрих|Цюрих
Indian/Antananarivo|1070940|-18.91368|47.53613|MG|Antananarivo|Антананаріву|Антананариву
Indian/Comoro|921772|-11.70216|43.25506|KM|Moroni|Мороні|Морони
Indian/Mahe|241131|-4.62001|55.45501|SC|Victoria|Вікторія|Виктория
Indian/Maldives|1282027|4.17521|73.50916|MV|Malé|Мале|Мале
Indian/Mauritius|934154|-20.16194|57.49889|MU|Port Louis|Порт-Луї|Порт-Луи
Indian/Mayotte|921815|-12.78234|45.22878|YT|Mamoudzou|Мамудзу|Мамудзу
Indian/Reunion|935264|-20.88231|55.4504|RE|Saint-Denis|Сен-Дені|Сен-Дени
Pacific/Apia|4035413|-13.83333|-171.76666|WS|Apia|Апіа|Апиа
Pacific/Auckland|2193733|-36.84853|174.76349|NZ|Auckland|Окленд|Окленд
Pacific/Efate|2135171|-17.73648|168.31366|VU|Port Vila|Порт-Віла|Порт-Вила
Pacific/Fiji|2198148|-18.13683|178.42531|FJ|Suva|Сува|Сува
Pacific/Funafuti|2110394|-8.52425|179.19417|TV|Funafuti|Funafuti|Funafuti
Pacific/Guadalcanal|2108502|-9.43333|159.95|SB|Honiara|Хоніара|Хониара
Pacific/Guam|4044012|13.47567|144.74886|GU|Hagåtña|Хагатна|Хагатна
Pacific/Honolulu|5856195|21.30694|-157.85834|US|Honolulu|Гонолулу|Гонолулу
Pacific/Majuro|2113779|7.08971|171.38026|MH|Majuro|Маджуро|Маджуро
Pacific/Noumea|2139521|-22.27407|166.44884|NC|Noumea|Нумеа|Нумеа
Pacific/Pago_Pago|5881576|-14.27806|-170.7025|AS|Pago Pago|Паго-Паго|Пагопаго
Pacific/Palau|1559446|7.33978|134.47327|PW|Koror|Корор|Корор
Pacific/Port_Moresby|2088122|-9.47723|147.1509|PG|Port Moresby|Порт-Морсбі|Порт-Морсби
Pacific/Saipan|7828758|15.21233|145.7545|MP|Saipan|Сайпан|Сайпан
Pacific/Tahiti|4033936|-17.5347|-149.56844|PF|Papeete|Папеете|Папеэте
Pacific/Tarawa|2110257|1.3278|172.97696|KI|Tarawa|Тарава|Южная Тарава
Pacific/Tongatapu|4032402|-21.13683|-175.20114|TO|Nuku'alofa|Нукуалофа|Нукуалофа
`;

/** Other names of these zones, and small zones that share the city of a bigger neighbour. */
const SAME_CITY: Record<string, string> = {
  'Africa/Asmera': 'Africa/Asmara',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'America/Catamarca': 'America/Argentina/Catamarca',
  'America/Cordoba': 'America/Argentina/Cordoba',
  'America/Jujuy': 'America/Argentina/Jujuy',
  'America/Mendoza': 'America/Argentina/Mendoza',
  'America/Godthab': 'America/Nuuk America/Scoresbysund America/Danmarkshavn',
  'America/Indianapolis':
    'America/Indiana/Indianapolis America/Indiana/Marengo America/Indiana/Petersburg America/Indiana/Vevay America/Indiana/Vincennes America/Indiana/Winamac',
  'America/Louisville': 'America/Kentucky/Louisville',
  'America/Chicago':
    'America/Indiana/Knox America/North_Dakota/Beulah America/North_Dakota/Center America/North_Dakota/New_Salem',
  'America/Anchorage': 'America/Adak America/Metlakatla America/Nome America/Yakutat',
  'America/Edmonton': 'America/Cambridge_Bay America/Inuvik America/Yellowknife',
  'America/Whitehorse': 'America/Dawson',
  'America/Vancouver': 'America/Fort_Nelson',
  'America/Winnipeg': 'America/Rankin_Inlet America/Resolute',
  'America/Halifax': 'America/Goose_Bay America/Thule America/Blanc-Sablon',
  'America/Toronto': 'America/Atikokan America/Coral_Harbour',
  'America/Mexico_City': 'America/Bahia_Banderas',
  'America/Monterrey': 'America/Matamoros',
  'America/Recife': 'America/Noronha',
  'America/Marigot': 'America/Lower_Princes America/St_Barthelemy',
  'America/St_Thomas': 'America/Tortola',
  'America/Santiago': 'Pacific/Easter',
  'America/Guayaquil': 'Pacific/Galapagos',
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Ulaanbaatar': 'Asia/Hovd Asia/Choibalsan',
  'Asia/Yakutsk': 'Asia/Khandyga',
  'Asia/Vladivostok': 'Asia/Ust-Nera',
  'Asia/Magadan': 'Asia/Srednekolymsk',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'Australia/Sydney': 'Australia/Lord_Howe',
  'Australia/Brisbane': 'Australia/Lindeman',
  'Australia/Perth': 'Australia/Eucla',
  'Europe/Kiev': 'Europe/Kyiv Europe/Uzhgorod Europe/Zaporozhye',
  'Europe/Tirane': 'Europe/Tirana',
  'Europe/Rome': 'Europe/San_Marino Europe/Vatican',
  'Europe/Zurich': 'Europe/Busingen',
  'Europe/Madrid': 'Africa/Ceuta',
  'Pacific/Auckland': 'Pacific/Chatham'
};

export interface TimeZoneCity {
  id: number;
  latitude: number;
  longitude: number;
  /** ISO code. */
  country: string;
  names: Record<Language, string>;
}

/** For api/_cityWeather.ts. */
export function timeZoneCityIds(): number[] {
  return CITIES.trim()
    .split('\n')
    .map(line => Number(line.split('|')[1]));
}

export function cityOfTimeZone(timeZone: string): TimeZoneCity | undefined {
  const [listed = timeZone] =
    Object.entries(SAME_CITY).find(([, others]) => others.split(' ').includes(timeZone)) ?? [];
  const line = CITIES.split('\n').find(entry => entry.startsWith(`${listed}|`));
  if (!line) return undefined;
  const [, id, latitude, longitude, country = '', en = '', uk = '', ru = ''] = line.split('|');
  return {
    id: Number(id),
    latitude: Number(latitude),
    longitude: Number(longitude),
    country,
    names: { en, uk, ru }
  };
}

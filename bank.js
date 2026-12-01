// 꼬마 왕관 원정대 — 6학년 영어 7~12단원 문제 은행 (서버 전용: 정답은 학생 기기로 보내지 않음)
// 형식
//  words : [영어, 뜻]
//  blank : [빈칸 문장, 정답, [오답, 오답], 뜻]
//  talk  : [묻는 말, 알맞은 대답, [오답, 오답], 뜻]
//  order : [문장, 뜻]
//  read  : {p: 지문, q: 질문, a: 정답, w: [오답, 오답]}
//  code  : 공동 암호 {a: 정답, ko, w: [오답 3], clues: [단서...]}  (팀원마다 다른 단서를 보여 줌)
'use strict';

const UNITS = {
  7: {
    t: 'What Season Do You Like?', ko: '계절과 이유 말하기',
    words: [['season', '계절'], ['spring', '봄'], ['summer', '여름'], ['fall', '가을'], ['winter', '겨울'],
      ['because', '왜냐하면, ~ 때문에'], ['beautiful', '아름다운'], ['bright', '밝은'], ['build', '짓다, 만들다'],
      ['colorful', '다채로운'], ['delicious', '맛있는'], ['leaf', '나뭇잎'], ['snowman', '눈사람'], ['store', '가게'],
      ['warm', '따뜻한'], ['hot', '더운'], ['cold', '추운'], ['beach', '해변'], ['race', '경주'], ['inside', '안으로']],
    blank: [
      ['I like winter ___ I can go skiing.', 'because', ['but', 'so'], '스키를 탈 수 있어서 겨울을 좋아해.'],
      ['I like fall because I can see colorful ___.', 'leaves', ['snowman', 'beach'], '알록달록한 잎을 볼 수 있어서 가을을 좋아해.'],
      ['I like winter because I can build a ___.', 'snowman', ['leaves', 'beach'], '눈사람을 만들 수 있어서 겨울을 좋아해.'],
      ['I like summer because I can swim at the ___.', 'beach', ['snowman', 'leaves'], '해변에서 수영할 수 있어서 여름을 좋아해.'],
      ['What season do you ___?', 'like', ['likes', 'liking'], '어떤 계절을 좋아하니?'],
      ['What ___ do you like?', 'season', ['seasons', 'sunny'], '어떤 계절을 좋아하니?'],
      ['The sun is ___.', 'bright', ['cold', 'snowman'], '햇볕이 밝아.'],
      ['I like spring because it\'s nice and ___.', 'warm', ['cold', 'snowy'], '날씨가 좋고 따뜻해서 봄을 좋아해.']],
    talk: [
      ['What season do you like?', 'I like winter because I can go skiing.', ['It\'s on the third floor.', 'I\'m faster than you.'], '어떤 계절을 좋아하니?'],
      ['Do you like summer?', 'No, I don\'t. It\'s too hot.', ['No, it isn\'t.', 'It\'s next to the bank.'], '여름 좋아하니?'],
      ['Why do you like fall?', 'Because I can see colorful leaves.', ['Because I can build a snowman.', 'It\'s sour.'], '왜 가을을 좋아하니?'],
      ['Why do you like spring?', 'Because it\'s nice and warm.', ['Because it\'s too hot.', 'Take Bus Number 3.'], '왜 봄을 좋아하니?'],
      ['Can I go there, Mom?', 'Sure, you can.', ['It\'s spicy.', 'I like spring.'], '엄마, 저기 가도 돼요?'],
      ['I like fall. How about you?', 'I like summer.', ['I\'m fine.', 'Here you are.'], '나는 가을이 좋아. 너는?']],
    order: [
      ['What season do you like?', '어떤 계절을 좋아하니?'],
      ['I like spring because it\'s nice and warm.', '날씨가 좋고 따뜻해서 봄을 좋아해.'],
      ['I like winter because I can build a snowman.', '눈사람을 만들 수 있어서 겨울을 좋아해.'],
      ['I like summer because I can swim at the beach.', '해변에서 수영할 수 있어서 여름을 좋아해.'],
      ['I like fall because I can see colorful leaves.', '알록달록한 잎을 볼 수 있어서 가을을 좋아해.'],
      ['The sun is bright.', '햇볕이 밝아.'],
      ['Let\'s go to the beach.', '해변에 가자.'],
      ['What a beautiful tree!', '정말 아름다운 나무구나!']],
    read: [
      { p: 'Hi, I\'m Mina. I like winter because I can build a snowman. It\'s cold, but it\'s fun!', q: 'Why does Mina like winter?', a: 'She can build a snowman.', w: ['She can swim at the beach.', 'She can see colorful leaves.'] },
      { p: 'I\'m Jun. I like fall. I can see colorful leaves. I can go camping, too.', q: 'What season does Jun like?', a: 'fall', w: ['summer', 'spring'] },
      { p: 'Summer is hot. But I like summer because I can swim at the beach.', q: 'What can the writer do in summer?', a: 'swim at the beach', w: ['go skiing', 'build a snowman'] }],
    code: [
      { a: 'winter', ko: '겨울', w: ['spring', 'summer', 'fall'], clues: ['It\'s cold.', 'You can build a snowman.', 'You can go skiing.'] },
      { a: 'fall', ko: '가을', w: ['spring', 'summer', 'winter'], clues: ['It\'s cool.', 'You can see colorful leaves.', 'You can go camping.'] }]
  },
  8: {
    t: 'I\'m Faster Than You', ko: '비교하기',
    words: [['bigger', '더 큰'], ['faster', '더 빠른'], ['heavier', '더 무거운'], ['longer', '더 긴'], ['stronger', '더 힘센'],
      ['taller', '키가 더 큰'], ['older', '나이가 더 많은'], ['than', '~보다'], ['who', '누구'], ['which', '어느 것'],
      ['think', '생각하다'], ['again', '다시'], ['river', '강'], ['tower', '탑'], ['doughnut', '도넛'], ['palace', '궁전']],
    blank: [
      ['I\'m ___ than you.', 'faster', ['fast', 'fastest'], '내가 너보다 더 빨라.'],
      ['My doughnut is bigger ___ yours.', 'than', ['then', 'that'], '내 도넛이 네 것보다 더 커.'],
      ['I don\'t think ___.', 'so', ['too', 'that'], '난 그렇게 생각하지 않아.'],
      ['___\'s taller?', 'Who', ['Which', 'Where'], '누가 더 키가 크니? (사람은 Who)'],
      ['___ is longer?', 'Which', ['Who', 'Where'], '어느 것이 더 기니? (사물은 Which)'],
      ['You\'re ___ than me.', 'stronger', ['strong', 'strongest'], '너는 나보다 더 힘이 세.'],
      ['The Eiffel Tower is ___ than N Seoul Tower.', 'taller', ['tall', 'tallest'], '에펠탑은 N서울타워보다 더 높아.'],
      ['I\'m ___ than Bona.', 'older', ['old', 'oldest'], '나는 보나보다 나이가 많아.']],
    talk: [
      ['Who\'s faster?', 'I\'m faster than you.', ['I like winter.', 'It\'s sweet.'], '누가 더 빠르니?'],
      ['I\'m taller than you.', 'I don\'t think so.', ['Sure, you can.', 'Help yourself.'], '내가 너보다 더 커.'],
      ['Which is bigger?', 'My doughnut is bigger than yours.', ['I\'m going to go fishing.', 'Sounds good.'], '어느 것이 더 크니?'],
      ['Who\'s stronger, Tom or Jiho?', 'Jiho is stronger than Tom.', ['Take Subway Line 4.', 'It\'s salty.'], '톰과 지호 중 누가 더 힘이 세니?'],
      ['Which is longer?', 'The River Thames is longer than the Hangang River.', ['I like fall.', 'We should save water.'], '어느 것이 더 기니?']],
    order: [
      ['Who\'s faster?', '누가 더 빠르니?'],
      ['I\'m faster than you.', '내가 너보다 더 빨라.'],
      ['I don\'t think so.', '난 그렇게 생각하지 않아.'],
      ['You\'re stronger than me.', '너는 나보다 더 힘이 세.'],
      ['My doughnut is bigger than yours.', '내 도넛이 네 것보다 더 커.'],
      ['The dog is bigger than the tiger.', '그 개가 호랑이보다 더 커.'],
      ['I want to go again!', '또 가고 싶어!']],
    read: [
      { p: 'Tom is 150 cm tall. Jiho is 145 cm tall. Tom is taller than Jiho.', q: 'Who is taller?', a: 'Tom', w: ['Jiho', 'They\'re the same.'] },
      { p: 'The rabbit runs fast. The pig is slow. The rabbit is faster than the pig.', q: 'Which is faster?', a: 'the rabbit', w: ['the pig', 'the tower'] },
      { p: 'My bag is 3 kilograms. Your bag is 5 kilograms. Your bag is heavier than my bag.', q: 'Which bag is heavier?', a: 'your bag', w: ['my bag', 'the doughnut'] }],
    code: [
      { a: 'Tom', ko: '톰', w: ['Mina', 'Jiho', 'Bona'], clues: ['Tom is taller than Mina.', 'Mina is taller than Jiho.', 'Bona is shorter than Jiho. Who is the tallest?'] }]
  },
  9: {
    t: 'How Can I Get to the Museum?', ko: '교통수단과 위치',
    words: [['bus', '버스'], ['subway', '지하철'], ['taxi', '택시'], ['train', '기차'], ['museum', '박물관'], ['zoo', '동물원'],
      ['palace', '궁궐'], ['behind', '~ 뒤에'], ['between', '~ 사이에'], ['in front of', '~ 앞에'], ['next to', '~ 옆에'],
      ['get off', '내리다'], ['take', '타다'], ['hospital', '병원'], ['bank', '은행'], ['bus stop', '버스 정류장']],
    blank: [
      ['How can I ___ to the zoo?', 'get', ['gets', 'getting'], '동물원에 어떻게 가니?'],
      ['Take Subway Line 4 and get ___ at the zoo.', 'off', ['of', 'up'], '지하철 4호선을 타고 동물원에서 내려.'],
      ['It\'s ___ the hospital and the bank.', 'between', ['next', 'front'], '병원과 은행 사이에 있어.'],
      ['The bus stop is ___ the school.', 'behind', ['between', 'off'], '버스 정류장은 학교 뒤에 있어.'],
      ['Can we go there ___ foot?', 'on', ['in', 'at'], '거기 걸어서 갈 수 있을까?'],
      ['___ Bus Number 3.', 'Take', ['Get', 'Go'], '3번 버스를 타.'],
      ['It\'s next ___ the bank.', 'to', ['of', 'at'], '은행 옆에 있어.'],
      ['It\'s in front ___ the hospital.', 'of', ['to', 'on'], '병원 앞에 있어.']],
    talk: [
      ['How can I get to the zoo?', 'Take Subway Line 4 and get off at the zoo.', ['I like the zoo.', 'It\'s sweet.'], '동물원에 어떻게 가니?'],
      ['Where\'s Robot Museum?', 'It\'s between the hospital and the bank.', ['Take this taxi.', 'I\'m faster than you.'], '로봇 박물관은 어디에 있니?'],
      ['Where is the bus stop?', 'The bus stop is behind the school.', ['It\'s sour.', 'Sounds good.'], '버스 정류장은 어디에 있니?'],
      ['How can I get to Gyeongbokgung Palace?', 'Take Subway Line 3 and get off at Gyeongbokgung Palace.', ['It\'s a traditional Korean house.', 'I like winter.'], '경복궁에 어떻게 가니?'],
      ['Take Bus Number 5.', 'Sorry?', ['Yes, I do.', 'It\'s delicious.'], '5번 버스를 타. (다시 말해 달라고 할 때)']],
    order: [
      ['How can I get to the zoo?', '동물원에 어떻게 가니?'],
      ['Take Subway Line 4 and get off at the zoo.', '지하철 4호선을 타고 동물원에서 내려.'],
      ['It\'s between the hospital and the bank.', '병원과 은행 사이에 있어.'],
      ['The bus stop is behind the school.', '버스 정류장은 학교 뒤에 있어.'],
      ['Can we go there on foot?', '거기 걸어서 갈 수 있을까?'],
      ['Let\'s take the bus.', '버스를 타자.'],
      ['It\'s next to the bank.', '은행 옆에 있어.']],
    read: [
      { p: 'The museum is next to the bank. The zoo is behind the museum.', q: 'Where is the museum?', a: 'next to the bank', w: ['behind the zoo', 'between the bank and the zoo'] },
      { p: 'Take Bus Number 7 and get off at the palace. The palace is in front of the park.', q: 'Where should you get off?', a: 'at the palace', w: ['at the park', 'at the bank'] },
      { p: 'The hospital is between the school and the bank. The bus stop is behind the hospital.', q: 'What is behind the hospital?', a: 'the bus stop', w: ['the school', 'the bank'] }],
    code: [
      { a: 'museum', ko: '박물관', w: ['bank', 'zoo', 'hospital'], clues: ['It\'s next to the bank.', 'The zoo is behind it.', 'You can see old things in it.'] }]
  },
  10: {
    t: 'I\'d Like to Have the Fruit Salad', ko: '음식 주문과 맛',
    words: [['sweet', '달콤한'], ['salty', '짠'], ['sour', '신'], ['spicy', '매운'], ['delicious', '맛있는'],
      ['fruit salad', '과일 샐러드'], ['fried rice', '볶음밥'], ['spaghetti', '스파게티'], ['sandwich', '샌드위치'],
      ['soup', '수프'], ['juice', '주스'], ['order', '주문하다'], ['favorite', '가장 좋아하는'], ['cheese', '치즈'], ['vegetable', '채소']],
    blank: [
      ['What would you like to ___?', 'have', ['has', 'having'], '무엇을 먹고 싶니?'],
      ['I\'d like ___ have the fruit salad.', 'to', ['for', 'at'], '과일 샐러드를 먹을게.'],
      ['It\'s salty, ___ delicious.', 'but', ['because', 'or'], '짜지만 맛있어.'],
      ['My favorite food ___ pizza.', 'is', ['are', 'am'], '내가 가장 좋아하는 음식은 피자야.'],
      ['How\'s the lemon juice? It\'s ___.', 'sour', ['salty', 'cold'], '레몬주스 맛이 어때? 시어.'],
      ['How\'s the ice cream? It\'s ___.', 'sweet', ['spicy', 'sour'], '아이스크림 맛이 어때? 달아.'],
      ['It is ___ Italy.', 'from', ['to', 'at'], '그것은 이탈리아에서 왔어.'],
      ['It has cheese, vegetables, ___ meat.', 'and', ['but', 'so'], '치즈, 채소, 그리고 고기가 들어 있어.']],
    talk: [
      ['What would you like to have?', 'I\'d like to have the fruit salad.', ['It\'s sour.', 'I\'m going to go hiking.'], '무엇을 드시겠어요?'],
      ['How\'s the lemon juice?', 'It\'s sour.', ['I\'d like some lemon juice.', 'It\'s on the third floor.'], '레몬주스 맛이 어때?'],
      ['How\'s the ice cream?', 'It\'s sweet.', ['Take Bus Number 3.', 'I don\'t think so.'], '아이스크림 맛이 어때?'],
      ['How\'s your bibimbap?', 'It\'s too hot.', ['I like summer.', 'Sorry?'], '비빔밥 맛이 어때?'],
      ['What\'s your favorite food?', 'My favorite food is pizza.', ['It\'s salty, but delicious.', 'I\'m taller than you.'], '가장 좋아하는 음식이 뭐니?']],
    order: [
      ['What would you like to have?', '무엇을 드시겠어요?'],
      ['I\'d like to have the fruit salad.', '과일 샐러드를 먹을게요.'],
      ['I\'d like to have some lemon juice.', '레몬주스를 마실게요.'],
      ['It\'s salty, but delicious.', '짜지만 맛있어.'],
      ['My favorite food is pizza.', '내가 가장 좋아하는 음식은 피자야.'],
      ['It is from Italy.', '그것은 이탈리아에서 왔어.'],
      ['It has cheese, vegetables, and meat.', '치즈, 채소, 고기가 들어 있어.']],
    read: [
      { p: 'My favorite food is pizza. It is from Italy. It has cheese, vegetables, and meat.', q: 'Where is pizza from?', a: 'Italy', w: ['Korea', 'France'] },
      { p: 'A: What would you like to have? B: I\'d like to have the spaghetti. It\'s salty, but delicious.', q: 'How is the spaghetti?', a: 'salty, but delicious', w: ['sour and cold', 'sweet and spicy'] },
      { p: 'I\'d like to have some lemon juice. It\'s sour. My brother would like ice cream. It\'s sweet.', q: 'What would the brother like?', a: 'ice cream', w: ['lemon juice', 'fried rice'] }],
    code: [
      { a: 'pizza', ko: '피자', w: ['soup', 'fruit salad', 'lemon juice'], clues: ['It is from Italy.', 'It has cheese.', 'It has vegetables and meat.'] }]
  },
  11: {
    t: 'Do You Know About Songpyeon?', ko: '전통문화 소개와 제안',
    words: [['traditional', '전통적인'], ['songpyeon (송편)', '송편'], ['hanbok (한복)', '한복'], ['hanok (한옥)', '한옥'],
      ['hanji (한지)', '한지'], ['tuho (투호)', '투호'], ['Chuseok (추석)', '추석'], ['Seollal (설날)', '설날'],
      ['clothing', '옷, 의복'], ['food', '음식'], ['game', '놀이'], ['house', '집'], ['paper', '종이'], ['wear', '입다'], ['try', '해 보다']],
    blank: [
      ['Do you know ___ songpyeon?', 'about', ['for', 'at'], '송편에 대해 아니?'],
      ['Songpyeon is a traditional Korean ___.', 'food', ['game', 'paper'], '송편은 한국의 전통 음식이야.'],
      ['How about ___ songpyeon?', 'making', ['make', 'makes'], '송편을 만들어 보는 게 어때?'],
      ['They\'re ___ hanbok.', 'wearing', ['wear', 'making'], '그들은 한복을 입고 있어.'],
      ['Hanji is traditional Korean ___.', 'paper', ['house', 'clothing'], '한지는 한국의 전통 종이야.'],
      ['Hanok is a traditional Korean ___.', 'house', ['game', 'food'], '한옥은 한국의 전통 집이야.'],
      ['We make and eat it on ___.', 'Chuseok', ['Monday', 'summer'], '우리는 추석에 그것을 만들어 먹어.'],
      ['Let\'s wear hanbok on ___.', 'Seollal', ['New Year', 'Sunday'], '설날에 한복을 입자.']],
    talk: [
      ['Do you know about songpyeon?', 'Yes, I do.', ['Yes, it is.', 'It\'s sweet.'], '송편에 대해 아니?'],
      ['What is hanbok?', 'It\'s traditional Korean clothing.', ['It\'s a traditional Korean game.', 'It\'s a traditional Korean house.'], '한복이 뭐니?'],
      ['What is tuho?', 'It\'s a traditional Korean game.', ['It\'s traditional Korean paper.', 'It\'s traditional Korean clothing.'], '투호가 뭐니?'],
      ['What is hanok?', 'It\'s a traditional Korean house.', ['It\'s traditional Korean clothing.', 'It\'s a traditional Korean food.'], '한옥이 뭐니?'],
      ['How about making songpyeon?', 'Sounds good.', ['No, it isn\'t.', 'It\'s next to the bank.'], '송편을 만들어 보는 게 어때?'],
      ['What are they wearing?', 'They\'re wearing hanbok.', ['They\'re making songpyeon.', 'It\'s sour.'], '그들은 무엇을 입고 있니?']],
    order: [
      ['Do you know about songpyeon?', '송편에 대해 아니?'],
      ['It\'s a traditional Korean food.', '그것은 한국의 전통 음식이야.'],
      ['It\'s traditional Korean clothing.', '그것은 한국의 전통 옷이야.'],
      ['How about making songpyeon?', '송편을 만들어 보는 게 어때?'],
      ['How about trying it on?', '한번 입어 보는 게 어때?'],
      ['It has ondol for cold days.', '추운 날을 위한 온돌이 있어.'],
      ['We make and eat it on Chuseok.', '우리는 추석에 그것을 만들어 먹어.']],
    read: [
      { p: 'Hanok is a traditional Korean house. It has ondol for cold days. Let\'s stay in a hanok during the holiday.', q: 'What does hanok have?', a: 'ondol', w: ['a pool', 'an elevator'] },
      { p: 'Songpyeon is a traditional Korean food. We make and eat it on Chuseok.', q: 'When do we eat songpyeon?', a: 'on Chuseok', w: ['on Seollal', 'in summer'] },
      { p: 'Tuho is a traditional Korean game. People play it on Seollal. How about playing tuho?', q: 'What is tuho?', a: 'a traditional Korean game', w: ['traditional Korean paper', 'a traditional Korean house'] }],
    code: [
      { a: 'songpyeon (송편)', ko: '송편', w: ['hanbok (한복)', 'hanji (한지)', 'tuho (투호)'], clues: ['It\'s a traditional Korean food.', 'We make and eat it on Chuseok.', 'It looks like a half moon.'] },
      { a: 'hanbok (한복)', ko: '한복', w: ['hanok (한옥)', 'songpyeon (송편)', 'tuho (투호)'], clues: ['It\'s traditional Korean clothing.', 'People wear it on Seollal.', 'How about trying it on?'] },
      { a: 'hanok (한옥)', ko: '한옥', w: ['hanji (한지)', 'hanbok (한복)', 'songpyeon (송편)'], clues: ['It\'s a traditional Korean house.', 'It has ondol for cold days.', 'You can stay in it during the holiday.'] },
      { a: 'tuho (투호)', ko: '투호', w: ['hanji (한지)', 'hanok (한옥)', 'songpyeon (송편)'], clues: ['It\'s a traditional Korean game.', 'You throw arrows into a jar.', 'People play it on Seollal.'] }]
  },
  12: {
    t: 'We Should Save the World', ko: '환경을 위해 해야 할 일',
    words: [['save', '아끼다, 구하다'], ['energy', '에너지'], ['water', '물'], ['Earth', '지구'], ['recycle', '재활용하다'],
      ['turn off', '끄다'], ['forget', '잊다'], ['should', '~해야 한다'], ['plastic bag', '비닐봉지'], ['stairs', '계단'],
      ['forest', '숲'], ['sick', '아픈'], ['home', '집'], ['cup', '컵'], ['light', '불, 전등']],
    blank: [
      ['We ___ save water.', 'should', ['shoulds', 'to'], '우리는 물을 아껴야 해.'],
      ['Don\'t forget ___ turn off the light.', 'to', ['for', 'at'], '불 끄는 것을 잊지 마.'],
      ['Let\'s ___ cans and bottles.', 'recycle', ['recycles', 'recycling'], '캔과 병을 재활용하자.'],
      ['Don\'t ___ plastic bags.', 'use', ['uses', 'using'], '비닐봉지를 쓰지 마.'],
      ['The Earth is our ___.', 'home', ['sick', 'save'], '지구는 우리의 집이야.'],
      ['We should save ___.', 'energy', ['sick', 'forget'], '우리는 에너지를 아껴야 해.'],
      ['Don\'t forget to use the ___.', 'stairs', ['light', 'sick'], '계단 이용하는 것을 잊지 마.'],
      ['Save the ___.', 'forest', ['plastic', 'sick'], '숲을 지키자.']],
    talk: [
      ['Don\'t forget to turn off the light.', 'Okay. We should save energy.', ['Okay. We should save water.', 'I\'m faster than you.'], '불 끄는 것을 잊지 마.'],
      ['Brush your teeth. Don\'t forget to use a cup.', 'I know. We should save water.', ['I know. We should save energy.', 'It\'s sweet.'], '이 닦아. 컵 쓰는 것 잊지 마.'],
      ['What can we do for the Earth?', 'Let\'s recycle cans and bottles.', ['Let\'s use plastic bags.', 'It\'s next to the bank.'], '지구를 위해 무엇을 할 수 있을까?'],
      ['The Earth is sick.', 'We should save the world.', ['Good for you!', 'Help yourself.'], '지구가 아파.'],
      ['Don\'t forget to use the stairs.', 'Okay. We should save energy.', ['Okay. Let\'s take the elevator.', 'It\'s too hot.'], '계단 이용하는 것을 잊지 마.']],
    order: [
      ['We should save the world.', '우리는 세상을 구해야 해.'],
      ['We should save water.', '우리는 물을 아껴야 해.'],
      ['We should save energy.', '우리는 에너지를 아껴야 해.'],
      ['Don\'t forget to turn off the light.', '불 끄는 것을 잊지 마.'],
      ['Don\'t forget to use the stairs.', '계단 이용하는 것을 잊지 마.'],
      ['Let\'s recycle cans and bottles.', '캔과 병을 재활용하자.'],
      ['Don\'t use plastic bags.', '비닐봉지를 쓰지 마.']],
    read: [
      { p: 'The Earth is sick. We should save water and energy. Don\'t forget to turn off the light.', q: 'What should we save?', a: 'water and energy', w: ['plastic bags', 'the elevator'] },
      { p: 'Don\'t use plastic bags. Let\'s recycle cans and bottles. The Earth is our home.', q: 'What should we recycle?', a: 'cans and bottles', w: ['plastic bags', 'lights'] },
      { p: 'Don\'t forget to use the stairs. We should save energy. Save the forest, too!', q: 'Why should we use the stairs?', a: 'to save energy', w: ['to save water', 'to see the forest'] }],
    code: [
      { a: 'save energy', ko: '에너지를 아끼다', w: ['save water', 'use plastic bags', 'take the elevator'], clues: ['Don\'t forget to turn off the light.', 'Don\'t forget to use the stairs.', 'We should ___. (무엇을 아껴야 할까?)'] },
      { a: 'save water', ko: '물을 아끼다', w: ['save energy', 'use plastic bags', 'turn on the light'], clues: ['Brush your teeth.', 'Don\'t forget to use a cup.', 'We should ___. (무엇을 아껴야 할까?)'] }]
  }
};

const KO_TYPE = { vocab: '낱말', blank: '빈칸', talk: '대화', order: '문장 배열', read: '읽기', code: '공동 암호', crown: '왕관 문제' };

function rnd(n) { return Math.floor(Math.random() * n); }
function pick(a) { return a[rnd(a.length)]; }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// 문장을 n조각으로 (n이 단어 수보다 작으면 이웃 단어를 묶음)
function chunks(sentence, n) {
  const w = sentence.split(' ');
  if (!n || n >= w.length) return w;
  const out = []; let i = 0;
  for (let k = 0; k < n; k++) {
    const left = w.length - i, slots = n - k;
    const take = Math.ceil(left / slots);
    out.push(w.slice(i, i + take).join(' ')); i += take;
  }
  return out;
}

// 학생에게 보낼 문제 만들기. 반환: {pub: 학생에게 보낼 내용, ans: 정답 값, meta}
// kind: 'mix'|'vocab'|'blank'|'talk'|'order'|'listen'|'read'
function makeQuestion(unit, kind, opt) {
  opt = opt || {};
  const U = UNITS[unit];
  if (!U) throw new Error('unit ' + unit);
  if (kind === 'mix') kind = pick(['vocab', 'vocab', 'blank', 'blank', 'talk', 'talk', 'order', 'read']);
  if (kind === 'listen') kind = 'order'; // 듣기 문제는 쓰지 않음
  if (kind === 'crown') {
    const u = 7 + rnd(6);
    const r = makeQuestion(u, pick(['blank', 'talk', 'order', 'read']));
    r.pub.crown = true; r.meta.type = 'crown'; r.meta.sub = r.pub.type; return r;
  }
  let pub, ans, src;
  if (kind === 'vocab') {
    const [en, ko] = pick(U.words);
    const others = shuffle(U.words.filter(w => w[0] !== en)).slice(0, 3);
    if (Math.random() < 0.5) {
      const opts = shuffle([ko, ...others.map(o => o[1])]);
      pub = { type: 'vocab', prompt: 'What does it mean?', big: en, opts };
      ans = ko;
    } else {
      const opts = shuffle([en, ...others.map(o => o[0])]);
      pub = { type: 'vocab', prompt: '알맞은 영어 낱말을 고르세요.', big: ko, opts };
      ans = en;
    }
    src = en;
  } else if (kind === 'blank') {
    const [s, a, w, ko] = pick(U.blank);
    pub = { type: 'blank', prompt: '빈칸에 알맞은 말을 고르세요.', big: s, ko, opts: shuffle([a, ...w]) };
    ans = a; src = s;
  } else if (kind === 'talk') {
    const [q, a, w, ko] = pick(U.talk);
    pub = { type: 'talk', prompt: '알맞은 대답을 고르세요.', big: q, ko, opts: shuffle([a, ...w]) };
    ans = a; src = q;
  } else if (kind === 'order') {
    const cand = opt.words ? U.order.filter(o => o[0].split(' ').length >= opt.words) : U.order;
    const [s, ko] = pick(cand.length ? cand : U.order);
    const parts = chunks(s, opt.words || (s.split(' ').length > 7 ? 6 : 0));
    pub = { type: 'order', prompt: '낱말을 순서대로 눌러 문장을 만드세요.', ko, tiles: shuffle(parts.map((p, i) => ({ i, w: p }))) };
    // 같은 낱말이 두 번 나오면 인덱스 순서가 아니라 글자 순서로 채점
    ans = parts.join(' '); src = s;
  } else if (kind === 'read') {
    const r = pick(U.read);
    pub = { type: 'read', prompt: '글을 읽고 질문에 답하세요.', passage: r.p, big: r.q, opts: shuffle([r.a, ...r.w]) };
    ans = r.a; src = r.q;
  } else throw new Error('kind ' + kind);
  pub.unit = unit;
  return { pub, ans, meta: { unit, type: kind, src } };
}

function hintFor(q) {
  // 오답 하나 지우기 (선택형) / 첫 조각 알려 주기 (배열형)
  const p = q.pub;
  if (p.type === 'order' || p.sub === 'order') {
    const first = q.ans.split(' ')[0];
    return { kind: 'first', text: '첫 낱말: ' + first };
  }
  const wrong = (p.opts || []).filter(o => o !== q.ans);
  return { kind: 'remove', remove: wrong.length ? wrong[0] : null, text: p.ko ? '뜻: ' + p.ko : '' };
}

function check(q, answer) {
  if (q.pub.type === 'order') {
    // answer: 조각 인덱스 배열 → 글자로 이어 붙여 비교
    if (!Array.isArray(answer)) return false;
    const map = {}; q.pub.tiles.forEach(t => { map[t.i] = t.w; });
    return answer.map(i => map[i]).join(' ') === q.ans;
  }
  return answer === q.ans;
}

// 공동 암호: 팀원 수만큼 단서 나누기
function makeCode(unit) {
  const U = UNITS[unit];
  const c = pick(U.code);
  return { pub: { type: 'code', unit, prompt: '팀원들의 단서를 모아 정답을 고르세요.', opts: shuffle([c.a, ...c.w]) }, ans: c.a, clues: c.clues.slice(), meta: { unit, type: 'code', src: c.a } };
}

// 순서 스위치용 문장 (조각 수 n)
function makeSeq(unit, n) {
  const U = UNITS[unit];
  const cand = U.order.filter(o => o[0].split(' ').length >= n);
  const [s, ko] = pick(cand.length ? cand : U.order);
  return { words: chunks(s, n), ko, s };
}

// 선택 발판용 빈칸 문제 (선택지 n개)
function makeChoice(unit, n) {
  const U = UNITS[unit];
  const [s, a, w, ko] = pick(U.blank);
  const opts = shuffle([a, ...w]).slice(0, n);
  if (!opts.includes(a)) opts[0] = a;
  return { prompt: s, ko, opts: shuffle(opts), ans: a };
}

module.exports = { UNITS, KO_TYPE, makeQuestion, check, hintFor, makeCode, makeSeq, makeChoice, chunks, shuffle, pick };

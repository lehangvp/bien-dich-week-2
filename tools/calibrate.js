global.window={};require('../js/exam-data.js');require('../private/w2-geography.key.js');const G=require('../js/grader.js')||window.Grader;
const g=window.Grader, E=window.EXAM, K=window.ANSWER_KEY;
const clean=s=>s.replace(/\([^)]*\)/g,'').replace(/\s*\/\s*[^\s,.;]+(\s[a-z]+)?/g,'');
const all={}, half={}, mine={};
for(const t of E.texts)t.segments.forEach((s,i)=>{all[s.id]=clean(K[s.id]); if(i%2==0) half[s.id]=clean(K[s.id]);});
Object.assign(mine,{
"T1-01":"Introduction to Vietnam\nArea: 331,114 km2\nPopulation: 80,902,400 (2003)\nCapital: Hanoi\nEthnic groups: 87% Viet, 11% minorities, 2% Chinese\nLanguage: Vietnamese\nReligions: Buddhism, Confucianism, Christianity, etc.\nGDP: 33.7 billion USD (2003)\nGDP per capita: 485 USD (2003)\nMain exports (2003): crude oil, textiles and garments, seafood, footwear, rice, coffee, etc.\nMain imports (2003): petroleum, textiles, steel, etc.",
"T1-02":"Location\nVietnam lies in the east of the Indochinese peninsula with a total area of 331,114 km2. It borders China to the north, Laos and Cambodia to the west, the East Sea to the east and the Pacific Ocean to the east and south.",
"T1-03":"With this location, Vietnam is an important transport hub between the Indian Ocean and the Pacific Ocean.",
"T1-04":"Climate and resources\nVietnam's climate is characterised by monsoons, with many sunny days, heavy rainfall and high humidity. Although it lies in the tropical and subtropical zones, Vietnam has a diverse climate because of differences in longitude and latitude.",
"T1-05":"Winters can be very cold in the north, while the south has a sub-equatorial temperature and is warm all year round.",
"T1-06":"Vietnam has many mineral resources. Deep underground there are rare gems, coal and many valuable minerals such as tin, zinc, silver, gold and antimony. Both onshore and offshore there are large reserves of oil and gas.",
"T1-07":"People and language\nVietnam has over 80 million people from 54 ethnic groups. The Viet (or Kinh) make up 80% of the population. Vietnamese is the official language and a means of building a strong community. Foreign languages such as English, French, Russian, Chinese and German are used in international transactions.",
"T1-08":"Economy\nThe Doi Moi reform launched in 1986 has brought great successes and remarkable achievements to Vietnam's economy. The economy has grown and people's living standards have improved significantly. In 1995 Vietnam officially joined the Association of Southeast Asian Nations (ASEAN), a favourable condition for economic development and integration into the region and the world.",
"T1-09":"Today Vietnam's economy is developing in many fields, from exports to attracting foreign investment and international tourists. Industrial and agricultural production continue to maintain high growth rates and are gradually becoming stable.",
"T1-10":"According to the latest World Bank report (published on 9 November 2004), Vietnam's economic growth in 2004 is forecast to reach 7.2%, ranking fourth in the world.",
"T1-11":"Administrative system\nVietnam is a socialist country led by the Communist Party of Vietnam, peaceful and stable. The National Assembly is the highest authority, which elects the President and the Prime Minister. The Government consists of ministries and ministerial-level agencies.",
"T1-12":"Administratively, Vietnam has 64 provinces and cities. People's Committees and People's Councils at all levels are the state management bodies in provinces and lower administrative units."});
for(const s of E.texts[1].segments) mine[s.id]=clean(K[s.id]).replace(/Việt Nam/g,'nước ta').replace(/khoảng /g,'');
const show=(n,a)=>{const r=g.gradeHeuristic(E,K,a);console.log(n,r.total,r.texts.map(t=>t.total+' '+JSON.stringify(t.criteria)).join(' | '))};
show('key',all);show('half',half);show('mine',mine);show('empty',{});
const gt={};E.texts[0].segments.forEach(s=>gt[s.id]=s.text); show('copysrc',gt);
// raw metrics debug
const bad={"T1-02":"Viet Nam is country in east peninsula Dong Duong have total area 331114 km2 north near China west near Lao and Campuchia","T1-03":"in this place vietnam is a important traffic between india sea and thai binh sea","T1-06":"vietnam have many mineral. deep in ground is precious stone coal and many mineral valuable","T1-10":"according report of world bank, growth of vietnam is 7,2%"};
show('bad4',bad);
const badAll={...bad}; E.texts[0].segments.forEach(s=>{if(!badAll[s.id]) badAll[s.id]=mine[s.id].toLowerCase().replace(/\b(the|a|an|is|are|has|have)\b/g,'').replace(/[.]/g,'')}); show('badAll-T1',badAll);

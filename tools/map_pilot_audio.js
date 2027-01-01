// Put a play button on the paragraphs of the four pilot books, using the LOCAL recordings (assets/audio/<key>/, not in git).
// Do not publish before uploading: run with --web after tools/cdn/upload-r2.mjs.
// Two source books are hidden on the site (merged into larger ones), so their audio goes on the merged book, matched by text.
//   node tools/map_pilot_audio.js [--web] [--check]
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), BOOKS = path.join(ROOT, 'Gita Press Books', 'Gita Press Books');
const PILOT = {
  shikshaprad_patr: ['शिक्षाप्रद पत्र', 'शिक्षाप्रद पत्र'],
  vyavahar_kala: ['व्यवहारमें परमार्थकी कला', 'व्यवहारमें परमार्थकी कला'],
  paramanand_kheti: ['परमानन्द की खेती', 'परमानन्द की खेती'],
  atmoddhar_saral: ['आत्मोद्धारके सरल उपाय', 'आत्मोद्धारके सरल उपाय'],
  paramarthik_patr: ['पारमार्थिक पत्र', 'पारमार्थिक पत्र'],
  atmoddhar_sadhan: ['आत्मोद्धारके साधन भाग - १', 'आत्मोद्धारके साधन भाग - १'],
  dharm_labh: ['धर्मसे लाभ और अधर्म से हानि', 'धर्मसे लाभ और अधर्म से हानि'],
  pratyaksh_darshan: ['प्रत्यक्ष भगवद्दर्शन के उपाय', 'प्रत्यक्ष भगवद्दर्शन के उपाय'],
  sadhan_navnit: ['साधन नवनीत', 'साधन नवनीत'],
  sadhanopayogi_patr: ['साधनोपयोगी पत्र', 'साधनोपयोगी पत्र'],
  updeshprad_kahaniyan: ['उपदेशप्रद कहानियाँ', 'उपदेशप्रद कहानियाँ'],
  apatra_prapti: ['अपात्रको भी भगवत्प्राप्ति', 'अपात्रको भी भगवत्प्राप्ति'],
  param_seva: ['परम सेवा', 'परम सेवा'],
  bhav_pradhanta: ['भगवत्प्राप्तिमें भावकी प्रधानता', 'भगवत्प्राप्तिमें भावकी प्रधानता'],
  bhagavan_svabhav: ['भगवान् के स्वभाव का रहस्य', 'भगवान् के स्वभाव का रहस्य'],
  rahasyamay_pravachan: ['रहस्यमय प्रवचन', 'रहस्यमय प्रवचन'],
  nishkam_shraddha: ['निष्काम श्रद्धा और प्रेम', 'निष्काम श्रद्धा और प्रेम'],
  prem_ekta: ['प्रेम में विलक्षण एकता', 'प्रेम में विलक्षण एकता'],
  hamara_ashcharya: ['हमारा आश्चर्य', 'हमारा आश्चर्य'],
  mera_anubhav: ['मेरा अनुभव', 'मेरा अनुभव'],
  isi_janm: ['इसी जन्ममें परमात्मप्राप्ति', 'इसी जन्ममें परमात्मप्राप्ति'],
  amulya_shiksha: ['अमूल्य शिक्षा', 'अमूल्य शिक्षा'],
  adhyatmik_pravachan: ['आध्यात्मिक प्रवचन', 'आध्यात्मिक प्रवचन'],
  parmarth_sutra: ['परमार्थ सूत्र संग्रह', 'परमार्थ सूत्र संग्रह'],
  sachchi_salah: ['सच्ची सलाह', 'सच्ची सलाह'],
  sadhan_avashyakta: ['साधन की आवश्यकता', 'साधन की आवश्यकता'],
  shanti_upay: ['शान्ति का उपाय', 'शान्ति का उपाय'],
  siddhant_rahasya: ['सिद्धान्त एवं रहस्य की बातें', 'सिद्धान्त एवं रहस्य की बातें'],
  striyon_kartavya: ['स्त्रियों के लिये कर्तव्य शिक्षा', 'स्त्रियों के लिये कर्तव्य शिक्षा'],
  amulya_samay: ['अमूल्य समय का सदुपयोग', 'अमूल्य समय का सदुपयोग'],
  dukhon_ka_nash: ['दुःखोंका नाश कैसे हो', 'दुःखोंका नाश कैसे हो'],
  karnavas_satsang: ['कर्णवास का सत्संग', 'कर्णवास का सत्संग'],
  satsang_marmik: ['सत्संग की मार्मिक बातें', 'सत्संग की मार्मिक बातें'],
  chinta_shok: ['चिन्ता शोक कैसे मिटें', 'चिन्ता शोक कैसे मिटें'],
  pratikulta_prasannata: ['प्रतिकूलता में प्रसन्नता', 'प्रतिकूलता में प्रसन्नता'],
  kalyan_kaise_ho: ['कल्याण कैसे हो', 'कल्याण कैसे हो'],
  nishkam_bhav: ['निष्कामभाव से भगवत्प्राप्ति', 'निष्कामभाव से भगवत्प्राप्ति'],
  prem_prapti_upay: ['भगवत्प्रेम प्राप्ति के उपाय', 'भगवत्प्रेम प्राप्ति के उपाय'],
  ananya_bhakti_kaise: ['अनन्यभक्ति कैसे प्राप्त हो', 'अनन्यभक्ति कैसे प्राप्त हो'],
  mahabharat_patra: ['महाभारत के कुछ आदर्श पात्र', 'महाभारत के कुछ आदर्श पात्र'],
  atmakalyan_upay: ['आत्मकल्याण के विविध उपाय', 'आत्मकल्याण के विविध उपाय'],
  shiksha_kahaniyan: ['शिक्षाप्रद ग्यारह कहानियाँ', 'शिक्षाप्रद ग्यारह कहानियाँ'],
  avagaman_mukti: ['आवागमन से मुक्ति', 'आवागमन से मुक्ति'],
  sadhana_path: ['साधना पथ', 'साधना पथ'],
  ramayan_patra: ['रामायण के कुछ आदर्श पात्र', 'रामायण के कुछ आदर्श पात्र'],
  mahatvapurna_chetavani: ['महत्त्वपूर्ण चेतावनी', 'महत्त्वपूर्ण चेतावनी'],
  amrit_vachan: ['अमृत वचन', 'अमृत वचन'],
  netron_mein_bhagavan: ['नेत्रों में भगवान् को बसा लें', 'नेत्रों में भगवान् को बसा लें'],
  prapti_yuktiyan: ['भगवत्प्राप्ति की युक्तियाँ', 'भगवत्प्राप्ति की युक्तियाँ'],
  kalyankari_baten: ['महत्त्वपूर्ण कल्याणकारी बातें', 'महत्त्वपूर्ण कल्याणकारी बातें'],
  dukhon_ka_abhav: ['सम्पूर्ण दुखोंका अभाव कैसे हो', 'सम्पूर्ण दुखोंका अभाव कैसे हो'],
  prapti_kathin_nahin: ['भगवत्प्राप्ति कठिन नहीं', 'भगवत्प्राप्ति कठिन नहीं'],
  bhagavan_kaise_milen: ['भगवान् कैसे मिलें', 'भगवान् कैसे मिलें'],
  janm_maran: ['जन्म-मरण से छुटकारा', 'जन्म-मरण से छुटकारा'],
  mahapurush_anubhav: ['एक महापुरुषके अनुभवकी बातें', 'एक महापुरुषके अनुभवकी बातें'],
  tyag_ki_mahima: ['त्याग की महिमा', 'त्याग की महिमा'],
  prem_ke_vash: ['प्रेम के वश में भगवान्', 'प्रेम के वश में भगवान्'],
  amulya_baten: ['भगवत्प्राप्तिकी अमूल्य बातें', 'भगवत्प्राप्तिकी अमूल्य बातें'],
  anand_kaise_mile: ['आनन्द कैसे मिले', 'आनन्द कैसे मिले'],
  sugam_sadhan: ['भगवत्प्राप्ति के सुगम साधन', 'भगवत्प्राप्ति के सुगम साधन'],
  jivan_uddeshya: ['मनुष्य जीवन का उद्देश्य', 'मनुष्य जीवन का उद्देश्य'],
  bhagavatprapti_kaise: ['भगवत्प्राप्ति कैसे ह', 'भगवत्प्राप्ति कैसे ह'],
  uddhar_kaise_ho: ['उद्धार कैसे हो', 'उद्धार कैसे हो'],
  vyavahar_sudhar: ['व्यवहार सुधार और परमार्थ', 'व्यवहार सुधार और परमार्थ'],
  guru_bina_mukti: ['क्या गुरु बिना मुक्ति नहीं', 'क्या गुरु बिना मुक्ति नहीं'],
  sahaj_sadhana: ['सहज साधना', 'सहज साधना'],
  bhagavannam: ['श्रीभगवन्नाम', 'श्रीभगवन्नाम'],
  mahatma_daya: ['महात्माओं की अहैतु की दया', 'महात्माओं की अहैतु की दया'],
  bhratri_prem: ['आदर्श भ्रातृ प्रेम', 'आदर्श भ्रातृ प्रेम'],
  sharanagati: ['शरणागति', 'शरणागति'],
  gopi_prem: ['गोपी प्रेम', 'गोपी प्रेम'],
  adarsh_deviyan: ['आदर्श देवियाँ', 'आदर्श देवियाँ'],
  satsang_vilakshanta: ['सत्संग की विलक्षणता', 'सत्संग की विलक्षणता'],
  samaj_sudhar: ['समाज सुधार', 'समाज सुधार'],
  balkon_ke_kartavya: ['बालकों के कर्तव्य', 'बालकों के कर्तव्य'],
  bal_shiksha: ['बाल शिक्षा', 'बाल शिक्षा'],
  govadh: ['गोवध भारतका कलंक एवं गायका माहात्म्य', 'गोवध भारतका कलंक एवं गायका माहात्म्य'],
  navadha_bhakti: ['नवधा भक्ति', 'नवधा भक्ति'],
  kalyan_marg: ['जीवनोपयोगी कल्याण मार्ग', 'जीवनोपयोगी कल्याण मार्ग'],
  hetu_rahit_sauhard: ['भगवान् का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं', 'भगवान् का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं'],
  sushila: ['आदर्श नारी सुशीला', 'आदर्श नारी सुशीला'],
  sanskriti_nari: ['भारतीय संस्कृति तथा शास्त्रों में नारी धर्म', 'भारतीय संस्कृति तथा शास्त्रों में नारी धर्म'],
  vividh_upay: ['भगवत्प्राप्ति के विविध उपाय', 'भगवत्प्राप्ति के विविध उपाय'],
  cinema: ['सिनेमा – मनोरञ्जन या विनाश का साधन', 'सिनेमा – मनोरञ्जन या विनाश का साधन'],
  radha_madhav: ['श्रीराधा माधव रस सुधा (षोडश गीत)', 'श्रीराधा माधव रस सुधा (षोडश गीत)'],
  paanch_sthan: ['भगवान_् के रहने के पाँच स्थान', 'भगवान_् के रहने के पाँच स्थान'],
  nal_damayanti: ['नल दमयन्ती', 'नल दमयन्ती'],
  stri_dharm_prashn: ['स्त्री धर्म प्रश्नोत्तरी', 'स्त्री धर्म प्रश्नोत्तरी'],
  anand_lahren: ['आनन्द की लहरें', 'आनन्द की लहरें'],
  brahmacharya: ['ब्रह्मचर्य', 'ब्रह्मचर्य'],
  matrishakti: ['मातृशक्ति का घोर अपमान', 'मातृशक्ति का घोर अपमान'],
  bhagavatprem: ['भगवत्प्रेमकी प्राप्ति कैसे हो', 'भगवत्प्रेमकी प्राप्ति कैसे हो'],
  kisan_gay: ['किसान और गाय', 'किसान और गाय'],
  murti_naamjap: ['मूर्तिपूजा-नाम-जपकी महिमा', 'मूर्तिपूजा-नाम-जपकी महिमा'],
  dayalu_avatar: ['ईश्वर दयालु और न्यायकारी है और अवतार का सिद्धान्त', 'ईश्वर दयालु और न्यायकारी है और अवतार का सिद्धान्त'],
  paralok_vairagya: ['परलोक और पुनर्जन्म एवं वैराग्य', 'परलोक और पुनर्जन्म एवं वैराग्य'],
  bhagavattattva: ['भगवत्तत्त्व', 'भगवत्तत्त्व'],
  nari_dharm: ['नारी धर्म', 'नारी धर्म'],
  swadhin: ['स्वाधीन कैसे बनें', 'स्वाधीन कैसे बनें'],
  prem_shok: ['प्रेमका सच्चा स्वरूप और शोकनाशके उपाय', 'प्रेमका सच्चा स्वरूप और शोकनाशके उपाय'],
  manav_seva_sangh: ['मानव सेवा संघ परिचय', 'मानव सेवा संघ परिचय'],
  main_ki_khoj: ['मैं की खोज', 'मैं की खोज'],
  sant_hridayodgar: ['सन्त हृदयोद्गार', 'सन्त हृदयोद्गार'],
  deen_dukhiyon: ['दीन-दुखियों के प्रति कर्तव्य', 'दीन-दुखियों के प्रति कर्तव्य'],
  man_ko_vash: ['मन को वश करने के कुछ उपाय', 'मन को वश करने के कुछ उपाय'],
  kalyankari_aacharan: ['कल्याणकारी आचरण', 'कल्याणकारी आचरण'],
  prabodhani: ['प्रबोधनी', 'प्रबोधनी'],
  divya_sandesh: ['दिव्य सन्देश', 'दिव्य सन्देश'],
  vivah_mein_dahej: ['विवाह में दहेज', 'विवाह में दहेज'],
  prarthana_tatha_pad: ['प्रार्थना तथा पद', 'प्रार्थना तथा पद'],
  dharm_ke_naam_par_paap: ['धर्म के नाम पर पाप', 'धर्म के नाम पर पाप'],
  mahapap_se_bacho: ['महापाप से बचो', 'महापाप से बचो'],
  chetavani: ['चेतावनी और सामयिक चेतावनी', 'चेतावनी और सामयिक चेतावनी'],
  shikha_dharan: ['शिखा (चोटी) धारणकी आवश्यकता', 'शिखा (चोटी) धारणकी आवश्यकता'],
  tu_hi_tu: ['तू ही तू', 'तू ही तू'],
  bhagavan_ki_daya: ['भगवान् की दया', 'भगवान् की दया'],
  durgati_se_bacho: ['दुर्गति से बचो', 'दुर्गति से बचो'],
  mere_nath: ['मेरे नाथ! मेरे प्रभो', 'मेरे नाथ! मेरे प्रभो'],
  geetokt_sannyas: ['गीतोक्त संन्यास या सांख्ययोग का स्वरूप', 'गीतोक्त संन्यास या सांख्ययोग का स्वरूप'],
  dhyanavastha_vartalap: ['ध्यानावस्था में प्रभु से वार्तालाप', 'ध्यानावस्था में प्रभु से वार्तालाप'],
  dhyan_manasik_puja: ['ध्यान और मानसिक पूजा', 'ध्यान और मानसिक पूजा'],
  sant_mahima: ['संत महिमा', 'संत महिमा'],
  sachcha_sukh: ['सच्चा सुख और उसकी प्राप्ति के उपाय', 'सच्चा सुख और उसकी प्राप्ति के उपाय'],
  savitri_satyavan: ['सावित्री और सत्यवान्', 'सावित्री और सत्यवान्'],
  satya_ki_sharan: ['सत्य की शरण से मुक्ति', 'सत्य की शरण से मुक्ति'],
  vyapar_sudhar: ['व्यापार सुधार की आवश्यकता', 'व्यापार सुधार की आवश्यकता'],
  naam_jap_sarvopari: ['ईश्वरसाक्षात्कार के लिये नाम-जप सर्वोपरि साधन है', 'ईश्वरसाक्षात्कार के लिये नाम-जप सर्वोपरि साधन है'],
  hamara_kartavya: ['हमारा कर्तव्य', 'हमारा कर्तव्य'],
  satsang_saar_baten: ['सत्संग की कुछ सार बातें', 'सत्संग की कुछ सार बातें'],
  prem_bhakti_prakash: ['श्रीप्रेमभक्तिप्रकाश', 'श्रीप्रेमभक्तिप्रकाश'],
  sachcha_guru: ['सच्चा गुरु कौन', 'सच्चा गुरु कौन'],
  ishwar_ko_kyon_manen: ['हम ईश्वर को क्यों मानें', 'हम ईश्वर को क्यों मानें'],
  manas_mukta: ['मानस-मुक्ता', 'मानस-मुक्ता'],
  vikas_ya_vinash: ['यह विकास है या विनाश जरा सोचिये', 'यह विकास है या विनाश जरा सोचिये'],
  yah_kaliyug: ['यह कलियुग है!', 'यह कलियुग है!'],
  ek_nayi_baat: ['एक नयी बात', 'एक नयी बात'],
  sansar_ka_asar: ['संसार का असर कैसे छूटे', 'संसार का असर कैसे छूटे'],
  sarvoch_pad: ['सर्वोच्च पद की प्राप्ति का साधन', 'सर्वोच्च पद की प्राप्ति का साधन'],
  ek_sant_ki_vasiyat: ['एक संत की वसीयत', 'एक संत की वसीयत'],
  saar_sangrah: ['सार संग्रह', 'सार संग्रह'],
  dharm_bhagavan: ['धर्म क्या है भगवान् क्या है', 'धर्म क्या है भगवान् क्या है'],
  gita_labh: ['गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित)', 'गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित)'],
  ache_bano_v3: ['अच्छे बनो', 'अच्छे बनो'],
  amrit_kan: ['सत्संग के अमृत कण', 'सत्संग के अमृत कण'],
  param_pita_prarthana: ['परम पिता से प्रार्थना', 'परम पिता से प्रार्थना']
};
const REPLACED = { ache_bano_v3: 'ache_bano_v2', dharm_bhagavan: 'dharm_kya_hai', gita_labh: 'tyag_se_bhagavatprapti' };   // part-book recordings these take over from
const UPLOADED = new Set('ananya_bhakti_kaise mahabharat_patra atmakalyan_upay shiksha_kahaniyan avagaman_mukti sadhana_path ramayan_patra mahatvapurna_chetavani amrit_vachan netron_mein_bhagavan prapti_yuktiyan kalyankari_baten dukhon_ka_abhav prapti_kathin_nahin bhagavan_kaise_milen janm_maran mahapurush_anubhav tyag_ki_mahima prem_ke_vash amulya_baten anand_kaise_mile sugam_sadhan jivan_uddeshya bhagavatprapti_kaise uddhar_kaise_ho vyavahar_sudhar guru_bina_mukti sahaj_sadhana bhagavannam mahatma_daya bhratri_prem sharanagati gopi_prem adarsh_deviyan satsang_vilakshanta samaj_sudhar balkon_ke_kartavya bal_shiksha govadh navadha_bhakti kalyan_marg hetu_rahit_sauhard sushila sanskriti_nari vividh_upay cinema radha_madhav paanch_sthan nal_damayanti stri_dharm_prashn anand_lahren brahmacharya matrishakti bhagavatprem kisan_gay murti_naamjap dayalu_avatar paralok_vairagya bhagavattattva nari_dharm swadhin prem_shok manav_seva_sangh main_ki_khoj sant_hridayodgar deen_dukhiyon man_ko_vash kalyankari_aacharan prabodhani divya_sandesh vivah_mein_dahej prarthana_tatha_pad dharm_ke_naam_par_paap mahapap_se_bacho chetavani shikha_dharan tu_hi_tu bhagavan_ki_daya durgati_se_bacho mere_nath geetokt_sannyas dhyanavastha_vartalap dhyan_manasik_puja sant_mahima sachcha_sukh savitri_satyavan satya_ki_sharan vyapar_sudhar naam_jap_sarvopari hamara_kartavya satsang_saar_baten prem_bhakti_prakash sachcha_guru ishwar_ko_kyon_manen manas_mukta vikas_ya_vinash yah_kaliyug ek_nayi_baat sansar_ka_asar sarvoch_pad ek_sant_ki_vasiyat saar_sangrah dharm_bhagavan gita_labh ache_bano_v3 amrit_kan param_pita_prarthana'.split(' '));   // on R2; the rest keep local links until uploaded
const SILENT = { amrit_vachan: ['ch04', 'ch05'] };   // recordings the user asked to drop (गजलगीता)
const web = process.argv.includes('--web'), check = process.argv.includes('--check');
const paragraphs = html => {
  const out = [];
  for (let m, re = /<p\b([^>]*)>([\s\S]*?)<\/p>/g; (m = re.exec(html));)
    out.push({ at: m.index + 2, attrs: m[1], cls: (m[1].match(/class="([^"]*)"/) || [])[1] || '',
      key: m[2].replace(/<[^>]+>/g, '').replace(/&[#\w]+;/g, '').replace(/[^\u0900-\u0963a-zA-Z]/g, '') });
  return out;
};
for (const [key, [source, target]] of Object.entries(PILOT)) {
  const dir = `assets/audio/${key}`, file = path.join(BOOKS, target + '.html');
  const base = web && UPLOADED.has(key) ? `https://media.swadhyay.app/media/audio/${key}` : dir;
  const units = JSON.parse(fs.readFileSync(path.join(ROOT, dir, 'paragraphs.json'), 'utf8'));
  const html = fs.readFileSync(file, 'utf8').replace(new RegExp(` data-audio="[^"]*audio/(?:${key}|${REPLACED[key] || key})/[^"]*"`, 'g'), '');
  const from = paragraphs(fs.readFileSync(path.join(BOOKS, source + '.html'), 'utf8')), to = paragraphs(html);
  const inserts = [], missed = [];
  let next = 0;
  for (const u of units) {
    if ((SILENT[key] || []).some(ch => u.file.startsWith(ch))) continue;   // no play button either
    if (!fs.existsSync(path.join(ROOT, dir, u.file))) throw new Error('missing recording ' + u.file);
    if (/^Heading/.test(from[u.p[0]].cls)) continue;
    const verse = /^Shlok|^Tavmev/i.test(from[u.p[0]].cls), s = from[verse ? u.p[u.p.length - 1] : u.p[0]];
    let i = to.findIndex((t, n) => n >= next && t.key === s.key);
    if (i < 0) i = to.findIndex(t => t.key === s.key);
    if (i < 0 || !s.key) { missed.push(u.file); continue; }
    next = i + 1;
    if (!/data-audio=/.test(to[i].attrs)) inserts.push({ at: to[i].at, file: `${base}/${u.file}` });
  }
  inserts.sort((a, b) => b.at - a.at);
  let out = html;
  for (const x of inserts) out = out.slice(0, x.at) + ` data-audio="${x.file}"` + out.slice(x.at);
  if (!check) fs.writeFileSync(file, out);
  console.log(key, `${units.length} recordings, ${inserts.length} marks, ${missed.length} not found`, missed.slice(0, 5).join(' '));
}

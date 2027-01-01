// Build the audio book section's data from the recordings.
//   node tools/build_audiobook.js
// Writes swadhyay-audiobook-data.js (the catalogue) and assets/data/audiobooks/<slug>/<n>-<hash>.json
// (each chapter's lines with their times, and the chapter's pages cut from the book file, which the player shows). A changed chapter gets a new file name, because /assets is cached for a year.
// To add a book, add an entry to BOOKS: `lines` is a script setting window.BOOK = [{title, full:[[seconds, text, newParagraph]], summary}],
// and the recordings are <audioDir>/chNN.mp3 and chNN_summary.mp3.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');

const BOOKS = [{
  slug: 'ache-bano',
  title: 'अच्छे बनो',
  author: 'स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/achhe-bano.jpg',
  bookFile: 'अच्छे बनो.html',                       // the same book in the library, for the "read the book" button
  lines: 'audio-player/ache_bano_v3_lines.js',
  audioDir: 'assets/audio/ache_bano_v3',
  web: 'https://media.swadhyay.app/media/audio/ache_bano_v3/'
}, {
  slug: 'adhyatmavishayak-patr',
  unit: 'पत्र',
  title: 'अध्यात्मविषयक पत्र',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/adhyatma-vishayak-patra.webp',
  bookFile: 'अध्यात्मविषयक पत्र.html',
  lines: 'audio-player/adhyatm_patr_lines.js',
  coverTrack: true,
  audioDir: 'assets/audio/adhyatm_patr',
  // the folder is not in the repository, so the site plays the uploaded copies
  web: 'https://media.swadhyay.app/media/audio/adhyatm_patr/'
}, {
  slug: 'anany-bhaktise-bhagavatprapti',
  title: 'अनन्य भक्तिसे भगवत्प्राप्ति',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/ananya-bhakti-se-bhagwatprapti.jpg',
  bookFile: 'अनन्य भक्तिसे भगवत्प्राप्ति.html',
  lines: 'audio-player/anany_lines.js',
  coverLines: 3,
  audioDir: 'assets/audio/anany_bhakti',
  web: 'https://media.swadhyay.app/media/audio/anany_bhakti/'
}, {
  slug: 'dharm-kya-hai',
  title: 'धर्म क्या है? भगवान् क्या है ?',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/dharm-kyaa-hai-bhagavaan-kyaa-hai.webp',
  bookFile: 'धर्म क्या है भगवान् क्या है.html',
  lines: 'audio-player/dharm_bhagavan_lines.js',
  audioDir: 'assets/audio/dharm_bhagavan',
  web: 'https://media.swadhyay.app/media/audio/dharm_bhagavan/',
  numberFrom: 1
}, {
  slug: 'geeta-padhne-ke-laabh',
  title: 'गीता पढ़ने के लाभ (त्याग से भगवत्प्राप्ति गजलगीता सहित)',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/geetaa-parhne-ke-laabh.webp',
  bookFile: 'गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित).html',
  lines: 'audio-player/gita_labh_lines.js',
  skip: [4],   // गजलगीता: no recording and no summary
  audioDir: 'assets/audio/gita_labh',
  web: 'https://media.swadhyay.app/media/audio/gita_labh/',
  numberFrom: 1
}, {
  slug: 'satsang-ke-amrit-kan',
  title: 'सत्संग के अमृत कण',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/satsng-ke-amrit-kan.webp',
  bookFile: 'सत्संग के अमृत कण.html',
  lines: 'audio-player/amrit_kan_lines.js',
  audioDir: 'assets/audio/amrit_kan',
  web: 'https://media.swadhyay.app/media/audio/amrit_kan/',
  numberFrom: 1
}, {
  slug: 'param-pita-se-prarthana',
  title: 'परम पिता से प्रार्थना',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/param-pitaa-se-praarthanaa.webp',
  bookFile: 'परम पिता से प्रार्थना.html',
  lines: 'audio-player/param_pita_prarthana_lines.js',
  audioDir: 'assets/audio/param_pita_prarthana',
  web: 'https://media.swadhyay.app/media/audio/param_pita_prarthana/',
  numberFrom: 1
}, {
  slug: 'sachcha-guru',
  title: 'सच्चा गुरु कौन',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/sachchaa-guru-kaun.webp',
  bookFile: 'सच्चा गुरु कौन.html',
  lines: 'audio-player/sachcha_guru_lines.js',
  audioDir: 'assets/audio/sachcha_guru',
  web: 'https://media.swadhyay.app/media/audio/sachcha_guru/',
  numberFrom: 1
}, {
  slug: 'ishwar-ko-kyon-manen',
  title: 'हम ईश्वर को क्यों मानें',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/ham-eeshvar-ko-kyon-maanen.webp',
  bookFile: 'हम ईश्वर को क्यों मानें.html',
  lines: 'audio-player/ishwar_ko_kyon_manen_lines.js',
  audioDir: 'assets/audio/ishwar_ko_kyon_manen',
  web: 'https://media.swadhyay.app/media/audio/ishwar_ko_kyon_manen/',
  numberFrom: 1
}, {
  slug: 'manas-mukta',
  title: 'मानस-मुक्ता',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/manas-mukta.webp',
  bookFile: 'मानस-मुक्ता.html',
  lines: 'audio-player/manas_mukta_lines.js',
  audioDir: 'assets/audio/manas_mukta',
  web: 'https://media.swadhyay.app/media/audio/manas_mukta/',
  numberFrom: 1
}, {
  slug: 'vikas-ya-vinash',
  title: 'यह विकास है या विनाश जरा सोचिये',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/yah-vikaas-hai-yaa-vinaash-jaraa-sochiye.webp',
  bookFile: 'यह विकास है या विनाश जरा सोचिये.html',
  lines: 'audio-player/vikas_ya_vinash_lines.js',
  audioDir: 'assets/audio/vikas_ya_vinash',
  web: 'https://media.swadhyay.app/media/audio/vikas_ya_vinash/',
  numberFrom: 1
}, {
  slug: 'yah-kaliyug',
  title: 'यह कलियुग है!',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/yah-kaliyug-hai.webp',
  bookFile: 'यह कलियुग है!.html',
  lines: 'audio-player/yah_kaliyug_lines.js',
  audioDir: 'assets/audio/yah_kaliyug',
  web: 'https://media.swadhyay.app/media/audio/yah_kaliyug/'
}, {
  slug: 'ek-nayi-baat',
  title: 'एक नयी बात',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/ek-nayee-baat.webp',
  bookFile: 'एक नयी बात.html',
  lines: 'audio-player/ek_nayi_baat_lines.js',
  audioDir: 'assets/audio/ek_nayi_baat',
  web: 'https://media.swadhyay.app/media/audio/ek_nayi_baat/',
  numberFrom: 1
}, {
  slug: 'sansar-ka-asar',
  title: 'संसार का असर कैसे छूटे',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/snsaar-kaa-asar-kaise-chhoote.webp',
  bookFile: 'संसार का असर कैसे छूटे.html',
  lines: 'audio-player/sansar_ka_asar_lines.js',
  audioDir: 'assets/audio/sansar_ka_asar',
  web: 'https://media.swadhyay.app/media/audio/sansar_ka_asar/',
  numberFrom: 1
}, {
  slug: 'sarvoch-pad',
  title: 'सर्वोच्च पद की प्राप्ति का साधन',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/sarvochch-pad-kee-praapti-kaa-saadhan.webp',
  bookFile: 'सर्वोच्च पद की प्राप्ति का साधन.html',
  lines: 'audio-player/sarvoch_pad_lines.js',
  audioDir: 'assets/audio/sarvoch_pad',
  web: 'https://media.swadhyay.app/media/audio/sarvoch_pad/',
  numberFrom: 1
}, {
  slug: 'ek-sant-ki-vasiyat',
  title: 'एक संत की वसीयत',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/ek-snt-kee-vaseeyat.webp',
  bookFile: 'एक संत की वसीयत.html',
  lines: 'audio-player/ek_sant_ki_vasiyat_lines.js',
  audioDir: 'assets/audio/ek_sant_ki_vasiyat',
  web: 'https://media.swadhyay.app/media/audio/ek_sant_ki_vasiyat/',
  numberFrom: 1
}, {
  slug: 'saar-sangrah',
  title: 'सार संग्रह',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/saar-sngrah.webp',
  bookFile: 'सार संग्रह.html',
  lines: 'audio-player/saar_sangrah_lines.js',
  skip: [7],
  audioDir: 'assets/audio/saar_sangrah',
  web: 'https://media.swadhyay.app/media/audio/saar_sangrah/',
  numberFrom: 1
}, {
  slug: 'dhyan-manasik-puja',
  title: 'ध्यान और मानसिक पूजा',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/dhyaan-aur-maanasik-poojaa.webp',
  bookFile: 'ध्यान और मानसिक पूजा.html',
  lines: 'audio-player/dhyan_manasik_puja_lines.js',
  audioDir: 'assets/audio/dhyan_manasik_puja',
  web: 'https://media.swadhyay.app/media/audio/dhyan_manasik_puja/',
  numberFrom: 1
}, {
  slug: 'sant-mahima',
  title: 'संत महिमा',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/snt-mahimaa.webp',
  bookFile: 'संत महिमा.html',
  lines: 'audio-player/sant_mahima_lines.js',
  audioDir: 'assets/audio/sant_mahima',
  web: 'https://media.swadhyay.app/media/audio/sant_mahima/',
  numberFrom: 1
}, {
  slug: 'sachcha-sukh',
  title: 'सच्चा सुख और उसकी प्राप्ति के उपाय',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/sachchaa-sukh-aur-usakee-praapti-ke-upaay.webp',
  bookFile: 'सच्चा सुख और उसकी प्राप्ति के उपाय.html',
  lines: 'audio-player/sachcha_sukh_lines.js',
  audioDir: 'assets/audio/sachcha_sukh',
  web: 'https://media.swadhyay.app/media/audio/sachcha_sukh/',
  numberFrom: 1
}, {
  slug: 'savitri-satyavan',
  title: 'सावित्री और सत्यवान्',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/saavitree-aur-satyavaan.webp',
  bookFile: 'सावित्री और सत्यवान्.html',
  lines: 'audio-player/savitri_satyavan_lines.js',
  audioDir: 'assets/audio/savitri_satyavan',
  web: 'https://media.swadhyay.app/media/audio/savitri_satyavan/',
  numberFrom: 1
}, {
  slug: 'satya-ki-sharan',
  title: 'सत्य की शरण से मुक्ति',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/saty-kee-sharan-se-mukti.svg',
  bookFile: 'सत्य की शरण से मुक्ति.html',
  lines: 'audio-player/satya_ki_sharan_lines.js',
  audioDir: 'assets/audio/satya_ki_sharan',
  web: 'https://media.swadhyay.app/media/audio/satya_ki_sharan/',
  numberFrom: 1
}, {
  slug: 'vyapar-sudhar',
  title: 'व्यापार सुधार की आवश्यकता',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/vyaapaar-sudhaar-kee-aavashyakataa.webp',
  bookFile: 'व्यापार सुधार की आवश्यकता.html',
  lines: 'audio-player/vyapar_sudhar_lines.js',
  audioDir: 'assets/audio/vyapar_sudhar',
  web: 'https://media.swadhyay.app/media/audio/vyapar_sudhar/',
  numberFrom: 1
}, {
  slug: 'naam-jap-sarvopari',
  title: 'ईश्वरसाक्षात्कार के लिये नाम-जप सर्वोपरि साधन है',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/eeshvarasaakshaatkaar-ke-liye-naam-jap-sarvopari-saadhan-hai.webp',
  bookFile: 'ईश्वरसाक्षात्कार के लिये नाम-जप सर्वोपरि साधन है.html',
  lines: 'audio-player/naam_jap_sarvopari_lines.js',
  audioDir: 'assets/audio/naam_jap_sarvopari',
  web: 'https://media.swadhyay.app/media/audio/naam_jap_sarvopari/',
  numberFrom: 1
}, {
  slug: 'hamara-kartavya',
  title: 'हमारा कर्तव्य',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/hamaaraa-kartavy.svg',
  bookFile: 'हमारा कर्तव्य.html',
  lines: 'audio-player/hamara_kartavya_lines.js',
  audioDir: 'assets/audio/hamara_kartavya',
  web: 'https://media.swadhyay.app/media/audio/hamara_kartavya/',
  numberFrom: 1
}, {
  slug: 'satsang-saar-baten',
  title: 'सत्संग की कुछ सार बातें',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/satsng-kee-kuchh-saar-baaten.webp',
  bookFile: 'सत्संग की कुछ सार बातें.html',
  lines: 'audio-player/satsang_saar_baten_lines.js',
  audioDir: 'assets/audio/satsang_saar_baten',
  web: 'https://media.swadhyay.app/media/audio/satsang_saar_baten/',
  numberFrom: 1
}, {
  slug: 'prem-bhakti-prakash',
  title: 'श्रीप्रेमभक्तिप्रकाश',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/shreepremabhaktiprakaash.webp',
  bookFile: 'श्रीप्रेमभक्तिप्रकाश.html',
  lines: 'audio-player/prem_bhakti_prakash_lines.js',
  audioDir: 'assets/audio/prem_bhakti_prakash',
  web: 'https://media.swadhyay.app/media/audio/prem_bhakti_prakash/',
  numberFrom: 1
}, {
  slug: 'dharm-ke-naam-par-paap',
  title: 'धर्म के नाम पर पाप',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/dharm-ke-naam-par-paap.webp',
  bookFile: 'धर्म के नाम पर पाप.html',
  lines: 'audio-player/dharm_ke_naam_par_paap_lines.js',
  audioDir: 'assets/audio/dharm_ke_naam_par_paap',
  web: 'https://media.swadhyay.app/media/audio/dharm_ke_naam_par_paap/',
  numberFrom: 1
}, {
  slug: 'mahapap-se-bacho',
  title: 'महापाप से बचो',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/mahaapaap-se-bacho.webp',
  bookFile: 'महापाप से बचो.html',
  lines: 'audio-player/mahapap_se_bacho_lines.js',
  audioDir: 'assets/audio/mahapap_se_bacho',
  web: 'https://media.swadhyay.app/media/audio/mahapap_se_bacho/',
  numberFrom: 1
}, {
  slug: 'chetavani',
  title: 'चेतावनी और सामयिक चेतावनी',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/chetaavanee-aur-saamayik-chetaavanee.webp',
  bookFile: 'चेतावनी और सामयिक चेतावनी.html',
  lines: 'audio-player/chetavani_lines.js',
  audioDir: 'assets/audio/chetavani',
  web: 'https://media.swadhyay.app/media/audio/chetavani/',
  numberFrom: 1
}, {
  slug: 'shikha-dharan',
  title: 'शिखा (चोटी) धारणकी आवश्यकता',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/shikha-dharan.svg',
  bookFile: 'शिखा (चोटी) धारणकी आवश्यकता.html',
  lines: 'audio-player/shikha_dharan_lines.js',
  audioDir: 'assets/audio/shikha_dharan',
  web: 'https://media.swadhyay.app/media/audio/shikha_dharan/',
  numberFrom: 1
}, {
  slug: 'tu-hi-tu',
  title: 'तू ही तू',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/too-hee-too.webp',
  bookFile: 'तू ही तू.html',
  lines: 'audio-player/tu_hi_tu_lines.js',
  audioDir: 'assets/audio/tu_hi_tu',
  web: 'https://media.swadhyay.app/media/audio/tu_hi_tu/',
  numberFrom: 1
}, {
  slug: 'bhagavan-ki-daya',
  title: 'भगवान् की दया',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavaan-kee-dayaa.webp',
  bookFile: 'भगवान् की दया.html',
  lines: 'audio-player/bhagavan_ki_daya_lines.js',
  audioDir: 'assets/audio/bhagavan_ki_daya',
  web: 'https://media.swadhyay.app/media/audio/bhagavan_ki_daya/',
  numberFrom: 1
}, {
  slug: 'durgati-se-bacho',
  title: 'दुर्गति से बचो',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/durgati-se-bacho.webp',
  bookFile: 'दुर्गति से बचो.html',
  lines: 'audio-player/durgati_se_bacho_lines.js',
  audioDir: 'assets/audio/durgati_se_bacho',
  web: 'https://media.swadhyay.app/media/audio/durgati_se_bacho/',
  numberFrom: 1
}, {
  slug: 'mere-nath',
  title: 'मेरे नाथ! मेरे प्रभो',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/mere-nath-mere-prabho.webp',
  bookFile: 'मेरे नाथ! मेरे प्रभो.html',
  lines: 'audio-player/mere_nath_lines.js',
  audioDir: 'assets/audio/mere_nath',
  web: 'https://media.swadhyay.app/media/audio/mere_nath/',
  numberFrom: 1
}, {
  slug: 'geetokt-sannyas',
  title: 'गीतोक्त संन्यास या सांख्ययोग का स्वरूप',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/geetokt-snnyaas-yaa-saankhyayog-kaa-svaroop.webp',
  bookFile: 'गीतोक्त संन्यास या सांख्ययोग का स्वरूप.html',
  lines: 'audio-player/geetokt_sannyas_lines.js',
  audioDir: 'assets/audio/geetokt_sannyas',
  web: 'https://media.swadhyay.app/media/audio/geetokt_sannyas/',
  numberFrom: 1
}, {
  slug: 'dhyanavastha-vartalap',
  title: 'ध्यानावस्था में प्रभु से वार्तालाप',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/dhyaanaavasthaa-men-prabhu-se-vaartaalaap.webp',
  bookFile: 'ध्यानावस्था में प्रभु से वार्तालाप.html',
  lines: 'audio-player/dhyanavastha_vartalap_lines.js',
  audioDir: 'assets/audio/dhyanavastha_vartalap',
  web: 'https://media.swadhyay.app/media/audio/dhyanavastha_vartalap/',
  numberFrom: 1
}, {
  slug: 'manav-seva-sangh',
  title: 'मानव सेवा संघ परिचय',
  author: 'स्वामी शरणानन्द जी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/manav-seva-sangh.svg',
  bookFile: 'मानव सेवा संघ परिचय.html',
  lines: 'audio-player/manav_seva_sangh_lines.js',
  audioDir: 'assets/audio/manav_seva_sangh',
  web: 'https://media.swadhyay.app/media/audio/manav_seva_sangh/',
  numberFrom: 1
}, {
  slug: 'main-ki-khoj',
  title: 'मैं की खोज',
  author: 'स्वामी शरणानन्द जी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/main-ki-khoj.svg',
  bookFile: 'मैं की खोज.html',
  lines: 'audio-player/main_ki_khoj_lines.js',
  audioDir: 'assets/audio/main_ki_khoj',
  web: 'https://media.swadhyay.app/media/audio/main_ki_khoj/',
  numberFrom: 1
}, {
  slug: 'sant-hridayodgar',
  title: 'सन्त हृदयोद्गार',
  author: 'स्वामी शरणानन्द जी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/sant-hridayodgar.svg',
  bookFile: 'सन्त हृदयोद्गार.html',
  lines: 'audio-player/sant_hridayodgar_lines.js',
  audioDir: 'assets/audio/sant_hridayodgar',
  web: 'https://media.swadhyay.app/media/audio/sant_hridayodgar/',
  numberFrom: 1
}, {
  slug: 'deen-dukhiyon',
  title: 'दीन-दुखियों के प्रति कर्तव्य',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/deen-dukhiyon-ke-prati-kartavy.webp',
  bookFile: 'दीन-दुखियों के प्रति कर्तव्य.html',
  lines: 'audio-player/deen_dukhiyon_lines.js',
  audioDir: 'assets/audio/deen_dukhiyon',
  web: 'https://media.swadhyay.app/media/audio/deen_dukhiyon/',
  numberFrom: 1
}, {
  slug: 'man-ko-vash',
  title: 'मन को वश करने के कुछ उपाय',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/man-ko-vash-karane-ke-kuchh-upaay.webp',
  bookFile: 'मन को वश करने के कुछ उपाय.html',
  lines: 'audio-player/man_ko_vash_lines.js',
  audioDir: 'assets/audio/man_ko_vash',
  web: 'https://media.swadhyay.app/media/audio/man_ko_vash/',
  numberFrom: 1
}, {
  slug: 'kalyankari-aacharan',
  title: 'कल्याणकारी आचरण',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/kalyaanakaaree-aacharan.webp',
  bookFile: 'कल्याणकारी आचरण.html',
  lines: 'audio-player/kalyankari_aacharan_lines.js',
  audioDir: 'assets/audio/kalyankari_aacharan',
  web: 'https://media.swadhyay.app/media/audio/kalyankari_aacharan/'
}, {
  slug: 'prabodhani',
  title: 'प्रबोधनी',
  author: 'स्वामी शरणानन्द जी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/prabodhani.svg',
  bookFile: 'प्रबोधनी.html',
  lines: 'audio-player/prabodhani_lines.js',
  audioDir: 'assets/audio/prabodhani',
  web: 'https://media.swadhyay.app/media/audio/prabodhani/',
  numberFrom: 1
}, {
  slug: 'divya-sandesh',
  title: 'दिव्य सन्देश',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/divy-sandesh.webp',
  bookFile: 'दिव्य सन्देश.html',
  lines: 'audio-player/divya_sandesh_lines.js',
  audioDir: 'assets/audio/divya_sandesh',
  web: 'https://media.swadhyay.app/media/audio/divya_sandesh/',
  numberFrom: 1
}, {
  slug: 'vivah-mein-dahej',
  title: 'विवाह में दहेज',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/vivaah-men-dahej.webp',
  bookFile: 'विवाह में दहेज.html',
  lines: 'audio-player/vivah_mein_dahej_lines.js',
  audioDir: 'assets/audio/vivah_mein_dahej',
  web: 'https://media.swadhyay.app/media/audio/vivah_mein_dahej/'
}, {
  slug: 'prarthana-tatha-pad',
  title: 'प्रार्थना तथा पद',
  author: 'स्वामी शरणानन्द जी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/prarthana-tatha-pad.svg',
  bookFile: 'प्रार्थना तथा पद.html',
  lines: 'audio-player/prarthana_tatha_pad_lines.js',
  audioDir: 'assets/audio/prarthana_tatha_pad',
  web: 'https://media.swadhyay.app/media/audio/prarthana_tatha_pad/',
  numberFrom: 1
}, {
  slug: 'paralok-vairagya',
  title: 'परलोक और पुनर्जन्म एवं वैराग्य',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/paralok-punarjanm-vairagya.webp',
  bookFile: 'परलोक और पुनर्जन्म एवं वैराग्य.html',
  lines: 'audio-player/paralok_vairagya_lines.js',
  audioDir: 'assets/audio/paralok_vairagya',
  web: 'https://media.swadhyay.app/media/audio/paralok_vairagya/',
  numberFrom: 1
}, {
  slug: 'bhagavattattva',
  title: 'भगवत्तत्त्व',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavattattv.webp',
  bookFile: 'भगवत्तत्त्व.html',
  lines: 'audio-player/bhagavattattva_lines.js',
  audioDir: 'assets/audio/bhagavattattva',
  web: 'https://media.swadhyay.app/media/audio/bhagavattattva/'
}, {
  slug: 'nari-dharm',
  title: 'नारी धर्म',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/naaree-dharm.webp',
  bookFile: 'नारी धर्म.html',
  lines: 'audio-player/nari_dharm_lines.js',
  audioDir: 'assets/audio/nari_dharm',
  web: 'https://media.swadhyay.app/media/audio/nari_dharm/'
}, {
  slug: 'swadhin',
  title: 'स्वाधीन कैसे बनें',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/svaadheen-kaise-banen.webp',
  bookFile: 'स्वाधीन कैसे बनें.html',
  lines: 'audio-player/swadhin_lines.js',
  audioDir: 'assets/audio/swadhin',
  web: 'https://media.swadhyay.app/media/audio/swadhin/'
}, {
  slug: 'prem-shok',
  title: 'प्रेमका सच्चा स्वरूप और शोकनाशके उपाय',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/prem-kaa-sachchaa-svaroop.webp',
  bookFile: 'प्रेमका सच्चा स्वरूप और शोकनाशके उपाय.html',
  lines: 'audio-player/prem_shok_lines.js',
  audioDir: 'assets/audio/prem_shok',
  web: 'https://media.swadhyay.app/media/audio/prem_shok/',
  numberFrom: 1
}, {
  slug: 'matrishakti',
  title: 'मातृशक्ति का घोर अपमान',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/maatrishakti-kaa-ghor-apamaan.webp',
  bookFile: 'मातृशक्ति का घोर अपमान.html',
  lines: 'audio-player/matrishakti_lines.js',
  audioDir: 'assets/audio/matrishakti',
  web: 'https://media.swadhyay.app/media/audio/matrishakti/'
}, {
  slug: 'bhagavatprem',
  title: 'भगवत्प्रेमकी प्राप्ति कैसे हो',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavatpremakee-praapti-kaise-ho.webp',
  bookFile: 'भगवत्प्रेमकी प्राप्ति कैसे हो.html',
  lines: 'audio-player/bhagavatprem_lines.js',
  audioDir: 'assets/audio/bhagavatprem',
  web: 'https://media.swadhyay.app/media/audio/bhagavatprem/',
  numberFrom: 1
}, {
  slug: 'kisan-gay',
  title: 'किसान और गाय',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/kisaan-aur-gaay.webp',
  bookFile: 'किसान और गाय.html',
  lines: 'audio-player/kisan_gay_lines.js',
  audioDir: 'assets/audio/kisan_gay',
  web: 'https://media.swadhyay.app/media/audio/kisan_gay/',
  numberFrom: 1
}, {
  slug: 'murti-naamjap',
  title: 'मूर्तिपूजा-नाम-जपकी महिमा',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/moortipoojaa-naam-japakee-mahimaa.webp',
  bookFile: 'मूर्तिपूजा-नाम-जपकी महिमा.html',
  lines: 'audio-player/murti_naamjap_lines.js',
  audioDir: 'assets/audio/murti_naamjap',
  web: 'https://media.swadhyay.app/media/audio/murti_naamjap/',
  numberFrom: 1
}, {
  slug: 'dayalu-avatar',
  title: 'ईश्वर दयालु और न्यायकारी है और अवतार का सिद्धान्त',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/ishwar-dayalu-avatar-siddhant.webp',
  bookFile: 'ईश्वर दयालु और न्यायकारी है और अवतार का सिद्धान्त.html',
  lines: 'audio-player/dayalu_avatar_lines.js',
  audioDir: 'assets/audio/dayalu_avatar',
  web: 'https://media.swadhyay.app/media/audio/dayalu_avatar/',
  numberFrom: 1
}, {
  slug: 'paanch-sthan',
  title: 'भगवान् के रहने के पाँच स्थान',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavaan-ke-rahane-ke-paanch-sthaan.webp',
  bookFile: 'भगवान_् के रहने के पाँच स्थान.html',
  lines: 'audio-player/paanch_sthan_lines.js',
  audioDir: 'assets/audio/paanch_sthan',
  web: 'https://media.swadhyay.app/media/audio/paanch_sthan/'
}, {
  slug: 'nal-damayanti',
  title: 'नल दमयन्ती',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/nal-damayantee.webp',
  bookFile: 'नल दमयन्ती.html',
  lines: 'audio-player/nal_damayanti_lines.js',
  audioDir: 'assets/audio/nal_damayanti',
  web: 'https://media.swadhyay.app/media/audio/nal_damayanti/'
}, {
  slug: 'stri-dharm-prashn',
  title: 'स्त्री धर्म प्रश्नोत्तरी',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/stree-dharm-prashnottaree.webp',
  bookFile: 'स्त्री धर्म प्रश्नोत्तरी.html',
  lines: 'audio-player/stri_dharm_prashn_lines.js',
  audioDir: 'assets/audio/stri_dharm_prashn',
  web: 'https://media.swadhyay.app/media/audio/stri_dharm_prashn/',
  numberFrom: 1
}, {
  slug: 'anand-lahren',
  title: 'आनन्द की लहरें',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/aanand-kee-laharen.webp',
  bookFile: 'आनन्द की लहरें.html',
  lines: 'audio-player/anand_lahren_lines.js',
  audioDir: 'assets/audio/anand_lahren',
  web: 'https://media.swadhyay.app/media/audio/anand_lahren/',
  numberFrom: 1
}, {
  slug: 'brahmacharya',
  title: 'ब्रह्मचर्य',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/brahmacharya.svg',
  bookFile: 'ब्रह्मचर्य.html',
  lines: 'audio-player/brahmacharya_lines.js',
  audioDir: 'assets/audio/brahmacharya',
  web: 'https://media.swadhyay.app/media/audio/brahmacharya/',
  numberFrom: 1
}, {
  slug: 'sushila',
  title: 'आदर्श नारी सुशीला',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/adarsh-nari-sushila.webp',
  bookFile: 'आदर्श नारी सुशीला.html',
  lines: 'audio-player/sushila_lines.js',
  audioDir: 'assets/audio/sushila',
  web: 'https://media.swadhyay.app/media/audio/sushila/',
  numberFrom: 1
}, {
  slug: 'sanskriti-nari',
  title: 'भारतीय संस्कृति तथा शास्त्रों में नारी धर्म',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhaarateey-snskriti-tathaa-shaastron-men-naaree-dharm.webp',
  bookFile: 'भारतीय संस्कृति तथा शास्त्रों में नारी धर्म.html',
  lines: 'audio-player/sanskriti_nari_lines.js',
  audioDir: 'assets/audio/sanskriti_nari',
  web: 'https://media.swadhyay.app/media/audio/sanskriti_nari/',
  numberFrom: 1
}, {
  slug: 'vividh-upay',
  title: 'भगवत्प्राप्ति के विविध उपाय',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavatpraapti-ke-vividh-upaay.webp',
  bookFile: 'भगवत्प्राप्ति के विविध उपाय.html',
  lines: 'audio-player/vividh_upay_lines.js',
  audioDir: 'assets/audio/vividh_upay',
  web: 'https://media.swadhyay.app/media/audio/vividh_upay/',
  numberFrom: 1
}, {
  slug: 'cinema',
  title: 'सिनेमा – मनोरञ्जन या विनाश का साधन',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/sinemaa-manoranyjan-yaa-vinaash-kaa-saadhan.webp',
  bookFile: 'सिनेमा – मनोरञ्जन या विनाश का साधन.html',
  lines: 'audio-player/cinema_lines.js',
  audioDir: 'assets/audio/cinema',
  web: 'https://media.swadhyay.app/media/audio/cinema/',
  numberFrom: 1
}, {
  slug: 'radha-madhav',
  title: 'श्रीराधा माधव रस सुधा (षोडश गीत)',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/shreeraadhaa-maadhav-ras-sudhaa-shodash-geet.webp',
  bookFile: 'श्रीराधा माधव रस सुधा (षोडश गीत).html',
  lines: 'audio-player/radha_madhav_lines.js',
  audioDir: 'assets/audio/radha_madhav',
  web: 'https://media.swadhyay.app/media/audio/radha_madhav/',
  numberFrom: 1
}, {
  slug: 'navadha-bhakti',
  title: 'नवधा भक्ति',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/navadhaa-bhakti.webp',
  bookFile: 'नवधा भक्ति.html',
  lines: 'audio-player/navadha_bhakti_lines.js',
  audioDir: 'assets/audio/navadha_bhakti',
  web: 'https://media.swadhyay.app/media/audio/navadha_bhakti/'
}, {
  slug: 'kalyan-marg',
  title: 'जीवनोपयोगी कल्याण मार्ग',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/jeevanopayogee-kalyaan-maarg.webp',
  bookFile: 'जीवनोपयोगी कल्याण मार्ग.html',
  lines: 'audio-player/kalyan_marg_lines.js',
  audioDir: 'assets/audio/kalyan_marg',
  web: 'https://media.swadhyay.app/media/audio/kalyan_marg/'
}, {
  slug: 'hetu-rahit-sauhard',
  title: 'भगवान् का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavaan-kaa-hetu-rahit-sauhaard.webp',
  bookFile: 'भगवान् का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं.html',
  lines: 'audio-player/hetu_rahit_sauhard_lines.js',
  audioDir: 'assets/audio/hetu_rahit_sauhard',
  web: 'https://media.swadhyay.app/media/audio/hetu_rahit_sauhard/',
  numberFrom: 1
}, {
  slug: 'balkon-ke-kartavya',
  title: 'बालकों के कर्तव्य',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/baalakon-ke-kartavy.webp',
  bookFile: 'बालकों के कर्तव्य.html',
  lines: 'audio-player/balkon_ke_kartavya_lines.js',
  audioDir: 'assets/audio/balkon_ke_kartavya',
  web: 'https://media.swadhyay.app/media/audio/balkon_ke_kartavya/'
}, {
  slug: 'bal-shiksha',
  title: 'बाल शिक्षा',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/baal-shikshaa.webp',
  bookFile: 'बाल शिक्षा.html',
  lines: 'audio-player/bal_shiksha_lines.js',
  audioDir: 'assets/audio/bal_shiksha',
  web: 'https://media.swadhyay.app/media/audio/bal_shiksha/',
  numberFrom: 1
}, {
  slug: 'govadh',
  title: 'गोवध भारतका कलंक एवं गायका माहात्म्य',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/govadh-bhaarat-kaa-kalnk.webp',
  bookFile: 'गोवध भारतका कलंक एवं गायका माहात्म्य.html',
  lines: 'audio-player/govadh_lines.js',
  audioDir: 'assets/audio/govadh',
  web: 'https://media.swadhyay.app/media/audio/govadh/',
  numberFrom: 1
}, {
  slug: 'adarsh-deviyan',
  title: 'आदर्श देवियाँ',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/adarsh-deviyan.webp',
  bookFile: 'आदर्श देवियाँ.html',
  lines: 'audio-player/adarsh_deviyan_lines.js',
  audioDir: 'assets/audio/adarsh_deviyan',
  web: 'https://media.swadhyay.app/media/audio/adarsh_deviyan/'
}, {
  slug: 'satsang-vilakshanta',
  title: 'सत्संग की विलक्षणता',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/satsng-kee-vilakshanataa.webp',
  bookFile: 'सत्संग की विलक्षणता.html',
  lines: 'audio-player/satsang_vilakshanta_lines.js',
  audioDir: 'assets/audio/satsang_vilakshanta',
  web: 'https://media.swadhyay.app/media/audio/satsang_vilakshanta/'
}, {
  slug: 'samaj-sudhar',
  title: 'समाज सुधार',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/samaj-sudhar.svg',
  bookFile: 'समाज सुधार.html',
  lines: 'audio-player/samaj_sudhar_lines.js',
  audioDir: 'assets/audio/samaj_sudhar',
  web: 'https://media.swadhyay.app/media/audio/samaj_sudhar/',
  numberFrom: 1
}, {
  slug: 'sharanagati',
  title: 'शरणागति',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/sharanaagati.webp',
  bookFile: 'शरणागति.html',
  lines: 'audio-player/sharanagati_lines.js',
  audioDir: 'assets/audio/sharanagati',
  web: 'https://media.swadhyay.app/media/audio/sharanagati/',
  numberFrom: 1
}, {
  slug: 'gopi-prem',
  title: 'गोपी प्रेम',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/gopee-prem.webp',
  bookFile: 'गोपी प्रेम.html',
  lines: 'audio-player/gopi_prem_lines.js',
  audioDir: 'assets/audio/gopi_prem',
  web: 'https://media.swadhyay.app/media/audio/gopi_prem/',
  numberFrom: 1
}, {
  slug: 'bhratri-prem',
  title: 'आदर्श भ्रातृ प्रेम',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/adarsh-bhratri-prem.webp',
  bookFile: 'आदर्श भ्रातृ प्रेम.html',
  lines: 'audio-player/bhratri_prem_lines.js',
  audioDir: 'assets/audio/bhratri_prem',
  web: 'https://media.swadhyay.app/media/audio/bhratri_prem/'
}, {
  slug: 'mahatma-daya',
  title: 'महात्माओं की अहैतु की दया',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/mahaatmaaon-kee-ahaitu-kee-dayaa.webp',
  bookFile: 'महात्माओं की अहैतु की दया.html',
  lines: 'audio-player/mahatma_daya_lines.js',
  audioDir: 'assets/audio/mahatma_daya',
  web: 'https://media.swadhyay.app/media/audio/mahatma_daya/'
}, {
  slug: 'guru-bina-mukti',
  title: 'क्या गुरु बिना मुक्ति नहीं',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/kyaa-guru-binaa-mukti-naheen.webp',
  bookFile: 'क्या गुरु बिना मुक्ति नहीं.html',
  lines: 'audio-player/guru_bina_mukti_lines.js',
  audioDir: 'assets/audio/guru_bina_mukti',
  web: 'https://media.swadhyay.app/media/audio/guru_bina_mukti/'
}, {
  slug: 'sahaj-sadhana',
  title: 'सहज साधना',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/sahaj-saadhanaa.webp',
  bookFile: 'सहज साधना.html',
  lines: 'audio-player/sahaj_sadhana_lines.js',
  audioDir: 'assets/audio/sahaj_sadhana',
  web: 'https://media.swadhyay.app/media/audio/sahaj_sadhana/',
  numberFrom: 1
}, {
  slug: 'bhagavannam',
  title: 'श्रीभगवन्नाम',
  author: 'श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार',
  category: 'प्रवचन',
  cover: 'assets/covers/shreebhagavannaam.webp',
  bookFile: 'श्रीभगवन्नाम.html',
  lines: 'audio-player/bhagavannam_lines.js',
  audioDir: 'assets/audio/bhagavannam',
  web: 'https://media.swadhyay.app/media/audio/bhagavannam/',
  numberFrom: 1
}, {
  slug: 'uddhar-kaise-ho',
  unit: 'पत्र',
  title: 'उद्धार कैसे हो',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/uddhaar-kaise-ho.webp',
  bookFile: 'उद्धार कैसे हो.html',
  lines: 'audio-player/uddhar_kaise_ho_lines.js',
  audioDir: 'assets/audio/uddhar_kaise_ho',
  web: 'https://media.swadhyay.app/media/audio/uddhar_kaise_ho/'
}, {
  slug: 'vyavahar-sudhar',
  title: 'व्यवहार सुधार और परमार्थ',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/vyavahaar-sudhaar-aur-paramaarth.webp',
  bookFile: 'व्यवहार सुधार और परमार्थ.html',
  lines: 'audio-player/vyavahar_sudhar_lines.js',
  audioDir: 'assets/audio/vyavahar_sudhar',
  web: 'https://media.swadhyay.app/media/audio/vyavahar_sudhar/',
  numberFrom: 1
}, {
  slug: 'jivan-uddeshya',
  title: 'मनुष्य जीवन का उद्देश्य',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/manushy-jeevan-kaa-uddeshy.webp',
  bookFile: 'मनुष्य जीवन का उद्देश्य.html',
  lines: 'audio-player/jivan_uddeshya_lines.js',
  audioDir: 'assets/audio/jivan_uddeshya',
  web: 'https://media.swadhyay.app/media/audio/jivan_uddeshya/',
  numberFrom: 1
}, {
  slug: 'bhagavatprapti-kaise',
  title: 'भगवत्प्राप्ति कैसे ह',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavatpraapti-kaise-h.webp',
  bookFile: 'भगवत्प्राप्ति कैसे ह.html',
  lines: 'audio-player/bhagavatprapti_kaise_lines.js',
  audioDir: 'assets/audio/bhagavatprapti_kaise',
  web: 'https://media.swadhyay.app/media/audio/bhagavatprapti_kaise/',
  numberFrom: 1
}, {
  slug: 'anand-kaise-mile',
  title: 'आनन्द कैसे मिले',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/aanand-kaise-mile.webp',
  bookFile: 'आनन्द कैसे मिले.html',
  lines: 'audio-player/anand_kaise_mile_lines.js',
  audioDir: 'assets/audio/anand_kaise_mile',
  web: 'https://media.swadhyay.app/media/audio/anand_kaise_mile/'
}, {
  slug: 'sugam-sadhan',
  title: 'भगवत्प्राप्ति के सुगम साधन',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavatpraapti-ke-sugam-saadhan.webp',
  bookFile: 'भगवत्प्राप्ति के सुगम साधन.html',
  lines: 'audio-player/sugam_sadhan_lines.js',
  audioDir: 'assets/audio/sugam_sadhan',
  web: 'https://media.swadhyay.app/media/audio/sugam_sadhan/'
}, {
  slug: 'prem-ke-vash',
  title: 'प्रेम के वश में भगवान्',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/prem-ke-vash-men-bhagavaan.webp',
  bookFile: 'प्रेम के वश में भगवान्.html',
  lines: 'audio-player/prem_ke_vash_lines.js',
  audioDir: 'assets/audio/prem_ke_vash',
  web: 'https://media.swadhyay.app/media/audio/prem_ke_vash/'
}, {
  slug: 'amulya-baten',
  title: 'भगवत्प्राप्तिकी अमूल्य बातें',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavatpraaptikee-amooly-baaten.webp',
  bookFile: 'भगवत्प्राप्तिकी अमूल्य बातें.html',
  lines: 'audio-player/amulya_baten_lines.js',
  audioDir: 'assets/audio/amulya_baten',
  web: 'https://media.swadhyay.app/media/audio/amulya_baten/',
  numberFrom: 1
}, {
  slug: 'mahapurush-anubhav',
  title: 'एक महापुरुषके अनुभवकी बातें',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/ek-mahaapurushake-anubhavakee-baaten.webp',
  bookFile: 'एक महापुरुषके अनुभवकी बातें.html',
  lines: 'audio-player/mahapurush_anubhav_lines.js',
  audioDir: 'assets/audio/mahapurush_anubhav',
  web: 'https://media.swadhyay.app/media/audio/mahapurush_anubhav/',
  numberFrom: 1
}, {
  slug: 'tyag-ki-mahima',
  title: 'त्याग की महिमा',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/tyaag-kee-mahimaa.webp',
  bookFile: 'त्याग की महिमा.html',
  lines: 'audio-player/tyag_ki_mahima_lines.js',
  audioDir: 'assets/audio/tyag_ki_mahima',
  web: 'https://media.swadhyay.app/media/audio/tyag_ki_mahima/'
}, {
  slug: 'bhagavan-kaise-milen',
  title: 'भगवान् कैसे मिलें',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavaan-kaise-milen.webp',
  bookFile: 'भगवान् कैसे मिलें.html',
  lines: 'audio-player/bhagavan_kaise_milen_lines.js',
  audioDir: 'assets/audio/bhagavan_kaise_milen',
  web: 'https://media.swadhyay.app/media/audio/bhagavan_kaise_milen/',
  numberFrom: 1
}, {
  slug: 'janm-maran',
  title: 'जन्म-मरण से छुटकारा',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/janm-maran-se-chhutakaaraa.webp',
  bookFile: 'जन्म-मरण से छुटकारा.html',
  lines: 'audio-player/janm_maran_lines.js',
  audioDir: 'assets/audio/janm_maran',
  web: 'https://media.swadhyay.app/media/audio/janm_maran/'
}, {
  slug: 'dukhon-ka-abhav',
  title: 'सम्पूर्ण दुखोंका अभाव कैसे हो',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/sampoorn-dukhonkaa-abhaav-kaise-ho.webp',
  bookFile: 'सम्पूर्ण दुखोंका अभाव कैसे हो.html',
  lines: 'audio-player/dukhon_ka_abhav_lines.js',
  audioDir: 'assets/audio/dukhon_ka_abhav',
  web: 'https://media.swadhyay.app/media/audio/dukhon_ka_abhav/'
}, {
  slug: 'prapti-kathin-nahin',
  title: 'भगवत्प्राप्ति कठिन नहीं',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavatpraapti-kathin-naheen.webp',
  bookFile: 'भगवत्प्राप्ति कठिन नहीं.html',
  lines: 'audio-player/prapti_kathin_nahin_lines.js',
  audioDir: 'assets/audio/prapti_kathin_nahin',
  web: 'https://media.swadhyay.app/media/audio/prapti_kathin_nahin/',
  numberFrom: 1
}, {
  slug: 'prapti-yuktiyan',
  title: 'भगवत्प्राप्ति की युक्तियाँ',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavatpraapti-kee-yuktiyaan.webp',
  bookFile: 'भगवत्प्राप्ति की युक्तियाँ.html',
  lines: 'audio-player/prapti_yuktiyan_lines.js',
  audioDir: 'assets/audio/prapti_yuktiyan',
  web: 'https://media.swadhyay.app/media/audio/prapti_yuktiyan/',
  numberFrom: 1
}, {
  slug: 'kalyankari-baten',
  title: 'महत्त्वपूर्ण कल्याणकारी बातें',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/mahattvapoorn-kalyaanakaaree-baaten.webp',
  bookFile: 'महत्त्वपूर्ण कल्याणकारी बातें.html',
  lines: 'audio-player/kalyankari_baten_lines.js',
  audioDir: 'assets/audio/kalyankari_baten',
  web: 'https://media.swadhyay.app/media/audio/kalyankari_baten/'
}, {
  slug: 'amrit-vachan',
  title: 'अमृत वचन',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/amrit-vachan.webp',
  bookFile: 'अमृत वचन.html',
  lines: 'audio-player/amrit_vachan_lines.js',
  audioDir: 'assets/audio/amrit_vachan',
  web: 'https://media.swadhyay.app/media/audio/amrit_vachan/',
  skip: [4, 5]   // गजलगीता: no recording and no summary; the song has none either
}, {
  slug: 'netron-mein-bhagavan',
  title: 'नेत्रों में भगवान् को बसा लें',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/netron-men-bhagavaan-ko-basaa-len.webp',
  bookFile: 'नेत्रों में भगवान् को बसा लें.html',
  lines: 'audio-player/netron_mein_bhagavan_lines.js',
  audioDir: 'assets/audio/netron_mein_bhagavan',
  web: 'https://media.swadhyay.app/media/audio/netron_mein_bhagavan/'
}, {
  slug: 'ramayan-patra',
  title: 'रामायण के कुछ आदर्श पात्र',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/raamaayan-ke-kuchh-aadarsh-paatr.webp',
  bookFile: 'रामायण के कुछ आदर्श पात्र.html',
  lines: 'audio-player/ramayan_patra_lines.js',
  audioDir: 'assets/audio/ramayan_patra',
  web: 'https://media.swadhyay.app/media/audio/ramayan_patra/',
  numberFrom: 1
}, {
  slug: 'mahatvapurna-chetavani',
  title: 'महत्त्वपूर्ण चेतावनी',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/mahattvapoorn-chetaavanee.webp',
  bookFile: 'महत्त्वपूर्ण चेतावनी.html',
  lines: 'audio-player/mahatvapurna_chetavani_lines.js',
  audioDir: 'assets/audio/mahatvapurna_chetavani',
  web: 'https://media.swadhyay.app/media/audio/mahatvapurna_chetavani/'
}, {
  slug: 'avagaman-mukti',
  title: 'आवागमन से मुक्ति',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/aavaagaman-se-mukti.webp',
  bookFile: 'आवागमन से मुक्ति.html',
  lines: 'audio-player/avagaman_mukti_lines.js',
  audioDir: 'assets/audio/avagaman_mukti',
  web: 'https://media.swadhyay.app/media/audio/avagaman_mukti/'
}, {
  slug: 'sadhana-path',
  title: 'साधना पथ',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/saadhanaa-path.webp',
  bookFile: 'साधना पथ.html',
  lines: 'audio-player/sadhana_path_lines.js',
  audioDir: 'assets/audio/sadhana_path',
  web: 'https://media.swadhyay.app/media/audio/sadhana_path/'
}, {
  slug: 'atmakalyan-upay',
  title: 'आत्मकल्याण के विविध उपाय',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/atmakalyan-ke-vividh-upay.webp',
  bookFile: 'आत्मकल्याण के विविध उपाय.html',
  lines: 'audio-player/atmakalyan_upay_lines.js',
  audioDir: 'assets/audio/atmakalyan_upay',
  web: 'https://media.swadhyay.app/media/audio/atmakalyan_upay/'
}, {
  slug: 'shiksha-kahaniyan',
  title: 'शिक्षाप्रद ग्यारह कहानियाँ',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/shikshaaprad-gyaarah-kahaaniyaan.webp',
  bookFile: 'शिक्षाप्रद ग्यारह कहानियाँ.html',
  lines: 'audio-player/shiksha_kahaniyan_lines.js',
  audioDir: 'assets/audio/shiksha_kahaniyan',
  web: 'https://media.swadhyay.app/media/audio/shiksha_kahaniyan/'
}, {
  slug: 'ananya-bhakti-kaise',
  title: 'अनन्यभक्ति कैसे प्राप्त हो',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/ananyabhakti-kaise-prapt-ho.jpg',
  bookFile: 'अनन्यभक्ति कैसे प्राप्त हो.html',
  lines: 'audio-player/ananya_bhakti_kaise_lines.js',
  audioDir: 'assets/audio/ananya_bhakti_kaise',
  web: 'https://media.swadhyay.app/media/audio/ananya_bhakti_kaise/',
  numberFrom: 1
}, {
  slug: 'mahabharat-patra',
  title: 'महाभारत के कुछ आदर्श पात्र',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/mahaabhaarat-ke-kuchh-aadarsh-paatr.webp',
  bookFile: 'महाभारत के कुछ आदर्श पात्र.html',
  lines: 'audio-player/mahabharat_patra_lines.js',
  audioDir: 'assets/audio/mahabharat_patra',
  web: 'https://media.swadhyay.app/media/audio/mahabharat_patra/'
}, {
  slug: 'nishkam-bhav',
  title: 'निष्कामभाव से भगवत्प्राप्ति',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/nishkaamabhaav-se-bhagavatpraapti.webp',
  bookFile: 'निष्कामभाव से भगवत्प्राप्ति.html',
  lines: 'audio-player/nishkam_bhav_lines.js',
  audioDir: 'assets/audio/nishkam_bhav',
  web: 'https://media.swadhyay.app/media/audio/nishkam_bhav/',
}, {
  slug: 'prem-prapti-upay',
  title: 'भगवत्प्रेम प्राप्ति के उपाय',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavatprem-praapti-ke-upaay.webp',
  bookFile: 'भगवत्प्रेम प्राप्ति के उपाय.html',
  lines: 'audio-player/prem_prapti_upay_lines.js',
  audioDir: 'assets/audio/prem_prapti_upay',
  web: 'https://media.swadhyay.app/media/audio/prem_prapti_upay/',
}, {
  slug: 'pratikulta-prasannata',
  title: 'प्रतिकूलता में प्रसन्नता',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/pratikoolataa-men-prasannataa.webp',
  bookFile: 'प्रतिकूलता में प्रसन्नता.html',
  lines: 'audio-player/pratikulta_prasannata_lines.js',
  audioDir: 'assets/audio/pratikulta_prasannata',
  web: 'https://media.swadhyay.app/media/audio/pratikulta_prasannata/',
  numberFrom: 1
}, {
  slug: 'kalyan-kaise-ho',
  title: 'कल्याण कैसे हो',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/kalyan-kaise-ho.webp',
  bookFile: 'कल्याण कैसे हो.html',
  lines: 'audio-player/kalyan_kaise_ho_lines.js',
  audioDir: 'assets/audio/kalyan_kaise_ho',
  web: 'https://media.swadhyay.app/media/audio/kalyan_kaise_ho/',
  numberFrom: 1
}, {
  slug: 'satsang-marmik',
  title: 'सत्संग की मार्मिक बातें',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/satsng-kee-maarmik-baaten.webp',
  bookFile: 'सत्संग की मार्मिक बातें.html',
  lines: 'audio-player/satsang_marmik_lines.js',
  audioDir: 'assets/audio/satsang_marmik',
  web: 'https://media.swadhyay.app/media/audio/satsang_marmik/',
}, {
  slug: 'chinta-shok',
  title: 'चिन्ता शोक कैसे मिटें',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/chintaa-shok-kaise-miten.webp',
  bookFile: 'चिन्ता शोक कैसे मिटें.html',
  lines: 'audio-player/chinta_shok_lines.js',
  audioDir: 'assets/audio/chinta_shok',
  web: 'https://media.swadhyay.app/media/audio/chinta_shok/',
  numberFrom: 1
}, {
  slug: 'dukhon-ka-nash',
  title: 'दुःखोंका नाश कैसे हो',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/duhkhonkaa-naash-kaise-ho.webp',
  bookFile: 'दुःखोंका नाश कैसे हो.html',
  lines: 'audio-player/dukhon_ka_nash_lines.js',
  audioDir: 'assets/audio/dukhon_ka_nash',
  web: 'https://media.swadhyay.app/media/audio/dukhon_ka_nash/',
}, {
  slug: 'karnavas-satsang',
  title: 'कर्णवास का सत्संग',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/karnavaas-kaa-satsng.webp',
  bookFile: 'कर्णवास का सत्संग.html',
  lines: 'audio-player/karnavas_satsang_lines.js',
  audioDir: 'assets/audio/karnavas_satsang',
  web: 'https://media.swadhyay.app/media/audio/karnavas_satsang/',
}, {
  slug: 'striyon-kartavya',
  title: 'स्त्रियों के लिये कर्तव्य शिक्षा',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/striyon-ke-liye-kartavy-shikshaa.webp',
  bookFile: 'स्त्रियों के लिये कर्तव्य शिक्षा.html',
  lines: 'audio-player/striyon_kartavya_lines.js',
  audioDir: 'assets/audio/striyon_kartavya',
  web: 'https://media.swadhyay.app/media/audio/striyon_kartavya/',
}, {
  slug: 'amulya-samay',
  title: 'अमूल्य समय का सदुपयोग',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/amulya-samay-ka-sadupayog.webp',
  bookFile: 'अमूल्य समय का सदुपयोग.html',
  lines: 'audio-player/amulya_samay_lines.js',
  audioDir: 'assets/audio/amulya_samay',
  web: 'https://media.swadhyay.app/media/audio/amulya_samay/',
}, {
  slug: 'shanti-upay',
  title: 'शान्ति का उपाय',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/shaanti-kaa-upaay.webp',
  bookFile: 'शान्ति का उपाय.html',
  lines: 'audio-player/shanti_upay_lines.js',
  audioDir: 'assets/audio/shanti_upay',
  web: 'https://media.swadhyay.app/media/audio/shanti_upay/',
}, {
  slug: 'siddhant-rahasya',
  title: 'सिद्धान्त एवं रहस्य की बातें',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/siddhaant-evn-rahasy-kee-baaten.webp',
  bookFile: 'सिद्धान्त एवं रहस्य की बातें.html',
  lines: 'audio-player/siddhant_rahasya_lines.js',
  audioDir: 'assets/audio/siddhant_rahasya',
  web: 'https://media.swadhyay.app/media/audio/siddhant_rahasya/',
}, {
  slug: 'sachchi-salah',
  title: 'सच्ची सलाह',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/sachchee-salaah.webp',
  bookFile: 'सच्ची सलाह.html',
  lines: 'audio-player/sachchi_salah_lines.js',
  audioDir: 'assets/audio/sachchi_salah',
  web: 'https://media.swadhyay.app/media/audio/sachchi_salah/',
}, {
  slug: 'sadhan-avashyakta',
  title: 'साधन की आवश्यकता',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/saadhan-kee-aavashyakataa.webp',
  bookFile: 'साधन की आवश्यकता.html',
  lines: 'audio-player/sadhan_avashyakta_lines.js',
  audioDir: 'assets/audio/sadhan_avashyakta',
  web: 'https://media.swadhyay.app/media/audio/sadhan_avashyakta/',
}, {
  slug: 'adhyatmik-pravachan',
  title: 'आध्यात्मिक प्रवचन',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/aadhyaatmik-pravachan.webp',
  bookFile: 'आध्यात्मिक प्रवचन.html',
  lines: 'audio-player/adhyatmik_pravachan_lines.js',
  audioDir: 'assets/audio/adhyatmik_pravachan',
  web: 'https://media.swadhyay.app/media/audio/adhyatmik_pravachan/',
}, {
  slug: 'parmarth-sutra',
  title: 'परमार्थ सूत्र संग्रह',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/paramaarth-sootr-sngrah.webp',
  bookFile: 'परमार्थ सूत्र संग्रह.html',
  lines: 'audio-player/parmarth_sutra_lines.js',
  audioDir: 'assets/audio/parmarth_sutra',
  web: 'https://media.swadhyay.app/media/audio/parmarth_sutra/',
}, {
  slug: 'isi-janm',
  title: 'इसी जन्ममें परमात्मप्राप्ति',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/isee-janmamen-paramaatmapraapti.webp',
  bookFile: 'इसी जन्ममें परमात्मप्राप्ति.html',
  lines: 'audio-player/isi_janm_lines.js',
  audioDir: 'assets/audio/isi_janm',
  web: 'https://media.swadhyay.app/media/audio/isi_janm/',
}, {
  slug: 'amulya-shiksha',
  title: 'अमूल्य शिक्षा',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/amulya-shiksha.jpg',
  bookFile: 'अमूल्य शिक्षा.html',
  lines: 'audio-player/amulya_shiksha_lines.js',
  audioDir: 'assets/audio/amulya_shiksha',
  web: 'https://media.swadhyay.app/media/audio/amulya_shiksha/',
  numberFrom: 1
}, {
  slug: 'hamara-ashcharya',
  title: 'हमारा आश्चर्य',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/hamaaraa-aashchary.webp',
  bookFile: 'हमारा आश्चर्य.html',
  lines: 'audio-player/hamara_ashcharya_lines.js',
  audioDir: 'assets/audio/hamara_ashcharya',
  web: 'https://media.swadhyay.app/media/audio/hamara_ashcharya/',
}, {
  slug: 'mera-anubhav',
  title: 'मेरा अनुभव',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/meraa-anubhav.webp',
  bookFile: 'मेरा अनुभव.html',
  lines: 'audio-player/mera_anubhav_lines.js',
  audioDir: 'assets/audio/mera_anubhav',
  web: 'https://media.swadhyay.app/media/audio/mera_anubhav/',
}, {
  slug: 'nishkam-shraddha',
  title: 'निष्काम श्रद्धा और प्रेम',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/nishkaam-shraddhaa-aur-prem.webp',
  bookFile: 'निष्काम श्रद्धा और प्रेम.html',
  lines: 'audio-player/nishkam_shraddha_lines.js',
  audioDir: 'assets/audio/nishkam_shraddha',
  web: 'https://media.swadhyay.app/media/audio/nishkam_shraddha/',
}, {
  slug: 'prem-ekta',
  title: 'प्रेम में विलक्षण एकता',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/prem-men-vilakshan-ekataa.webp',
  bookFile: 'प्रेम में विलक्षण एकता.html',
  lines: 'audio-player/prem_ekta_lines.js',
  audioDir: 'assets/audio/prem_ekta',
  web: 'https://media.swadhyay.app/media/audio/prem_ekta/',
}, {
  slug: 'bhagavan-svabhav',
  title: 'भगवान् के स्वभाव का रहस्य',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavaan-ke-svabhaav-kaa-rahasy.webp',
  bookFile: 'भगवान् के स्वभाव का रहस्य.html',
  lines: 'audio-player/bhagavan_svabhav_lines.js',
  audioDir: 'assets/audio/bhagavan_svabhav',
  web: 'https://media.swadhyay.app/media/audio/bhagavan_svabhav/',
}, {
  slug: 'rahasyamay-pravachan',
  title: 'रहस्यमय प्रवचन',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/rahasyamay-pravachan.webp',
  bookFile: 'रहस्यमय प्रवचन.html',
  lines: 'audio-player/rahasyamay_pravachan_lines.js',
  audioDir: 'assets/audio/rahasyamay_pravachan',
  web: 'https://media.swadhyay.app/media/audio/rahasyamay_pravachan/',
}, {
  slug: 'param-seva',
  title: 'परम सेवा',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/param-sevaa.webp',
  bookFile: 'परम सेवा.html',
  lines: 'audio-player/param_seva_lines.js',
  audioDir: 'assets/audio/param_seva',
  web: 'https://media.swadhyay.app/media/audio/param_seva/',
}, {
  slug: 'bhav-pradhanta',
  title: 'भगवत्प्राप्तिमें भावकी प्रधानता',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/bhagavatpraaptimen-bhaavakee-pradhaanataa.webp',
  bookFile: 'भगवत्प्राप्तिमें भावकी प्रधानता.html',
  lines: 'audio-player/bhav_pradhanta_lines.js',
  audioDir: 'assets/audio/bhav_pradhanta',
  web: 'https://media.swadhyay.app/media/audio/bhav_pradhanta/',
}, {
  slug: 'updeshprad-kahaniyan',
  title: 'उपदेशप्रद कहानियाँ',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/upadeshaprad-kahaaniyaan.webp',
  bookFile: 'उपदेशप्रद कहानियाँ.html',
  lines: 'audio-player/updeshprad_kahaniyan_lines.js',
  audioDir: 'assets/audio/updeshprad_kahaniyan',
  web: 'https://media.swadhyay.app/media/audio/updeshprad_kahaniyan/',
}, {
  slug: 'apatra-prapti',
  title: 'अपात्रको भी भगवत्प्राप्ति',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/apatra-ko-bhi-bhagwatprapti.webp',
  bookFile: 'अपात्रको भी भगवत्प्राप्ति.html',
  lines: 'audio-player/apatra_prapti_lines.js',
  audioDir: 'assets/audio/apatra_prapti',
  web: 'https://media.swadhyay.app/media/audio/apatra_prapti/',
}, {
  slug: 'sadhan-navnit',
  title: 'साधन नवनीत',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/saadhan-navaneet.webp',
  bookFile: 'साधन नवनीत.html',
  lines: 'audio-player/sadhan_navnit_lines.js',
  audioDir: 'assets/audio/sadhan_navnit',
  web: 'https://media.swadhyay.app/media/audio/sadhan_navnit/',
}, {
  slug: 'sadhanopayogi-patr',
  title: 'साधनोपयोगी पत्र',
  unit: 'पत्र',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/saadhanopayogee-patr.webp',
  bookFile: 'साधनोपयोगी पत्र.html',
  lines: 'audio-player/sadhanopayogi_patr_lines.js',
  audioDir: 'assets/audio/sadhanopayogi_patr',
  web: 'https://media.swadhyay.app/media/audio/sadhanopayogi_patr/',
}, {
  slug: 'dharm-labh',
  title: 'धर्मसे लाभ और अधर्म से हानि',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/dharmase-laabh-aur-adharm-se-haani.webp',
  bookFile: 'धर्मसे लाभ और अधर्म से हानि.html',
  lines: 'audio-player/dharm_labh_lines.js',
  audioDir: 'assets/audio/dharm_labh',
  web: 'https://media.swadhyay.app/media/audio/dharm_labh/',
}, {
  slug: 'pratyaksh-darshan',
  title: 'प्रत्यक्ष भगवद्दर्शन के उपाय',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/pratyaksh-bhagavaddarshan-ke-upaay.webp',
  bookFile: 'प्रत्यक्ष भगवद्दर्शन के उपाय.html',
  lines: 'audio-player/pratyaksh_darshan_lines.js',
  audioDir: 'assets/audio/pratyaksh_darshan',
  web: 'https://media.swadhyay.app/media/audio/pratyaksh_darshan/',
}, {
  slug: 'paramarthik-patr',
  title: 'पारमार्थिक पत्र',
  unit: 'पत्र',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/paaramaarthik-patr.webp',
  bookFile: 'पारमार्थिक पत्र.html',
  lines: 'audio-player/paramarthik_patr_lines.js',
  audioDir: 'assets/audio/paramarthik_patr',
  web: 'https://media.swadhyay.app/media/audio/paramarthik_patr/',
}, {
  slug: 'atmoddhar-sadhan',
  title: 'आत्मोद्धारके साधन भाग - १',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/atmoddhar-ke-sadhan-bhag-1.webp',
  bookFile: 'आत्मोद्धारके साधन भाग - १.html',
  lines: 'audio-player/atmoddhar_sadhan_lines.js',
  audioDir: 'assets/audio/atmoddhar_sadhan',
  web: 'https://media.swadhyay.app/media/audio/atmoddhar_sadhan/',
}, {
  slug: 'paramanand-kheti',
  title: 'परमानन्द की खेती',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/paramaanand-kee-khetee.webp',
  bookFile: 'परमानन्द की खेती.html',
  lines: 'audio-player/paramanand_kheti_lines.js',
  audioDir: 'assets/audio/paramanand_kheti',
  web: 'https://media.swadhyay.app/media/audio/paramanand_kheti/',
}, {
  slug: 'atmoddhar-saral',
  title: 'आत्मोद्धारके सरल उपाय',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/atmoddhar-ke-saral-upay.webp',
  bookFile: 'आत्मोद्धारके सरल उपाय.html',
  lines: 'audio-player/atmoddhar_saral_lines.js',
  audioDir: 'assets/audio/atmoddhar_saral',
  web: 'https://media.swadhyay.app/media/audio/atmoddhar_saral/',
}, {
  slug: 'shikshaprad-patr',
  title: 'शिक्षाप्रद पत्र',
  unit: 'पत्र',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/shikshaaprad-patr.webp',
  bookFile: 'शिक्षाप्रद पत्र.html',
  lines: 'audio-player/shikshaprad_patr_lines.js',
  audioDir: 'assets/audio/shikshaprad_patr',
  web: 'https://media.swadhyay.app/media/audio/shikshaprad_patr/',
}, {
  slug: 'vyavahar-kala',
  title: 'व्यवहारमें परमार्थकी कला',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/vyavahaaramen-paramaarthakee-kalaa.webp',
  bookFile: 'व्यवहारमें परमार्थकी कला.html',
  lines: 'audio-player/vyavahar_kala_lines.js',
  audioDir: 'assets/audio/vyavahar_kala',
  web: 'https://media.swadhyay.app/media/audio/vyavahar_kala/',
}];

// length of an MP3 file in seconds, by walking its frames
function mp3Seconds(file) {
  const b = fs.readFileSync(path.join(ROOT, file));
  let i = 0, secs = 0;
  if (b.toString('latin1', 0, 3) === 'ID3') i = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  const KBPS = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
  const HZ = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  while (i + 4 <= b.length) {
    const ver = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3, br = b[i + 2] >> 4, sr = (b[i + 2] >> 2) & 3;
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0 || ver === 1 || layer !== 1 || br === 0 || br === 15 || sr === 3) { i++; continue; }
    const rate = HZ[ver][sr], samples = ver === 3 ? 1152 : 576;
    i += Math.floor((samples / 8) * KBPS[ver === 3 ? 3 : 2][br] * 1000 / rate) + ((b[i + 2] >> 1) & 1);
    secs += samples / rate;
  }
  return Math.round(secs * 10) / 10;
}

// The pages of the book (cut at <hr>, as the reader cuts them) that a chapter's recording reads. The recording's text and the page
// differ in punctuation, numbers and spacing, so only the Devanagari letters are compared, in reading order.
const letters = s => s.replace(/<[^>]*>/g, '').replace(/[^\u0900-\u0963\u0971-\u097F]/g, '');
function bookPages(book, chapters) {
  const html = fs.readFileSync(path.join(ROOT, 'Gita Press Books', 'Gita Press Books', book.bookFile), 'utf8')
    .replace(/<p\b[^>]*class="cover-[^>]*>[\s\S]*?<\/p>/g, '');   // the cover page is not shown in audio books
  const chunks = html.split(/<body[^>]*>/i)[1].split(/<\/body>/i)[0].split(/<hr[^>]*>/i)
    .filter(c => letters(c) && !/class="Heading"[^>]*>\s*विषय[\s-]*सूची/.test(c));
  const starts = [];
  let all = '';
  for (const c of chunks) { starts.push(all.length); all += letters(c); }
  const chunkAt = pos => starts.filter(s => s <= pos).length - 1;
  let ptr = 0;
  return chapters.map((ch, n) => {
    let first = -1, last = -1, found = 0, total = 0;
    for (const line of ch.full) {
      const want = letters(line[1]);
      if (!want) continue;
      total++;
      const at = all.indexOf(want, ptr);
      if (at < 0 || (at - ptr > 2000 && want.length < 25)) continue;
      if (first < 0) first = at;
      ptr = at + want.length; last = ptr - 1; found++;
    }
    if (found < total * 0.8) console.warn('  ' + book.slug + ' chapter ' + n + ': only ' + found + ' of ' + total + ' lines found in the book');
    return found ? chunks.slice(chunkAt(first), chunkAt(last) + 1).join('<hr>').trim() : '';
  });
}

// --local: play the copies on this computer (to listen before uploading). Build without it before committing.
const LOCAL = process.argv.includes('--local');
const catalogue = BOOKS.map(book => {
  const box = { window: {} };
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(ROOT, book.lines), 'utf8'), box);
  const out = path.join(ROOT, 'assets', 'data', 'audiobooks', book.slug);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  // coverLines: lines at the start of the first chapter that are the cover; coverTrack: the first track is nothing but the cover
  if (book.coverLines) box.window.BOOK[0].full = box.window.BOOK[0].full.slice(book.coverLines);
  const first = book.coverTrack ? 1 : 0;                     // track numbers, and so file names, stay as recorded
  // skip: recorded chapters left out of the list (by track number)
  const kept = box.window.BOOK.map((ch, k) => k).slice(first).filter(k => !(book.skip || []).includes(k));
  const listed = kept.map(k => box.window.BOOK[k]);
  const pages = bookPages(book, listed);
  let pending = 0;                                          // summaries still to be redone (50 s or less), tagged on the book's card
  const chapters = listed.map((ch, i) => {
    const n = i;                                             // the player finds a chapter by its place in this list
    const id = 'ch' + String(kept[i]).padStart(2, '0');
    const num = i + (book.coverTrack ? 1 : book.numberFrom || 0);   // the number shown; 0 is front matter
    const track = (suffix) => {
      const cut = `${id}${suffix}_v2.mp3`;     // a re-cut chapter (drop_dates.py): new name, as the old one is cached
      const file = fs.existsSync(path.join(ROOT, book.audioDir, cut)) ? cut : `${id}${suffix}.mp3`, rel = `${book.audioDir}/${file}`;
      if (!fs.existsSync(path.join(ROOT, rel))) throw new Error('missing recording ' + rel);
      return { file, dur: mp3Seconds(rel), size: fs.statSync(path.join(ROOT, rel)).size };
    };
    const silent = (book.noFull || []).includes(kept[i]);   // summary only: no chapter recording on the site
    const data = { full: silent ? [] : ch.full, summary: ch.summary || [], page: silent ? '' : pages[i] };
    const hasSum = data.summary.length > 0;          // a book may have no chapter summaries
    const sum = hasSum ? track('_summary') : null;
    // a chapter of 2,500 characters or less is too small for a longer summary
    if (sum && sum.dur <= 50 && ch.full.reduce((s, l) => s + l[1].length, 0) > 2500) pending++;
    const json = JSON.stringify(data);
    const text = `${n}-${crypto.createHash('sha1').update(json).digest('hex').slice(0, 8)}.json`;
    fs.writeFileSync(path.join(out, text), json);
    return { n, num, title: ch.title.replace(/^[०-९]+\.\s*/, ''), text, full: silent ? null : track(''), sum };   // the site numbers chapters itself
  });
  const { lines, audioDir, web, ...rest } = book;
  console.log(book.slug, chapters.length, 'tracks,', chapters.filter(c => c.sum).length, 'summaries,',
    Math.round(chapters.reduce((s, c) => s + (c.full ? c.full.dur : 0), 0) / 60), 'minutes');
  return { ...rest, audioBase: (!LOCAL && web) || audioDir + '/', pending, chapters };
});

fs.writeFileSync(path.join(ROOT, 'swadhyay-audiobook-data.js'),
  '/* Audio book catalogue. Made by tools/build_audiobook.js -- do not edit by hand. */\n' +
  'window.SWADHYAY_AUDIOBOOKS = ' + JSON.stringify(catalogue) + ';\n');

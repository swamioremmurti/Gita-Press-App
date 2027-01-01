"""Make one Kaggle notebook per account that converts books to audio on the two GPUs.
    python -I -X utf8 tools/audio_books/build_batch.py
Siddhant reads (16 seats at once), Anirban asks the questions of a प्र०/उ० dialogue, Vagdhenu chants the Sanskrit verses,
and each chapter gets its summary (summaries.json) read at the end. The notebook uploads to R2 if the four R2_ secrets
are attached to it; the files are also left in its output. Output: tools/audio_books/batch_<n>.ipynb."""
import base64, html, json, lzma, os, re, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
BOOKS_DIR = os.path.join(ROOT, "Gita Press Books", "Gita Press Books")

# hindi / hindi_at: verse blocks that are Hindi or Awadhi (by opening words, or paragraph ranges), read by the narrator
# who: how the answerer of a dialogue is named. gpu: which of the two T4s; books on the same one run one after another.
SETHJI, SWAMIJI = "श्रद्धेय श्रीजयदयालजी गोयन्दका", "श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज"
SHARNANAND = "स्वामी शरणानन्द जी महाराज"
PODDAR = "श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार"
FIRST_BATCH = 4      # 4: Ramsukhdas ji's books (second account), 5: Sethji's books
BATCHES = [[
    {"key": "sachcha_guru", "file": "सच्चा गुरु कौन", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 0},
    {"key": "ishwar_ko_kyon_manen", "file": "हम ईश्वर को क्यों मानें", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "manas_mukta", "file": "मानस-मुक्ता", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "vikas_ya_vinash", "file": "यह विकास है या विनाश जरा सोचिये", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 0},
    {"key": "yah_kaliyug", "file": "यह कलियुग है!", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "ek_nayi_baat", "file": "एक नयी बात", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 0},
    {"key": "sansar_ka_asar", "file": "संसार का असर कैसे छूटे", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 0},
    {"key": "sarvoch_pad", "file": "सर्वोच्च पद की प्राप्ति का साधन", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "ek_sant_ki_vasiyat", "file": "एक संत की वसीयत", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 0},
    {"key": "saar_sangrah", "file": "सार संग्रह", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
], [
    {"key": "dhyan_manasik_puja", "file": "ध्यान और मानसिक पूजा", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "sant_mahima", "file": "संत महिमा", "author": SETHJI, "who": "सेठजी", "gpu": 1},
    {"key": "sachcha_sukh", "file": "सच्चा सुख और उसकी प्राप्ति के उपाय", "author": SETHJI, "who": "सेठजी", "gpu": 1},
    {"key": "savitri_satyavan", "file": "सावित्री और सत्यवान्", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "satya_ki_sharan", "file": "सत्य की शरण से मुक्ति", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "vyapar_sudhar", "file": "व्यापार सुधार की आवश्यकता", "author": SETHJI, "who": "सेठजी", "gpu": 1},
    {"key": "naam_jap_sarvopari", "file": "ईश्वरसाक्षात्कार के लिये नाम-जप सर्वोपरि साधन है", "author": SETHJI, "who": "सेठजी", "gpu": 1},
    {"key": "hamara_kartavya", "file": "हमारा कर्तव्य", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "satsang_saar_baten", "file": "सत्संग की कुछ सार बातें", "author": SETHJI, "who": "सेठजी", "gpu": 1},
    {"key": "prem_bhakti_prakash", "file": "श्रीप्रेमभक्तिप्रकाश", "author": SETHJI, "who": "सेठजी", "gpu": 0},
], [
    {"key": "ek_sant_ki_vasiyat", "file": "एक संत की वसीयत", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 0}
], [
    {"key": "dharm_ke_naam_par_paap", "file": "धर्म के नाम पर पाप", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "mahapap_se_bacho", "file": "महापाप से बचो", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "chetavani", "file": "चेतावनी और सामयिक चेतावनी", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "shikha_dharan", "file": "शिखा (चोटी) धारणकी आवश्यकता", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "tu_hi_tu", "file": "तू ही तू", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "bhagavan_ki_daya", "file": "भगवान् की दया", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "durgati_se_bacho", "file": "दुर्गति से बचो", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 0},
    {"key": "mere_nath", "file": "मेरे नाथ! मेरे प्रभो", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "geetokt_sannyas", "file": "गीतोक्त संन्यास या सांख्ययोग का स्वरूप", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "dhyanavastha_vartalap", "file": "ध्यानावस्था में प्रभु से वार्तालाप", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "manav_seva_sangh", "file": "मानव सेवा संघ परिचय", "author": SHARNANAND, "who": "स्वामीजी", "gpu": 0},
    {"key": "main_ki_khoj", "file": "मैं की खोज", "author": SHARNANAND, "who": "स्वामीजी", "gpu": 1},
    {"key": "sant_hridayodgar", "file": "सन्त हृदयोद्गार", "author": SHARNANAND, "who": "स्वामीजी", "gpu": 1},
    {"key": "deen_dukhiyon", "file": "दीन-दुखियों के प्रति कर्तव्य", "author": PODDAR, "who": "भाईजी", "gpu": 0},
    {"key": "man_ko_vash", "file": "मन को वश करने के कुछ उपाय", "author": PODDAR, "who": "भाईजी", "gpu": 0},
    {"key": "kalyankari_aacharan", "file": "कल्याणकारी आचरण", "author": PODDAR, "who": "भाईजी", "gpu": 1},
    {"key": "prabodhani", "file": "प्रबोधनी", "author": SHARNANAND, "who": "स्वामीजी", "gpu": 1},
    {"key": "divya_sandesh", "file": "दिव्य सन्देश", "author": PODDAR, "who": "भाईजी", "gpu": 0},
    {"key": "vivah_mein_dahej", "file": "विवाह में दहेज", "author": PODDAR, "who": "भाईजी", "gpu": 0},
    {"key": "prarthana_tatha_pad", "file": "प्रार्थना तथा पद", "author": SHARNANAND, "who": "स्वामीजी", "gpu": 1},
], [
    {"key": "paralok_vairagya", "file": "परलोक और पुनर्जन्म एवं वैराग्य", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "bhagavattattva", "file": "भगवत्तत्त्व", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "nari_dharm", "file": "नारी धर्म", "author": SETHJI, "who": "सेठजी", "gpu": 1},
    {"key": "swadhin", "file": "स्वाधीन कैसे बनें", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 0},
    {"key": "prem_shok", "file": "प्रेमका सच्चा स्वरूप और शोकनाशके उपाय", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "matrishakti", "file": "मातृशक्ति का घोर अपमान", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 0},
    {"key": "bhagavatprem", "file": "भगवत्प्रेमकी प्राप्ति कैसे हो", "author": SETHJI, "who": "सेठजी", "gpu": 1},
    {"key": "kisan_gay", "file": "किसान और गाय", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "murti_naamjap", "file": "मूर्तिपूजा-नाम-जपकी महिमा", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 0},
    {"key": "dayalu_avatar", "file": "ईश्वर दयालु और न्यायकारी है और अवतार का सिद्धान्त", "author": SETHJI, "who": "सेठजी", "gpu": 0},
], [
    {"key": "paanch_sthan", "file": "भगवान_् के रहने के पाँच स्थान", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "nal_damayanti", "file": "नल दमयन्ती", "author": SETHJI, "who": "सेठजी", "gpu": 1},
    {"key": "stri_dharm_prashn", "file": "स्त्री धर्म प्रश्नोत्तरी", "author": PODDAR, "who": "भाईजी", "gpu": 1},
    {"key": "anand_lahren", "file": "आनन्द की लहरें", "author": PODDAR, "who": "भाईजी", "gpu": 0},
    {"key": "brahmacharya", "file": "ब्रह्मचर्य", "author": PODDAR, "who": "भाईजी", "gpu": 0},
], [
    {"key": "sushila", "file": "आदर्श नारी सुशीला", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "sanskriti_nari", "file": "भारतीय संस्कृति तथा शास्त्रों में नारी धर्म", "author": SETHJI, "who": "सेठजी", "gpu": 1},
    {"key": "vividh_upay", "file": "भगवत्प्राप्ति के विविध उपाय", "author": SETHJI, "who": "सेठजी", "gpu": 1},
    {"key": "cinema", "file": "सिनेमा – मनोरञ्जन या विनाश का साधन", "author": PODDAR, "who": "भाईजी", "gpu": 0},
    {"key": "radha_madhav", "file": "श्रीराधा माधव रस सुधा (षोडश गीत)", "author": PODDAR, "who": "भाईजी", "gpu": 0},
], [
    {"key": "navadha_bhakti", "file": "नवधा भक्ति", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "kalyan_marg", "file": "जीवनोपयोगी कल्याण मार्ग", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "hetu_rahit_sauhard", "file": "भगवान् का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "sharanagati", "file": "शरणागति", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "gopi_prem", "file": "गोपी प्रेम", "author": PODDAR, "who": "भाईजी", "gpu": 1},
], [
    {"key": "balkon_ke_kartavya", "file": "बालकों के कर्तव्य", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "bal_shiksha", "file": "बाल शिक्षा", "author": SETHJI, "who": "सेठजी", "gpu": 1},
    {"key": "govadh", "file": "गोवध भारतका कलंक एवं गायका माहात्म्य", "author": PODDAR, "who": "भाईजी", "gpu": 1},
], [
    {"key": "adarsh_deviyan", "file": "आदर्श देवियाँ", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "satsang_vilakshanta", "file": "सत्संग की विलक्षणता", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "samaj_sudhar", "file": "समाज सुधार", "author": PODDAR, "who": "भाईजी", "gpu": 1},
], [
    {"key": "bhratri_prem", "file": "आदर्श भ्रातृ प्रेम", "author": SETHJI, "who": "सेठजी", "gpu": 0},
], [
    {"key": "guru_bina_mukti", "file": "क्या गुरु बिना मुक्ति नहीं", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 0},
    {"key": "sahaj_sadhana", "file": "सहज साधना", "author": SWAMIJI, "who": "स्वामीजी", "gpu": 1},
    {"key": "bhagavannam", "file": "श्रीभगवन्नाम", "author": PODDAR, "who": "भाईजी", "gpu": 1},
], [
    {"key": "uddhar_kaise_ho", "file": "उद्धार कैसे हो", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "vyavahar_sudhar", "file": "व्यवहार सुधार और परमार्थ", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "mahatma_daya", "file": "महात्माओं की अहैतु की दया", "author": SETHJI, "who": "सेठजी", "gpu": 0},
], [
    {"key": "jivan_uddeshya", "file": "मनुष्य जीवन का उद्देश्य", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "bhagavatprapti_kaise", "file": "भगवत्प्राप्ति कैसे ह", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "anand_kaise_mile", "file": "आनन्द कैसे मिले", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "sugam_sadhan", "file": "भगवत्प्राप्ति के सुगम साधन", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "prem_ke_vash", "file": "प्रेम के वश में भगवान्", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "amulya_baten", "file": "भगवत्प्राप्तिकी अमूल्य बातें", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "mahapurush_anubhav", "file": "एक महापुरुषके अनुभवकी बातें", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "tyag_ki_mahima", "file": "त्याग की महिमा", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "bhagavan_kaise_milen", "file": "भगवान् कैसे मिलें", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "janm_maran", "file": "जन्म-मरण से छुटकारा", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "dukhon_ka_abhav", "file": "सम्पूर्ण दुखोंका अभाव कैसे हो", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "prapti_kathin_nahin", "file": "भगवत्प्राप्ति कठिन नहीं", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "prapti_yuktiyan", "file": "भगवत्प्राप्ति की युक्तियाँ", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "kalyankari_baten", "file": "महत्त्वपूर्ण कल्याणकारी बातें", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "amrit_vachan", "file": "अमृत वचन", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "netron_mein_bhagavan", "file": "नेत्रों में भगवान् को बसा लें", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "ramayan_patra", "file": "रामायण के कुछ आदर्श पात्र", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "mahatvapurna_chetavani", "file": "महत्त्वपूर्ण चेतावनी", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "avagaman_mukti", "file": "आवागमन से मुक्ति", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "sadhana_path", "file": "साधना पथ", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "atmakalyan_upay", "file": "आत्मकल्याण के विविध उपाय", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "shiksha_kahaniyan", "file": "शिक्षाप्रद ग्यारह कहानियाँ", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "ananya_bhakti_kaise", "file": "अनन्यभक्ति कैसे प्राप्त हो", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "mahabharat_patra", "file": "महाभारत के कुछ आदर्श पात्र", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "nishkam_bhav", "file": "निष्कामभाव से भगवत्प्राप्ति", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "prem_prapti_upay", "file": "भगवत्प्रेम प्राप्ति के उपाय", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "pratikulta_prasannata", "file": "प्रतिकूलता में प्रसन्नता", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "kalyan_kaise_ho", "file": "कल्याण कैसे हो", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "satsang_marmik", "file": "सत्संग की मार्मिक बातें", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "chinta_shok", "file": "चिन्ता शोक कैसे मिटें", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "dukhon_ka_nash", "file": "दुःखोंका नाश कैसे हो", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "karnavas_satsang", "file": "कर्णवास का सत्संग", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "striyon_kartavya", "file": "स्त्रियों के लिये कर्तव्य शिक्षा", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "amulya_samay", "file": "अमूल्य समय का सदुपयोग", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "shanti_upay", "file": "शान्ति का उपाय", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "siddhant_rahasya", "file": "सिद्धान्त एवं रहस्य की बातें", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "sachchi_salah", "file": "सच्ची सलाह", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "sadhan_avashyakta", "file": "साधन की आवश्यकता", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "adhyatmik_pravachan", "file": "आध्यात्मिक प्रवचन", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "parmarth_sutra", "file": "परमार्थ सूत्र संग्रह", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "isi_janm", "file": "इसी जन्ममें परमात्मप्राप्ति", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "amulya_shiksha", "file": "अमूल्य शिक्षा", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "hamara_ashcharya", "file": "हमारा आश्चर्य", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "mera_anubhav", "file": "मेरा अनुभव", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "nishkam_shraddha", "file": "निष्काम श्रद्धा और प्रेम", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "prem_ekta", "file": "प्रेम में विलक्षण एकता", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "bhagavan_svabhav", "file": "भगवान् के स्वभाव का रहस्य", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "rahasyamay_pravachan", "file": "रहस्यमय प्रवचन", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "param_seva", "file": "परम सेवा", "author": SETHJI, "who": "सेठजी", "gpu": 0, "no_title_page": True, "hindi": ["प्रवचन"]},
    {"key": "bhav_pradhanta", "file": "भगवत्प्राप्तिमें भावकी प्रधानता", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "updeshprad_kahaniyan", "file": "उपदेशप्रद कहानियाँ", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "apatra_prapti", "file": "अपात्रको भी भगवत्प्राप्ति", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "sadhan_navnit", "file": "साधन नवनीत", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "sadhanopayogi_patr", "file": "साधनोपयोगी पत्र", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "dharm_labh", "file": "धर्मसे लाभ और अधर्म से हानि", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "pratyaksh_darshan", "file": "प्रत्यक्ष भगवद्दर्शन के उपाय", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "paramarthik_patr", "file": "पारमार्थिक पत्र", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "atmoddhar_sadhan", "file": "आत्मोद्धारके साधन भाग - १", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "paramanand_kheti", "file": "परमानन्द की खेती", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "atmoddhar_saral", "file": "आत्मोद्धारके सरल उपाय", "author": SETHJI, "who": "सेठजी", "gpu": 1},
], [
    {"key": "shikshaprad_patr", "file": "शिक्षाप्रद पत्र", "author": SETHJI, "who": "सेठजी", "gpu": 0},
    {"key": "vyavahar_kala", "file": "व्यवहारमें परमार्थकी कला", "author": SETHJI, "who": "सेठजी", "gpu": 1},
]]
# the labels of a dialogue: प्र०/उ०, प्रश्न/उत्तर and श्रोता/स्वामीजी
LABEL = re.compile(r"^(प्र०|उ०|प्रश्न|उत्तर|श्रोता|स्वामीजी|साधक|सा०|भ०|शंका|समाधान)\s*[०-९]*\s*[—–-]\s*")
ASKS = ("प्र०", "प्रश्न", "श्रोता", "साधक", "सा०", "शंका")
# words that show a verse is Hindi, Awadhi or Rajasthani rather than Sanskrit
HINDI = set("है हैं हूँ था थे थी को का की के में से पर और नहीं नहिं तो ही भी मैं हम तू तुम मेरा मेरी मेरे तेरा तेरे तेरी अपना अपने जो सो यह वह जब तब "
            "लगि लौं कर करि करे करै करें होय होइ होवे होवै जाय जाइ जावे कहे कहै कहहिं सूँ रे अरु जौं तौं कबहुँ कबहूँ मोहि तोहि हरि गयो भयो लागो आप आपु कोई कछु काहू सब बिनु बिना".split())

def sanskrit(t):
    words = re.findall(r"[\u0900-\u0963\u0971-\u097F]+", t)
    if any(w in HINDI or w.endswith("में") or ("ँ" in w and "ँल्" not in w) for w in words):
        return False
    return any(w in ("च", "नैव", "तत्र", "यत्र", "एव") or "ः" in w or "ऽ" in w or w.endswith("्") or w.endswith("ं") for w in words)

def clean(t):
    t = re.sub(r"वि\s*[०.]\s*सं\s*[०.]?\s*", "विक्रम संवत् ", t)
    t = re.sub(r"[\u200b\u200c\u200d\ufeff]", "", t)
    t = re.sub(r"\([^()]*[०-९0-9][^()]*\)", "", t)          # source references are not read aloud
    t = re.sub(r"\[\s*[०-९0-9]+\s*\]", "", t)               # nor footnote marks
    t = re.sub(r"(?<=[\u0900-\u0963])[१-९][०-९]*", "", t)  # footnote numbers stuck to a word (not the ० of प्र०)
    t = re.sub(r"\.{3,}|…|•+", " ", t).replace("*", "").replace("\u097a", "\u092f")
    return " ".join(t.split()).replace(" ।", "।")

def spoken(t):
    return bool(re.search(r"[\u0904-\u0939\u0950]", t))

def pieces(p, limit=300):
    return (x for x in chunks(p, limit) if re.search(r"[\u0904-\u0939\u0950\u0958-\u0961\u0966-\u096F0-9A-Za-z]", x))     # the voice refuses a bare dash

def chunks(p, limit):
    buf = ""
    for s in re.split(r"(?<=[।॥?!])(?![’'”\"])\s*|(?<=[।॥?!][’'”\"])\s*", p):
        for s in (re.split(r"(?<=[;,—])\s*", s) if len(s) > limit else [s]):
            if buf and len(buf) + len(s) + 1 > limit:
                yield buf
                buf = ""
            buf = f"{buf} {s}".strip()
    if buf:
        yield buf

def paragraphs(name):
    """(class, text) of every <p>, numbered the way the mapping script numbers them"""
    t = open(os.path.join(BOOKS_DIR, name + ".html"), encoding="utf-8").read()
    for m in re.finditer(r"<p\b([^>]*)>([\s\S]*?)</p>", t):
        cls = (re.search(r'class="([^"]*)"', m[1]) or [0, ""])[1]
        yield cls, clean(html.unescape(re.sub(r"<[^>]+>", "", m[2])).replace("\xa0", " "))

def is_date(t):
    """the प्रवचन date line: the user wants no audio for it"""
    return bool(DATE.match(t)) and len(t) < 200 and bool(re.search("[०-९]", t))

DATE = re.compile(r"^\W{0,3}(प्रवचन\s*([—–-]|,?\s*(तिथि|दिनांक|मिति))|दिनांक\s*[०-९])")

def jobs_for(book, verses, summaries):
    P = list(paragraphs(book["file"]))
    skip = re.compile(r"cover|toc|foot-?note|futnoo?te?|(?:^| )fn(?: |$)|Page-Break", re.I)      # footnotes are never narrated
    title = next(t for c, t in P if c.startswith("cover-Book-Name"))
    chapters, joined, i = [], None, 0
    asked, pending = 0, False       # questions so far in this chapter; is the last one waiting for its answer
    contents = False                # inside a contents list or an opening त्वमेव page printed as a chapter
    while i < len(P):
        cls, t = P[i]
        if cls.startswith("Heading"):
            contents = bool(re.match(r"\s*(विषय|त्वमेव)", t))
        if contents or skip.search(cls) or not spoken(t) or (cls.startswith("TXT") and t.startswith("(")) or is_date(t):
            i += 1
            continue
        if cls.startswith("Heading") or not chapters:
            chapters.append({"title": t if cls.startswith("Heading") else title, "units": []})
            asked, pending = 0, False
        units = chapters[-1]["units"]
        label = LABEL.match(t)
        voice = "Anirban" if label and label[1] in ASKS else "Siddhant"
        intro = []                  # said by the narrator before a turn of the dialogue; not shown on the page
        if label:
            if label[1] in ASKS:
                if label[1] in ("प्र०", "प्रश्न", "शंका") or re.search(r"[?？][’”'\"]*$", t):
                    say = "फिर साधकने पूछा।" if asked else "एक साधकने प्रश्न किया।"
                    asked, pending = asked + 1, True
                else:
                    say, pending = "साधकने कहा।", False
            else:
                guest = any(u["text"].startswith("(ब्रह्मलीन स्वामी रामसुखदास") for u in units)     # a chapter by Swamiji in another's book
                who = "भगवान्" if label[1] == "भ०" else "स्वामीजी" if guest else book["who"]
                say = f"इसका उत्तर {who}ने इस प्रकार दिया।" if pending else f"इसपर {who}ने कहा।"
                pending = False
            intro = [["Siddhant", say, ""]]
        if re.match(r"shlok", cls, re.I) and not t.startswith("("):
            at, lines = [], []
            while i < len(P) and re.match(r"shlok", P[i][0], re.I) and not P[i][1].startswith("("):
                if P[i][1] and not is_date(P[i][1]):
                    at.append(i)
                    lines.append(P[i][1])
                i += 1
                if lines and re.search(r"॥[’”'\"]?$", lines[-1]):
                    break
            shown = " ".join(lines)
            said = LABEL.sub("", shown)
            if not sanskrit(said) or any(said.startswith(h) for h in book.get("hindi", [])) or any(a <= at[0] <= b for a, b in book.get("hindi_at", [])):
                segs = [[voice, x, x] for x in pieces(said)]
            else:
                padas = [" ".join(re.sub(r"[^\u0900-\u097F ]|[।॥०-९]", " ", x).split())
                         for line in lines for x in re.split(r"[।॥]+", LABEL.sub("", line))]
                padas = [x for x in padas if x]
                vid = f"v{len(verses):03d}"
                verses.append({"id": vid, "meter": "anuṣṭubh", "seed": 60, "no_sandhi": True,
                               "padas": [x + (" ॥" if k == len(padas) - 1 else " ।") for k, x in enumerate(padas)]})
                segs = [["V", vid, shown]]
            units.append({"at": at, "text": shown, "segs": intro + segs})
            joined = None
            continue
        said = LABEL.sub("", t)
        if joined and cls == "Normal":                      # a paragraph the page layout cut in two
            joined["at"].append(i)
            joined["text"] += " " + t
            joined["segs"] = [["Siddhant", x, x] for x in pieces(joined["text"])]
        else:
            read = said if re.search(r"[।॥?!,:;—’'\"]$", said) else said + "।"
            segs = [[voice, x, x] for x in pieces(read)]
            if not segs:                                    # a label with nothing after it: nothing to read
                i += 1
                continue
            if label:
                segs[0][2] = label[0] + segs[0][2]          # the page's label shows in the lyrics but is not spoken
            units.append({"at": [i], "text": t, "segs": intro + segs})
        joined = units[-1] if cls == "Normal" and not label and not re.search(r"[।॥?!:;—’'\"]$", units[-1]["text"]) else None
        i += 1
    if len(chapters) > 1 and chapters[0]["units"][0]["text"].startswith("त्वमेव"):
        chapters.pop(0)                                             # a cover verse printed before the first heading
    if book.get("no_title_page"):      # only new books: the recordings of older ones are numbered with it
        chapters.pop(0)                                             # the title page line: no audio for the cover
    texts = summaries.get(book["key"]) or [""] * len(chapters)     # not written yet: added by a later run
    assert len(texts) == len(chapters), (book["key"], len(texts), [c["title"] for c in chapters])
    for c, s in zip(chapters, texts):
        c["summary"] = ["अध्याय सार।", clean(c["title"]).rstrip("।") + "।"] + [x for x in re.split(r"(?<=[।?!])\s+", clean(s)) if x] if s else []
    return chapters

SCRIPT = r'''import json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
from maya3 import Maya3TTS
BOOKS = json.load(open("/tmp/books.json", encoding="utf-8"))
RATE, SEATS = 24000, 16
book = BOOKS[int(sys.argv[1])]
OUT = f"/kaggle/working/out/{book['key']}"
os.makedirs(OUT, exist_ok=True)
tts = Maya3TTS.from_pretrained("maya-research/maya2-native", max_seats=SEATS)

def narrate(req):
    voice, text = req
    tries = []
    for seed in (7, 8, 9):                  # a clip far too short or long for its text is retried
        a = tts.generate(text, lang="hi", voice=voice, normalize=True, seed=seed)
        pace = len(text) / (len(a) / RATE)
        tries.append((abs(pace - 13.5), seed, pace, a))
        if 8 <= pace <= 22 or len(text) < 30:
            return a, None
    _, _, pace, a = min(tries, key=lambda t: t[:2])
    return a, round(pace, 1)

start = time.time()
want = {(s[0], s[1]) for c in book["chapters"] for u in c["units"] for s in u["segs"] if s[0] != "V"}
want |= {("Siddhant", s) for c in book["chapters"] for s in c["summary"]}
order = sorted(want, key=lambda r: -len(r[1]))
with ThreadPoolExecutor(max_workers=SEATS) as ex:
    done = dict(zip(order, ex.map(narrate, order)))
tts.close()
print(f"{book['key']}: {len(order)} clips in {(time.time() - start) / 60:.1f} min", flush=True)

def save(a, name):
    os.makedirs(os.path.dirname(f"{OUT}/{name}"), exist_ok=True)
    wav = f"/tmp/clip{sys.argv[1]}.wav"
    sf.write(wav, a, RATE)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-b:a", "64k", f"{OUT}/{name}"], check=True)

def level(a):
    loud = a[np.abs(a) > 0.01]
    return float(np.sqrt(np.mean(loud ** 2))) if len(loud) else 0.0

def chant(vid, target):
    a, sr = sf.read(f"/kaggle/working/sanskrit/{vid}.wav", dtype="float32")
    assert sr == RATE, sr
    if a.ndim > 1:
        a = a.mean(1)
    have = level(a)
    return a * min(target / have, 0.97 / float(np.abs(a).max())) if have else a     # match the narrator without clipping

gap = lambda s: np.zeros(int(RATE * s), dtype=np.float32)
odd, lines_js, manifest = [], [], []
for n, ch in enumerate(book["chapters"]):
    name, full, lyric, target, at = f"ch{n:02d}", [], [], 0.08, 0.0
    for k, unit in enumerate(ch["units"]):
        clips, lines, lead = [], [], None
        for seg in unit["segs"]:
            if seg[0] == "V":
                audio, show, pause = chant(seg[1], target), seg[2], 0.35
            else:
                audio, pace = done[(seg[0], seg[1])]
                show, pause = seg[2], 0.3
                if pace is not None:
                    odd.append([name, k, pace, seg[1][:60]])
                if seg[0] == "Siddhant":
                    target = level(audio) or target
            start_at = sum(map(len, clips)) / RATE
            parts = [x for x in __import__("re").split(r"(?<=[।॥?!])\s+", show) if x]
            if not show and lead is None:      # words not on the page: the next line lights up from here
                lead = start_at
            for j, x in enumerate(parts):      # one lyric line per sentence, timed inside its own clip
                lines.append([round(lead if j == 0 and lead is not None else start_at, 2), x])
                start_at += len(audio) / RATE * len(x) / sum(map(len, parts))
            if parts:
                lead = None
            clips += [audio, gap(pause)]
        clip = np.concatenate(clips)
        file = f"{name}/{name}_p{k:03d}.mp3"
        save(clip, file)
        manifest.append({"file": file, "seconds": round(len(clip) / RATE, 2), "p": unit["at"], "text": unit["text"],
                         "lines": lines, "chapter": name, "title": ch["title"]})
        lyric += [[round(at + t, 2), x, int(j == 0)] for j, (t, x) in enumerate(lines)]
        full += [clip, gap(0.5)]
        at += (len(clip) + len(gap(0.5))) / RATE
    save(np.concatenate(full), f"{name}.mp3")
    clips, summary, t = [], [], 0
    for i, text in enumerate(ch["summary"]):
        audio, pace = done[("Siddhant", text)]
        if pace is not None:
            odd.append([name, "summary", pace, text[:60]])
        summary.append([round(t / RATE, 2), text, int(i < 3)])
        pause = gap(0.6 if i < 2 else 0.3)
        clips += [audio, pause]
        t += len(audio) + len(pause)
    if clips:
        save(np.concatenate(clips), f"{name}_summary.mp3")
    lines_js.append({"title": ch["title"], "full": lyric, "summary": summary})
    print(f"{book['key']} {name}: {at / 60:.1f} min, summary {t / RATE:.0f} s", flush=True)
with open(f"{OUT}/paragraphs.json", "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=1)
with open(f"{OUT}/{book['key']}_lines.js", "w", encoding="utf-8") as f:
    f.write("window.BOOK=" + json.dumps(lines_js, ensure_ascii=False, separators=(",", ":")) + ";\n")
json.dump(odd, open(f"{OUT}/check.json", "w", encoding="utf-8"), ensure_ascii=False)
print(f"{book['key']}: finished, {len(odd)} clips to check {odd[:5]}")
'''

RUN = '''import json, os, subprocess, time, zipfile
from concurrent.futures import ThreadPoolExecutor
start = time.time()
books = json.load(open("/tmp/books.json", encoding="utf-8"))
def run(gpu):                                     # each GPU narrates its books one after another
    return [subprocess.call(["/tmp/maya/bin/python", "-u", "/tmp/book.py", str(k)], env=dict(os.environ, CUDA_VISIBLE_DEVICES=str(gpu)))
            for k, b in enumerate(books) if b["gpu"] == gpu]
with ThreadPoolExecutor(2) as ex:
    codes = sum(ex.map(run, (0, 1)), [])
print(f"exit codes={codes}, {(time.time() - start) / 60:.1f} minutes")
assert not any(codes), "a book failed"
for book in json.load(open("/tmp/books.json", encoding="utf-8")):
    with zipfile.ZipFile(f"/kaggle/working/{book['key']}.zip", "w") as z:
        for d, _, files in os.walk(f"/kaggle/working/out/{book['key']}"):
            for f in files:
                z.write(os.path.join(d, f), os.path.relpath(os.path.join(d, f), "/kaggle/working/out"))
'''

UPLOAD = '''# Upload the recordings to R2, if the four secrets are attached to this notebook (Add-ons > Secrets)
import glob, json
try:
    from kaggle_secrets import UserSecretsClient
    get = UserSecretsClient().get_secret
    account, key, secret, bucket = (get(n).strip() for n in ("R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"))
except Exception as ex:
    print("NOT UPLOADED: the R2 secrets are not attached.", type(ex).__name__)
else:
    import boto3
    s3 = boto3.client("s3", endpoint_url=f"https://{account}.r2.cloudflarestorage.com", aws_access_key_id=key,
                      aws_secret_access_key=secret, region_name="auto")
    files = glob.glob("/kaggle/working/out/**/*.mp3", recursive=True)
    for f in files:
        s3.upload_file(f, bucket, "media/audio/" + f.split("/out/", 1)[1],
                       ExtraArgs={"ContentType": "audio/mpeg", "CacheControl": "public, max-age=31536000"})
    print("UPLOADED", len(files), "files")
'''

def main():
    base = json.load(open(os.path.join(ROOT, "anany_kaggle.ipynb"), encoding="utf-8"))
    src = ["".join(c["source"]) for c in base["cells"]]
    setup_v, sans, setup_m = src[1], src[2], src[3]
    summaries = json.load(open(os.path.join(HERE, "summaries.json"), encoding="utf-8"))
    b64 = lambda x: base64.b64encode(json.dumps(x, ensure_ascii=False).encode()).decode()
    squeeze = lambda x: base64.b64encode(lzma.compress(json.dumps(x, ensure_ascii=False).encode(), preset=9)).decode()
    for n, batch in enumerate(BATCHES, FIRST_BATCH):
        verses, books = [], []
        for b in batch:
            books.append({"key": b["key"], "gpu": b["gpu"], "chapters": jobs_for(b, verses, summaries)})
            if n > 51:      # every chapter summary must run at least a minute (the user's rule); about 12.4 characters a second
                short = [c["title"] for c in books[-1]["chapters"] if len(" ".join(c["summary"])) < 800
                         and sum(len(u["text"]) for u in c["units"]) > 2500]      # a very short chapter or letter may have a shorter one
                assert not short, (b["key"], len(short), "summaries missing or under a minute", short[:3])
        cells = [("markdown", "# Audio books: " + ", ".join(b["file"] for b in batch) + "\n\nGPU T4 x2, Internet on.")]
        if verses:
            sanskrit = re.sub(r'VERSES = json\.loads\(base64\.b64decode\("[^"]*"\)\)',
                              lambda m: f'VERSES = json.loads(__import__("lzma").decompress(base64.b64decode("{squeeze(verses)}")))', sans)
            cells += [("code", setup_v), ("code", sanskrit)]
        packed = squeeze(books)     # keeps the notebook small
        write = f'import base64, lzma\nopen("/tmp/books.json", "wb").write(lzma.decompress(base64.b64decode("{packed}")))\n'
        cells += [("code", setup_m), ("code", write), ("code", "%%writefile /tmp/book.py\n" + SCRIPT), ("code", RUN), ("code", UPLOAD)]
        for code in (SCRIPT, RUN, UPLOAD, write):
            compile(code, "cell", "exec")
        nb = {"nbformat": 4, "nbformat_minor": 5, "metadata": base["metadata"], "cells": []}
        for i, (kind, s) in enumerate(cells):
            c = {"cell_type": kind, "id": f"cell{i}", "metadata": {}, "source": s.strip("\n").splitlines(True)}
            if kind == "code":
                c.update(execution_count=None, outputs=[])
            nb["cells"].append(c)
        json.dump(nb, open(os.path.join(HERE, f"batch_{n}.ipynb"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        json.dump(books, open(os.path.join(HERE, f"batch_{n}_jobs.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"batch {n}: {len(verses)} Sanskrit verses")
        for b in books:
            segs = [s for c in b["chapters"] for u in c["units"] for s in u["segs"]]
            print(f"  {b['key']}: {len(b['chapters'])} chapters, {sum(len(c['units']) for c in b['chapters'])} paragraphs, "
                  f"{sum(len(s[1]) for s in segs if s[0] != 'V')} narrated chars, {sum(s[0] == 'Anirban' for s in segs)} question clips, {sum(s[0] != 'V' and s[2] == '' for s in segs)} intros")
        for v in verses:
            print("   ", v["id"], " ".join(v["padas"])[:90])

if __name__ == "__main__":
    main()

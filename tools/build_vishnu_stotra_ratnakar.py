"""Build "Gita Press Books/Gita Press Books/श्रीविष्णुस्तोत्ररत्नाकर.html" from the Word file (a Swadhyay publication).

    py -I -X utf8 tools/build_vishnu_stotra_ratnakar.py "<...>/श्रीविष्णुस्तोत्ररत्नाकर.docx"

26 stotras, each verse followed by its Hindi meaning (the grey paragraphs of the Word file). The meaning uses the
stotra-arth-pc class, so the reader's अर्थ button can hide it and leave the shlokas. The विषय-सूची table is dropped.

FIX holds the broken words found by reading. PROOF holds the corrections from comparing the text (2027-01-02) with
the Gita Press books in this library (स्तोत्ररत्नावली, श्रीनारायणकवच, श्रीहरिवंशपुराण) and with sanskritdocuments.org.
Readings that are only another edition's were left as the Word file has them. श्रीविष्णुस्तवराजः has NOT been compared:
no published text of it was found.
"""
import collections
import io
import os
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = 'श्रीविष्णुस्तोत्ररत्नाकर'
OUT = os.path.join(ROOT, 'Gita Press Books', 'Gita Press Books', NAME + '.html')
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
MEANING_COLOUR = '373737'

FIX = [
    ('श\u200dृ', 'शृ'),
    # भगवच्छरणस्तोत्रम् (the refrain and the broken words)
    ('ज्ञानं क साधनगणेन विना क मोक्षस्तत्त्वमध्यक्षरणं', 'ज्ञानं क्व साधनगणेन विना क्व मोक्षस्तस्मात्त्वमद्य शरणं'),
    ('तस्मात्त्वमघशरणं', 'तस्मात्त्वमद्य शरणं'),
    ('देहे विनश्यति', 'देहो विनश्यति'), ('वृद्धा प्रभावति', 'वृद्धा प्रधावति'), ('मृत्युर्वदा', 'मृत्युर्यदा'),
    ('तत्त्वं तपो न', 'तप्तं तपो न'), ('शुभकर्मवर्ता', 'शुभकर्मवार्ता'), ('ह्यवाच्य', 'ह्यवाप्य'),
    ('साधनगुणो', 'साधनगणो'),
    # कमलापत्यष्टकम्
    ('किमु जयेश्च', 'किमु जपैश्च'),
    # श्रीगोविन्दाष्टकम्
    ('मनोऽज्ञं', 'मनोज्ञं'), ('निहतलशिशुपालं', 'निहतशिशुपालं'),
    ('गदापाणेस्तदुरितदलनं', 'गदापाणेरेतद्दुरितदलनं'), ('विग्रहात्मा स्तोत्रं', 'विशुद्धात्मा स्तोत्रं'),
    ('पास्तविजनो', 'पास्तवृजिनो'),
    # plain broken words elsewhere
    ('इन्दादिदेवगण', 'इन्द्रादिदेवगण'), ('सुर्पणगल', 'सुपर्णगल'), ('विघृता', 'विधृता'),
    ('संयक्साह्यं', 'सम्यक्साह्यं'), ('जङ्घयोर्खिन्नयोर्ये', 'जङ्घयोः खिन्नयोर्ये'),
    # विष्णुपञ्जर ११: कौबेरी is the north, not the north-west
    ('उत्तर-पश्चिम की ओर गदाधर', 'उत्तर दिशा में गदाधर'),
]
# Keyed by the stotra's place in the Word file. Applied in the order written, to its shlokas and their meanings.
PROOF = {
    1: [('मुकुन्द सुरारे', 'मुकुन्द मुरारे'), ('दैत्यों के शत्रु और श्रीपति', 'मुर दैत्य के शत्रु और श्रीपति')],
    2: [('अश्री कीलकम्', 'ॐ ह्रीं कीलकम्')],
    3: [('कृद्द्वेषिणां केशिहा', 'कृद्द्वेषिहा केशिहा'), ('सूरजाखेलनः बालगोपालकः', 'सूरजाखेलनो बालगोपालकः')],
    7: [  # कमलापत्यष्टकम्
        ('सुदर्शनं सुप्रगतं', 'भुजगतल्पगतं'),
        ('जो सुन्दर दर्शन वाले, सहजगम्य,', 'जो शेषनाग की शय्या पर विराजने वाले,'),
        ('अतिसितकोमलनीलतनुं', 'अलिकुलासितकोमलकुन्तलं'),
        ('अत्यन्त कोमल नीलवर्ण देह वाले', 'भौंरों के समान काले और कोमल केशों वाले'),
        ('विषयरूपरतातिमपहाय', 'विषयलम्पटतामपहाय'),
        ('सकलमेव चरं सचराचरं', 'सकलमेव चलं सचराचरं'),
        ('विवेकदृशा ध्रुवं', 'विवेकदृशा द्रुतं'),
        ('निश्चयपूर्वक कमलापति का भजन करो', 'शीघ्र ही कमलापति का भजन करो'),
        ('शिवविरिञ्चिभिरर्चितं', 'शिवविरिञ्चिमहेन्द्रनुतं'),
        ('शिव और ब्रह्मा जिनकी सदा पूजा करते हैं', 'शिव, ब्रह्मा और इन्द्र जिनकी सदा स्तुति करते हैं'),
        ('समाधितचेतसा', 'समाहितचेतसा'),
    ],
    8: [  # श्रीगोविन्दाष्टकम्
        ('रमाविहारं ब्रजनवनिहारं', 'रमाग्रीवाहारं व्रजवनविहारं'),
        ('रमा के प्रिय, ब्रजवन में', 'लक्ष्मीजी के कण्ठहार, व्रजवन में'),
        ('महामोदीस्थानं', 'महाम्भोधिस्थानं'),
        ('यमरतिम्', 'यमरतम्'),
        ('वे महान् आनन्द के धाम,', 'वे क्षीरसागर में निवास करने वाले, यम-नियमों में रमने वाले,'),
        ('धिया ध्येयं', 'धिया धीरैर्ध्येयं'),
        ('वे बुद्धि से ध्यान करने योग्य', 'वे धीर पुरुषों की बुद्धि से ध्यान करने योग्य'),
        ('नवनुतं', 'नवतनुं'),
        ('और सदा नवीन स्तुति के अधिकारी हैं', 'और नित्य नवीन स्वरूप वाले हैं'),
        ('गतिततमरालं', 'गतिहतमरालं'),
        ('कालस्वरूप, परम गति देने वाले', 'कालस्वरूप, अपनी चाल से हंस को भी मात करने वाले'),
        ('स्वकृतनवनीतं', 'स्वदितनवनीतं'),
        ('अपने हाथों से माखन बनाने वाले', 'माखन का स्वाद लेने वाले'),
        ('सुरपतिनिकेतं कृतपतिं', 'सुरपतिकनिष्ठं क्रतुपतिं'),
        ('देवाधिपति के आश्रय, समस्त कर्मों के स्वामी', 'देवराज इन्द्र के छोटे भाई (उपेन्द्र), यज्ञों के स्वामी'),
    ],
    14: [('योगी योगनिष्णातं', 'योगीशं योगनिष्णातं'), ('चन्द्रायणसहस्राणि', 'चान्द्रायणसहस्राणि')],
    18: [  # भगवच्छरणस्तोत्रम्
        ('चित्तं च क्षीयति', 'चित्तं च खिद्यति'),
        ('विषयेषु नान्यत् तस्मात्', 'विषयेषु नान्तस्तस्मात्'),
        ('मन क्षीण होता जाता है', 'मन खिन्न होता रहता है'),
        ('किसी श्रेष्ठ तत्त्व में नहीं', 'भीतर के आत्मतत्त्व में नहीं'),
        ('आयाव्ययो मम भवत्यधिको विनीतो', 'आयाद्व्ययो मम भवत्यधिकोऽविनीते'),
        ('निबला शमाद्याः', 'निबलाः शमाद्याः'),
        ('किं वदेम', 'किं वदेयं'),
        ('मेरा आना-जाना और संसार का व्यय बढ़ता है;', 'मुझ असंयमी के जीवन में आय से व्यय अधिक हो रहा है;'),
        ('साधन मुझमें दुर्बल हैं। मृत्यु भी मुझे सतत् पीड़ा देती है—मैं और क्या कहूँ? हे दीनबन्धु, आप ही मेरा सहारा हैं।',
         'साधन दुर्बल हैं। जब मृत्यु मुझे आ सताएगी, तब मैं क्या कहूँगा? इसलिए हे दीनबन्धु, आप ही मेरी शरण हैं।'),
        ('मयेह तप्तं वाचा', 'मयेह तन्वा वाण्या'),
        ('न जपेत्सदा', 'न जपेद्रसज्ञा'),
        ('आपका मन्त्र भी नियमित नहीं जपा', 'मेरी जीभ ने आपका मन्त्र भी नहीं जपा'),
        ('साङ्ख्यं नास्ति', 'साप्यद्य नास्ति'),
        ('दृष्टिर्भूतविषया', 'दृष्टिर्न भूतविषया'),
        ('तदीयं विषयीकुरोति', 'तदियं विषयीकरोति'),
        ('न चास्ति', 'न चेत्स्यात्'),
        ('मम मुक्तिः कथं', 'मम मुत्कथं'),
        ('फिर मेरी मुक्ति कैसे हो?', 'फिर मुझे आनन्द कैसे मिले?'),
        ('तामविहाय', 'तानविहाय'),
        ('कान्तामुखत्वमपहाय', 'क्वान्तर्मुखत्वमपहाय'),
        ('गृहादपि', 'गृहाद्यपि'),
        ('नासीदिदं हृतहृदं', 'नासीदसौ हृतहृदो'),
        ('सा चायुधा', 'सा चाधुना'),
        ('गृहकुटुम्बजनाश्रयाद्वारा', 'गृहकुटुम्बगजाश्वदारा'),
        ('यदेदृक्किमथेन्द्रपुत्रश्च', 'यदैहिकमथेन्द्रपुरश्च'),
        ('धन, घर, परिवार, सम्बन्धी, आश्रय और राज्य—जो कुछ भी मिलता है',
         'धन, घर, परिवार, हाथी-घोड़े, पत्नी, इस लोक का राज्य और इन्द्रपुरी—जो कुछ भी मिल जाए'),
        ('योगं विनाश्रित मनसः', 'योगं विनास्ति मनसः'),
        ('तीर्थादिसेवनमहाविधिना', 'तीर्थादिसेवनमहो विधिना'),
        ('मैंने तीर्थ आदि के सेवन का वह महान् विधान नहीं किया', 'अहो! मैंने विधिपूर्वक तीर्थ आदि का वह सेवन नहीं किया'),
        ('साधनबलो', 'साधनलवो'),
        ('उन साधनों का बल नहीं है', 'उन साधनों का लेश भी नहीं है'),
        ('गिरिजेश मेघ', 'गिरिजेश मेश'),
        ('गिरिश मुकुन्द साम्ब ।', 'गिरीश मुकुन्द साम्ब ।'),
        ('कथञ्चन वा विहाय', 'कथञ्चन वां विहाय'),
        ('तस्माद्भवो', 'तस्मात्प्रभो'),
        ('गिरिजेश, मेघश्याम, शम्भु, जनार्दन, गिरिश,', 'गिरिजेश, लक्ष्मीपति, शम्भु, जनार्दन, गिरीश,'),
        ('आपको छोड़कर मेरी कोई दूसरी गति नहीं है। कृपा करके',
         'आप दोनों (हरि-हर) को छोड़कर मेरी कोई दूसरी गति नहीं है। इसलिए हे प्रभो, कृपा करके'),
        ('भक्तिमद्भाः', 'भक्तिमद्धा'),
        ('और परमात्मा में भक्ति से सम्पन्न होते हैं', 'और निश्चय ही परमात्मा में भक्ति पाते हैं'),
        # verses ११-२०: the refrain
        ('तस्माच्चरणं', 'तस्मात्त्वमद्य शरणं'),
        ('आपके चरण ही मेरी शरण हैं', 'आप ही मेरी शरण हैं'),
        ('मैं आपके चरणों की शरण लेता हूँ', 'मैं आपकी शरण लेता हूँ'),
        ('मैं आपके चरणों की शरण हूँ', 'मैं आपकी शरण हूँ'),
    ],
    19: [('दुर्वासनाः मम', 'दुर्वासना मम')],
    24: [  # नारायणवर्म
        ('शिखया न्यसेत्', 'शिखया दिशेत्'),
        ('ॐ विष्णवे नमः ।', 'ॐ विष्णवे नम इति ।'),
        ('इत्यात्मानं परं', 'आत्मानं परमं'),
        ('मांऽध्वनि', 'माऽध्वनि'),
        ('भरताग्रजो माम्', 'भरताग्रजोऽस्मान्'),
        ('कामदेवाद्धयग्रीवो', 'कामदेवाद्धयशीर्षा'),
        ('काल्किः कलेः', 'कल्किः कलेः'),
        ('आसङ्गव आत्तवेणुः', 'आसङ्गवमात्तवेणुः'),
        ('नरेन्द्र विद्रावय', 'दरेन्द्र विद्रावय'),
        ('हे कृष्ण के तेज से परिपूर्ण प्रभु, भयानक दृष्टि वाले यातुधान, प्रमथ, प्रेत, मातृगण और पिशाचों को भगाइए; आपके प्रचंड नाद से शत्रुओं के हृदय काँपें।',
         'हे शंखश्रेष्ठ पाञ्चजन्य! भगवान् कृष्ण के फूँकने पर भयंकर नाद करके शत्रुओं के हृदय कँपा दीजिए और यातुधान, प्रमथ, प्रेत, मातृगण, पिशाच आदि भयानक दृष्टि वालों को दूर भगाइए।'),
        ('द्विषामघानां', 'द्विषामघोनां'),
        ('भूतेभ्योऽघेभ्य', 'भूतेभ्योंऽहोभ्य'),
        ('येऽन्ये श्रेयःप्रतीपकाः', 'ये नः श्रेयःप्रतीपकाः'),
        ('स्तोत्रस्तोमश्', 'स्तोत्रस्तोभश्'),
        ('व्याध्यादिभ्यश्च', 'व्याघ्रादिभ्यश्च'),
        ('ग्रह और रोग आदि से', 'ग्रह और बाघ आदि हिंसक जीवों से'),
        ('विश्वरूपाच्छक्रतुः', 'विश्वरूपाच्छतक्रतुः'),
    ],
    25: [('नतमतिः मस्तकेनानमेद्यः', 'नतमतिर्मस्तकेनानमेद्यः')],
    26: [('कल्किर्विहरति', 'कल्किर्विहरसि'), ('न मन्ये तत्तत्स्थानं', 'न मन्ये तत्स्थानं'),
         ('शिरो नाकः नेत्रे', 'शिरो नाको नेत्रे'), ('प्रसीदेति ब्रूयन्नमरवर', 'प्रसीदेत्याजल्पन्नमरवर')],
}
DIGITS = '०१२३४५६७८९'
# The order the user gave (2027-01-02); each number is the stotra's place in the Word file.
ORDER = [24, 2, 1, 3, 4, 23, 13, 12, 22, 10, 14, 11, 18, 16, 21, 17, 25, 26, 15, 9, 19, 5, 8, 6, 7, 20]
SPEAKER = re.compile(r'^([^\n।॥]*(?:उवाच|ोवाच|ुवाच|ऊचुः)\s*।)\s*')
used = collections.Counter()


def paragraphs(path):
    """(style, colour set, text) of every body paragraph; tables (the विषय-सूची) are skipped."""
    root = ET.fromstring(zipfile.ZipFile(path).read('word/document.xml'))
    for el in root.find(W + 'body'):
        if el.tag != W + 'p':
            continue
        style = el.find(W + 'pPr/' + W + 'pStyle')
        colours = {c.get(W + 'val') for r in el.findall('.//' + W + 'r') for c in r.findall(W + 'rPr/' + W + 'color')}
        text = ''
        for e in el.iter():
            if e.tag == W + 't':
                text += e.text or ''
            elif e.tag == W + 'br' and e.get(W + 'type') != 'page':
                text += '\n'
        yield (style.get(W + 'val') if style is not None else ''), colours, text


def clean(text):
    for old, new in FIX:
        used[old] += text.count(old)
        text = text.replace(old, new)
    return '\n'.join(' '.join(line.split()) for line in text.split('\n') if line.strip())


def html(text):
    return text.replace('&', '&amp;').replace('<', '&lt;').replace('\n', '<br>')


def verse(text):
    """A danda and the verse number never wrap away from the last word of the line."""
    text = re.sub(' +([।॥])', '\u00a0\\1', text)
    return html(re.sub('॥ +([%s]+) *॥' % DIGITS, '॥\u00a0\\1॥', text))


def build(path):
    out, prose, started = [], [], False

    def flush():
        if prose:                                  # the विनियोग: prose set line by line in the Word file
            out.append(('Shlok', '\n'.join(prose)))
            del prose[:]

    for style, colours, raw in paragraphs(path):
        text = clean(raw)
        started = started or (style == 'Heading1' and re.match('[%s]+\\. ' % DIGITS, text) is not None)
        if not started or not text:
            continue
        if style == 'Shlok' and '॥' not in text:
            prose.append(text)
            continue
        flush()
        if style == 'Heading1':
            out.append(('raw', '<hr>'))
            out.append(('Heading', text))
        elif style == 'Center':
            out.append(('stotra-vlabel' if len(text) < 30 else 'Normal center', text))
        elif MEANING_COLOUR in colours:
            out.append(('stotra-arth-pc', text))
        else:
            m = SPEAKER.match(text)
            if m:
                out.append(('Uvaacha', m.group(1)))
                text = text[m.end():]
            out.append(('Shlok', text))
    flush()
    return out


def proofread(out):
    """The PROOF corrections, each only inside its own stotra."""
    res, chapter, found = [], 0, collections.Counter()
    for kind, text in out:
        chapter += kind == 'Heading'
        if kind not in ('Heading', 'raw'):
            for old, new in PROOF.get(chapter, []):
                found[chapter, old] += text.count(old)
                text = text.replace(old, new)
        res.append((kind, text))
    missing = [(c, old) for c, pairs in PROOF.items() for old, _ in pairs if not found[c, old]]
    if missing:
        raise SystemExit('PROOF not found: %s' % missing)
    print('proofread:', sum(found.values()), 'places')
    return res


def reorder(out):
    """The stotras in ORDER, renumbered १, २, ३ ..."""
    chapters = []
    for kind, text in out:
        if kind == 'raw':
            chapters.append([])
        chapters[-1].append((kind, text))
    if sorted(ORDER) != list(range(1, len(chapters) + 1)):
        raise SystemExit('ORDER does not name all %d stotras once' % len(chapters))
    res = []
    for new, old in enumerate(ORDER, 1):
        number = ''.join(DIGITS[int(d)] for d in str(new))
        res += [(k, re.sub('^[%s]+\\.' % DIGITS, number + '.', t) if k == 'Heading' else t) for k, t in chapters[old - 1]]
    return res


def check(out):
    """Verse numbers run 1, 2, 3 ... in every stotra, and every numbered verse has its meaning."""
    chapter, numbers, problems = '', [], []

    def close():
        if chapter and numbers != list(range(1, len(numbers) + 1)):
            problems.append('%s: verse numbers %s' % (chapter, numbers))

    for i, (kind, text) in enumerate(out):
        if kind == 'Heading':
            close()
            chapter, numbers = text, []
        elif kind == 'Shlok':
            found = [int(n) for n in re.findall('॥\\s*([%s]+)\\s*॥' % DIGITS, text)]
            numbers += found
            if found and (i + 1 >= len(out) or out[i + 1][0] != 'stotra-arth-pc'):
                problems.append('%s: no meaning after verse %s' % (chapter, found))
    close()
    return problems


def main():
    out = reorder(proofread(build(sys.argv[1])))
    missing = [old for old, _ in FIX if not used[old]]
    if missing:
        raise SystemExit('FIX not found: %s' % missing)
    title = [('cover-Book-Name', NAME),
             ('cover-subtitle', 'भगवान् श्रीविष्णु के पावन स्तोत्रों का संकलन'),
             ('cover-subtitle', 'संस्कृत मूल पाठ और प्रत्येक श्लोक के नीचे सरल हिंदी भावार्थ'),
             ('Image', '<img src="image/swadhyay-logo.webp" alt="स्वाध्याय" style="display:block;width:240px;max-width:100%;height:auto;margin:1em auto">'),
             ('cover-Publisher-Note', 'स्वाध्याय')]
    body = ['<p class="%s">%s</p>' % (k, t) for k, t in title]
    body += ['\n%s\n' % t if k == 'raw' else '<p class="%s">%s</p>' % (k, verse(t) if k == 'Shlok' else html(t)) for k, t in out]
    doc = ('<!DOCTYPE html>\n<html lang="hi">\n<head>\n<meta charset="UTF-8">\n'
           '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>%s</title>\n'
           '<link rel="stylesheet" href="../../master.css">\n</head>\n<body>\n' % NAME) + '\n'.join(body) + '\n</body>\n</html>\n'
    io.open(OUT, 'w', encoding='utf-8', newline='\n').write(doc)
    print(collections.Counter(k for k, _ in out).most_common())
    print('chapters:', sum(k == 'Heading' for k, _ in out))
    print('replaced:', sum(used.values()), 'places')
    for p in check(out):
        print('CHECK', p)


main()

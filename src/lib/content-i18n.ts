import type { Lang } from "./types";

/**
 * Telugu and Hindi for the built-in example content, looked up by the exact English text.
 * As soon as a creator edits a line it no longer matches, so a stale translation can never be shown —
 * their own words are displayed exactly as entered.
 */
const T: Record<string, [te: string, hi: string]> = {
  /* service names */
  "New savings account opening": ["కొత్త సేవింగ్స్ ఖాతా తెరవడం", "नया बचत खाता खोलना"],
  "KYC update": ["KYC అప్‌డేట్", "KYC अपडेट"],
  "Passbook update": ["పాస్‌బుక్ అప్‌డేట్", "पासबुक अपडेट"],
  "New passbook request": ["కొత్త పాస్‌బుక్ అభ్యర్థన", "नई पासबुक का अनुरोध"],
  "Cheque book request": ["చెక్ బుక్ అభ్యర్థన", "चेक बुक का अनुरोध"],
  "New ATM/debit card request": ["కొత్త ATM/డెబిట్ కార్డు", "नया ATM/डेबिट कार्ड"],
  "Mobile banking issues": ["మొబైల్ బ్యాంకింగ్ సమస్యలు", "मोबाइल बैंकिंग की दिक्कतें"],
  "Address update": ["చిరునామా అప్‌డేట్", "पता अपडेट"],
  "Update/change mobile number": ["మొబైల్ నంబర్ మార్పు", "मोबाइल नंबर बदलना"],
  "Other banking enquiry": ["ఇతర బ్యాంకింగ్ విచారణ", "अन्य बैंकिंग पूछताछ"],
  "Cash deposit or withdrawal": ["నగదు జమ లేదా విత్‌డ్రా", "नकद जमा या निकासी"],

  /* form names */
  "Savings Account Opening Form": ["సేవింగ్స్ ఖాతా ప్రారంభ ఫారం", "बचत खाता खोलने का फ़ॉर्म"],
  "KYC Update Form": ["KYC అప్‌డేట్ ఫారం", "KYC अपडेट फ़ॉर्म"],
  "New Passbook Request Form": ["కొత్త పాస్‌బుక్ అభ్యర్థన ఫారం", "नई पासबुक अनुरोध फ़ॉर्म"],
  "Cheque Book Request Slip": ["చెక్ బుక్ అభ్యర్థన స్లిప్", "चेक बुक अनुरोध पर्ची"],
  "Debit Card Application Form": ["డెబిట్ కార్డు దరఖాస్తు ఫారం", "डेबिट कार्ड आवेदन फ़ॉर्म"],
  "Address Change Request Form": ["చిరునామా మార్పు అభ్యర్థన ఫారం", "पता बदलने का फ़ॉर्म"],
  "Mobile Number Change Request Form": ["మొబైల్ నంబర్ మార్పు ఫారం", "मोबाइल नंबर बदलने का फ़ॉर्म"],

  /* documents */
  "Identity proof (for example Aadhaar or another accepted ID)": ["గుర్తింపు రుజువు (ఉదా: ఆధార్ లేదా అంగీకరించే ఇతర ఐడీ)", "पहचान का प्रमाण (जैसे आधार या कोई और मान्य आईडी)"],
  "PAN card or the accepted alternative": ["పాన్ కార్డు లేదా అంగీకరించే ప్రత్యామ్నాయం", "पैन कार्ड या मान्य विकल्प"],
  "Passport-size photographs": ["పాస్‌పోర్ట్ సైజు ఫోటోలు", "पासपोर्ट साइज़ फ़ोटो"],
  "Any other document the bank asks for": ["బ్యాంక్ అడిగే ఇతర పత్రాలు", "बैंक जो और दस्तावेज़ माँगे"],
  "Identity proof accepted by the bank": ["బ్యాంక్ అంగీకరించే గుర్తింపు రుజువు", "बैंक को मान्य पहचान का प्रमाण"],
  "Address proof, if your address has changed": ["చిరునామా మారితే, చిరునామా రుజువు", "पता बदला हो तो पते का प्रमाण"],
  "Passbook or account number": ["పాస్‌బుక్ లేదా ఖాతా నంబర్", "पासबुक या खाता नंबर"],
  "Your passbook": ["మీ పాస్‌బుక్", "आपकी पासबुक"],
  "Account number": ["ఖాతా నంబర్", "खाता नंबर"],
  "Old passbook, if you still have it": ["పాత పాస్‌బుక్ ఉంటే అది", "पुरानी पासबुक, अगर आपके पास है"],
  "Proof of your new address accepted by the bank": ["బ్యాంక్ అంగీకరించే కొత్త చిరునామా రుజువు", "बैंक को मान्य नए पते का प्रमाण"],

  /* details and instructions */
  "Tell the staff which details have changed, such as your address, mobile number or identity document.": ["చిరునామా, మొబైల్ నంబర్ లేదా గుర్తింపు పత్రం వంటి ఏ వివరాలు మారాయో సిబ్బందికి చెప్పండి.", "स्टाफ़ को बताइए कि कौन-सी जानकारी बदली है, जैसे पता, मोबाइल नंबर या पहचान पत्र।"],
  "Collect the form from the enquiry section.": ["ఎంక్వైరీ కౌంటర్ దగ్గర ఫారం తీసుకోండి.", "पूछताछ काउंटर से फ़ॉर्म लीजिए।"],
  "Fill in your details exactly as they appear on your identity proof.": ["మీ ఐడీ ప్రూఫ్‌లో ఉన్నట్లే మీ డీటెయిల్స్ రాయండి.", "अपनी जानकारी ठीक वैसे भरिए जैसी पहचान पत्र पर है।"],
  "Carry the original documents and copies.": ["ఒరిజినల్ డాక్యుమెంట్లు, వాటి కాపీలు తీసుకురండి.", "ओरिजिनल डॉक्यूमेंट और उनकी कॉपी साथ रखिए।"],
  "Submit the form at the assigned counter.": ["చెప్పిన కౌంటర్‌లో ఫారం ఇవ్వండి.", "बताए गए काउंटर पर फ़ॉर्म जमा कीजिए।"],
  "Fill in the details that need to be updated.": ["అప్‌డేట్ చేయాల్సిన డీటెయిల్స్ రాయండి.", "जो जानकारी बदलनी है वह भरिए।"],
  "Submit the form with your documents at the assigned counter.": ["డాక్యుమెంట్లతో పాటు ఫారం చెప్పిన కౌంటర్‌లో ఇవ్వండి.", "दस्तावेज़ों के साथ फ़ॉर्म बताए गए काउंटर पर जमा कीजिए।"],
  "Take your passbook to the assigned counter.": ["మీ పాస్‌బుక్ చెప్పిన కౌంటర్‌కి తీసుకెళ్ళండి.", "अपनी पासबुक बताए गए काउंटर पर ले जाइए।"],
  "Check the printed entries before you leave.": ["వెళ్ళే ముందు ప్రింట్ అయిన ఎంట్రీలు చూసుకోండి.", "जाने से पहले छपी एंट्री जाँच लीजिए।"],
  "Fill in your account details.": ["మీ అకౌంట్ డీటెయిల్స్ రాయండి.", "अपने खाते की जानकारी भरिए।"],
  "Collect the request slip from the enquiry section.": ["ఎంక్వైరీ కౌంటర్ దగ్గర రిక్వెస్ట్ స్లిప్ తీసుకోండి.", "पूछताछ काउंटर से अनुरोध पर्ची लीजिए।"],
  "Submit the slip at the assigned counter.": ["చెప్పిన కౌంటర్‌లో స్లిప్ ఇవ్వండి.", "बताए गए काउंटर पर पर्ची जमा कीजिए।"],
  "Never share your card PIN or OTP with anyone.": ["మీ కార్డు PIN లేదా OTP ఎవరికీ చెప్పకండి.", "अपने कार्ड का PIN या OTP किसी को न बताएँ।"],
  "Keep your phone with you.": ["మీ ఫోన్ మీతో ఉంచుకోండి.", "अपना फ़ोन साथ रखिए।"],
  "Explain the problem to the staff at the assigned counter.": ["చెప్పిన కౌంటర్‌లో సిబ్బందికి ప్రాబ్లమ్ చెప్పండి.", "बताए गए काउंटर पर स्टाफ़ को दिक्कत बताइए।"],
  "Never share your password, PIN or OTP with anyone.": ["మీ పాస్‌వర్డ్, PIN లేదా OTP ఎవరికీ చెప్పకండి.", "अपना पासवर्ड, PIN या OTP किसी को न बताएँ।"],
  "Write your new address exactly as it appears on the address proof.": ["చిరునామా రుజువులో ఉన్నట్లే కొత్త చిరునామా రాయండి.", "नया पता ठीक वैसे लिखिए जैसा पते के प्रमाण पर है।"],
  "Visit the branch in person.": ["మీరే స్వయంగా శాఖకు రావాలి.", "आप ख़ुद शाखा आइए।"],
  "Fill in the old and new mobile numbers.": ["పాత, కొత్త మొబైల్ నంబర్లు రాయండి.", "पुराना और नया मोबाइल नंबर भरिए।"],
  "The staff will verify your identity before changing the number.": ["నంబర్ మార్చే ముందు సిబ్బంది మీ గుర్తింపు తనిఖీ చేస్తారు.", "नंबर बदलने से पहले स्टाफ़ आपकी पहचान जाँचेगा।"],
  "Tell the staff at the enquiry section what you need.": ["మీకు ఏం కావాలో ఎంక్వైరీ కౌంటర్ దగ్గర సిబ్బందికి చెప్పండి.", "पूछताछ काउंटर पर स्टाफ़ को अपना काम बताइए।"],
  "Fill in a deposit or withdrawal slip.": ["జమ లేదా విత్‌డ్రాయల్ స్లిప్ నింపండి.", "जमा या निकासी पर्ची भरिए।"],
  "Take it to the cash counter with your passbook.": ["పాస్‌బుక్‌తో పాటు నగదు కౌంటర్‌కి తీసుకెళ్ళండి.", "पासबुक के साथ नकद काउंटर पर ले जाइए।"],

  /* common questions */
  "I forgot my password": ["నా పాస్‌వర్డ్ మర్చిపోయాను", "मैं अपना पासवर्ड भूल गया"],
  "Use the forgot password option in the bank's official app, or ask the staff for help.": ["బ్యాంక్ అధికారిక యాప్‌లోని 'పాస్‌వర్డ్ మర్చిపోయాను' ఎంపిక వాడండి, లేదా సిబ్బందిని అడగండి.", "बैंक के आधिकारिक ऐप में 'पासवर्ड भूल गए' विकल्प चुनिए, या स्टाफ़ से मदद लीजिए।"],
  "The app is not opening": ["యాప్ తెరుచుకోవడం లేదు", "ऐप नहीं खुल रहा"],
  "Check your internet connection and update the app from the official app store.": ["ఇంటర్నెట్ చెక్ చేసి, అధికారిక యాప్ స్టోర్ నుండి యాప్ అప్‌డేట్ చేయండి.", "इंटरनेट जाँचिए और आधिकारिक ऐप स्टोर से ऐप अपडेट कीजिए।"],
  "I am not receiving OTP messages": ["నాకు OTP సందేశాలు రావడం లేదు", "मुझे OTP संदेश नहीं मिल रहे"],
  "Check that your phone has network. Ask the staff to confirm your registered mobile number.": ["ఫోన్‌లో నెట్‌వర్క్ ఉందో చూడండి. నమోదైన మొబైల్ నంబర్‌ను సిబ్బందితో నిర్ధారించుకోండి.", "फ़ोन में नेटवर्क जाँचिए। स्टाफ़ से अपना दर्ज मोबाइल नंबर पक्का कराइए।"],

  /* sample form fields */
  "Name": ["పేరు", "नाम"],
  "Date of birth": ["పుట్టిన తేదీ", "जन्म तिथि"],
  "Mobile number": ["మొబైల్ నంబర్", "मोबाइल नंबर"],
  "Address": ["చిరునామా", "पता"],
  "Account type": ["ఖాతా రకం", "खाते का प्रकार"],
  "Signature": ["సంతకం", "हस्ताक्षर"],
  "Reason": ["కారణం", "कारण"],
  "Number of cheque leaves": ["చెక్ లీఫ్‌ల సంఖ్య", "चेक पन्नों की संख्या"],
  "Name to print on card": ["కార్డుపై ముద్రించాల్సిన పేరు", "कार्ड पर छपने वाला नाम"],
  "New address": ["కొత్త చిరునామా", "नया पता"],
  "Old mobile number": ["పాత మొబైల్ నంబర్", "पुराना मोबाइल नंबर"],
  "New mobile number": ["కొత్త మొబైల్ నంబర్", "नया मोबाइल नंबर"],
  "Write your full name as it appears on your identity proof.": ["గుర్తింపు పత్రంలో ఉన్నట్లే పూర్తి పేరు రాయండి.", "पूरा नाम वैसे लिखिए जैसा पहचान पत्र पर है।"],
  "Copy your account number from your passbook.": ["పాస్‌బుక్ నుండి ఖాతా నంబర్ చూసి రాయండి.", "पासबुक से खाता नंबर देखकर लिखिए।"],
  "Write the day, month and year.": ["రోజు, నెల, సంవత్సరం రాయండి.", "दिन, महीना और साल लिखिए।"],
  "Write the 10-digit mobile number you use.": ["మీరు వాడే 10 అంకెల మొబైల్ నంబర్ రాయండి.", "अपना 10 अंकों का मोबाइल नंबर लिखिए।"],
  "Write your current address with the PIN code.": ["పిన్ కోడ్‌తో ప్రస్తుత చిరునామా రాయండి.", "पिन कोड के साथ मौजूदा पता लिखिए।"],
  "Sign the same way you sign for the bank.": ["బ్యాంక్‌లో చేసే విధంగానే సంతకం చేయండి.", "वैसा ही हस्ताक्षर कीजिए जैसा बैंक में करते हैं।"],
  "Write or tick the type of account you want.": ["మీకు కావాల్సిన ఖాతా రకం రాయండి లేదా టిక్ చేయండి.", "जो खाता चाहिए उसका प्रकार लिखिए या टिक कीजिए।"],
  "Write why you need a new passbook.": ["కొత్త పాస్‌బుక్ ఎందుకు కావాలో రాయండి.", "लिखिए कि नई पासबुक क्यों चाहिए।"],
  "Write how many cheque leaves you need.": ["ఎన్ని చెక్ లీఫ్‌లు కావాలో రాయండి.", "लिखिए कि कितने चेक पन्ने चाहिए।"],
  "Write the name in capital letters.": ["పేరును పెద్ద అక్షరాల్లో రాయండి.", "नाम बड़े अक्षरों में लिखिए।"],
  "Write the new address with the PIN code.": ["పిన్ కోడ్‌తో కొత్త చిరునామా రాయండి.", "पिन कोड के साथ नया पता लिखिए।"],
  "Write the number the bank has now.": ["ప్రస్తుతం బ్యాంక్ వద్ద ఉన్న నంబర్ రాయండి.", "बैंक के पास अभी जो नंबर है वह लिखिए।"],
  "Write the new number carefully and check each digit.": ["కొత్త నంబర్ జాగ్రత్తగా రాసి ప్రతి అంకె చూసుకోండి.", "नया नंबर ध्यान से लिखिए और हर अंक जाँचिए।"],

  /* sample branch sections */
  "Enquiry Desk": ["విచారణ డెస్క్", "पूछताछ डेस्क"],
  "Enquiry section": ["విచారణ విభాగం", "पूछताछ काउंटर"],
  "Counter 1": ["కౌంటర్ 1", "काउंटर 1"],
  "Counter 2": ["కౌంటర్ 2", "काउंटर 2"],
  "Counter 3": ["కౌంటర్ 3", "काउंटर 3"],
  "Counter 4": ["కౌంటర్ 4", "काउंटर 4"],
  "Exit": ["బయటికి వెళ్ళే దారి", "बाहर जाने का रास्ता"],
  "Form supply": ["ఫారాలు ఇవ్వడం", "फ़ॉर्म देना"],
  "General enquiries": ["సాధారణ విచారణ", "सामान्य पूछताछ"],
  "Fingerprint/biometric assistance": ["వేలిముద్ర/బయోమెట్రిక్ సహాయం", "फ़िंगरप्रिंट/बायोमेट्रिक सहायता"],
  "Customer guidance": ["కస్టమర్ మార్గదర్శనం", "ग्राहक मार्गदर्शन"],
  "Token assistance": ["టోకెన్ సహాయం", "टोकन सहायता"],
  "Cash deposits": ["నగదు జమ", "नकद जमा"],
  "Cash withdrawals": ["నగదు విత్‌డ్రా", "नकद निकासी"],
  "Account opening": ["ఖాతా తెరవడం", "खाता खोलना"],
  "KYC updates": ["KYC అప్‌డేట్స్", "KYC अपडेट"],
  "Passbook updates": ["పాస్‌బుక్ అప్‌డేట్స్", "पासबुक अपडेट"],
  "Card services": ["కార్డు సేవలు", "कार्ड सेवाएँ"],
  "The first desk on your right as you come in through the main door.": ["ప్రధాన ద్వారం నుండి లోపలికి రాగానే కుడి వైపు ఉన్న మొదటి డెస్క్.", "मुख्य दरवाज़े से अंदर आते ही दाईं ओर पहली डेस्क।"],
  "Straight ahead from the entrance, under the green number 1 board.": ["ప్రవేశం నుండి ఎదురుగా, ఆకుపచ్చ 1 బోర్డు కింద.", "प्रवेश से सीधे सामने, हरे रंग के 1 वाले बोर्ड के नीचे।"],
  "Next to Counter 1, under the blue number 2 board.": ["కౌంటర్ 1 పక్కన, నీలం 2 బోర్డు కింద.", "काउंटर 1 के बगल में, नीले 2 वाले बोर्ड के नीचे।"],
  "Next to Counter 2, under the orange number 3 board.": ["కౌంటర్ 2 పక్కన, నారింజ 3 బోర్డు కింద.", "काउंटर 2 के बगल में, नारंगी 3 वाले बोर्ड के नीचे।"],
  "The last counter on the left side, under the purple number 4 board.": ["ఎడమ వైపు చివరి కౌంటర్, ఊదా 4 బోర్డు కింద.", "बाईं ओर आख़िरी काउंटर, बैंगनी 4 वाले बोर्ड के नीचे।"],
  "The glass door with the green Exit sign, beside the main entrance.": ["ప్రధాన ద్వారం పక్కన ఆకుపచ్చ Exit బోర్డు ఉన్న గాజు తలుపు.", "मुख्य प्रवेश के बगल में हरे Exit बोर्ड वाला काँच का दरवाज़ा।"],
  "Ask here for forms, tokens and general guidance.": ["ఫారాలు, టోకెన్లు, సాధారణ సమాచారం కోసం ఇక్కడ అడగండి.", "फ़ॉर्म, टोकन और सामान्य जानकारी के लिए यहाँ पूछिए।"],
  "The way out of the branch.": ["శాఖ నుండి బయటకు వెళ్ళే దారి.", "शाखा से बाहर जाने का रास्ता।"],
  "Cash deposits and withdrawals.": ["నగదు జమ మరియు విత్‌డ్రా.", "नकद जमा और निकासी।"],
  "KYC and passbook work.": ["KYC మరియు పాస్‌బుక్ పనులు.", "KYC और पासबुक के काम।"],
  "New accounts, cheque books and cards.": ["కొత్త ఖాతాలు, చెక్ బుక్‌లు, కార్డులు.", "नए खाते, चेक बुक और कार्ड।"],
  "Address, mobile number and mobile banking help.": ["చిరునామా, మొబైల్ నంబర్, మొబైల్ బ్యాంకింగ్ సహాయం.", "पता, मोबाइल नंबर और मोबाइल बैंकिंग में मदद।"],
};

/**
 * Hindi changes the form of some names before words like के लिए, में or पर ("खाता खोलना" → "खाता खोलने के लिए").
 * Only the built-in names listed here are changed; a creator's own words are never altered.
 */
const HINDI_OBLIQUE: Record<string, string> = {
  "New savings account opening": "नया बचत खाता खोलने",
  "New passbook request": "नई पासबुक के अनुरोध",
  "Cheque book request": "चेक बुक के अनुरोध",
  "New ATM/debit card request": "नए ATM/डेबिट कार्ड",
  "Mobile banking issues": "मोबाइल बैंकिंग की दिक्कतों",
  "Update/change mobile number": "मोबाइल नंबर बदलने",
};

/** The name as it appears in front of a Hindi postposition; the same as `tc` in other languages. */
export function tcBefore(text: string, lang: Lang): string {
  return (lang === "hi" && HINDI_OBLIQUE[text.trim()]) || tc(text, lang);
}

/**
 * Configured text for a visitor who may be mixing English in. Names (services, documents, counters)
 * then stay in English, as people say them; full sentences are still translated.
 */
export function localize(text: string, lang: Lang, mixed = false): string {
  return mixed && !/[.!?।]$/.test(text.trim()) ? text : tc(text, lang);
}

export function tc(text: string, lang: Lang): string {
  if (lang === "en" || !text) return text;
  const hit = T[text.trim()];
  return hit ? hit[lang === "te" ? 0 : 1] : text;
}

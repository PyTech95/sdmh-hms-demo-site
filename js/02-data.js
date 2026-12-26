'use strict';
/* Sample data. Hospital details, departments and the eight doctors come from www.sdevimh.com.
   Patients, staff other than doctors, fees, beds, stock and all clinical activity are made up for the demo. */

const FREQ_N = { OD: 1, BD: 2, TDS: 3, QID: 4, HS: 1, SOS: 1, STAT: 1 };
const FREQ_TXT = { OD: 'Once a day', BD: 'Twice a day', TDS: 'Three times a day', QID: 'Four times a day', HS: 'At bedtime', SOS: 'When needed', STAT: 'Now, single dose' };
const ALLERGY_CLASS = { 'Penicillin': 'Penicillin', 'Sulfa drugs': 'Sulfa', 'NSAIDs': 'NSAID' };
const INSURERS = ['Star Health', 'HDFC ERGO', 'Niva Bupa', 'ICICI Lombard', 'Care Health'];
const ICD = [
  ['B34.9', 'Viral fever'], ['R50.9', 'Fever, unspecified'], ['A90', 'Dengue fever'], ['A01.0', 'Typhoid (enteric) fever'], ['A09', 'Acute gastroenteritis'],
  ['J06.9', 'Acute upper respiratory infection'], ['J02.9', 'Acute pharyngitis'], ['J18.9', 'Pneumonia (community acquired)'], ['J20.9', 'Acute bronchitis'], ['J30.4', 'Allergic rhinitis'],
  ['J45.9', 'Asthma'], ['J44.1', 'COPD with acute exacerbation'], ['E11.9', 'Type 2 diabetes mellitus'], ['E03.9', 'Hypothyroidism'], ['E78.5', 'Hyperlipidaemia'],
  ['D50.9', 'Iron deficiency anaemia'], ['I10', 'Essential hypertension'], ['I20.9', 'Angina pectoris'], ['I50.9', 'Heart failure'], ['K21.9', 'Gastro-oesophageal reflux disease'],
  ['K29.7', 'Gastritis'], ['K80.2', 'Gallstones without cholecystitis'], ['N39.0', 'Urinary tract infection'], ['N20.0', 'Kidney stone'], ['M54.5', 'Low back pain'],
  ['M17.9', 'Osteoarthritis of knee'], ['M25.5', 'Joint pain'], ['G43.9', 'Migraine'], ['R51', 'Headache'], ['R10.4', 'Abdominal pain'],
  ['L20.9', 'Atopic dermatitis'], ['Z34.9', 'Supervision of normal pregnancy'], ['N92.0', 'Heavy menstrual bleeding'], ['E28.2', 'Polycystic ovarian syndrome'], ['Z00.0', 'General medical examination']
];
const COMPLAINT_CHIPS = ['Fever', 'Cough', 'Headache', 'Body ache', 'Loose motions', 'Vomiting', 'Abdominal pain', 'Breathlessness', 'Chest pain', 'Giddiness', 'Burning urination', 'Weakness'];

function seedDB() {
  const R = rng(20261226), pick = a => a[Math.floor(R() * a.length)], ri = (a, b) => a + Math.floor(R() * (b - a + 1)), chance = p => R() < p;
  const rf = (a, b, d = 1) => +(a + R() * (b - a)).toFixed(d);
  const now = NOW(), today = dkey(now);
  const db = { depts: [], doctors: [], staff: [], wards: [], beds: [], patients: [], appts: [], encounters: [], labOrders: [], rxOrders: [], items: [], tests: [], invoices: [], claims: [], admissions: [], admReqs: [], er: [], ot: [], notifs: [], audit: [], triggers: [], pos: [], enquiries: [], access: [], feedback: [], blocks: [], handover: {}, h1log: [], reminders: {}, consent: { care: true, wa: true, tips: false } };
  S.db = db;

  /* ----- hospital master (from the hospital website) ----- */
  db.depts = [
    { id: 'GM', name: 'General Medicine', hi: 'सामान्य चिकित्सा' }, { id: 'OBG', name: 'Obstetrics and Gynaecology', hi: 'प्रसूति एवं स्त्री रोग' },
    { id: 'CAR', name: 'Cardiology', hi: 'हृदय रोग' }, { id: 'NEU', name: 'Neurology', hi: 'न्यूरोलॉजी' }, { id: 'PED', name: 'Paediatrics', hi: 'बाल रोग' },
    { id: 'GAS', name: 'Gastroenterology', hi: 'पेट एवं पाचन रोग' }, { id: 'ORT', name: 'Orthopaedics and Spine', hi: 'हड्डी एवं रीढ़' }, { id: 'RES', name: 'Respiratory Medicine', hi: 'श्वास रोग' },
    { id: 'URO', name: 'Urology', hi: 'मूत्र रोग' }, { id: 'ENT', name: 'ENT', hi: 'कान, नाक, गला' }, { id: 'DER', name: 'Dermatology', hi: 'त्वचा रोग' },
    { id: 'NUT', name: 'Nutrition and Dietetics', hi: 'पोषण एवं आहार' }, { id: 'PHY', name: 'Physiotherapy', hi: 'फिजियोथेरेपी' }
  ];
  db.doctors = [
    { id: 'D01', name: 'Dr. K. S. Shekhar', dept: 'GM', role: 'Physician and Consultant', qual: 'MBBS, Fellowship in Family Medicine', focus: 'Diabetes and hypertension', room: 'OPD 1', fee: 500, tok: 'A', opd: true },
    { id: 'D02', name: 'Dr. Guru Dutt Tyagi', dept: 'GM', role: 'Consultant, Family and General Practice', qual: 'MBBS', focus: 'Family medicine', room: 'OPD 2', fee: 500, tok: 'B', opd: true },
    { id: 'D03', name: 'Dr. Rekha Saha', dept: 'OBG', role: 'General Physician and Gynaecologist', qual: 'MBBS', focus: 'Women\'s health', room: 'OPD 3', fee: 500, tok: 'C', opd: true },
    { id: 'D04', name: 'Dr. Mohan Kumar Verma', dept: 'GM', role: 'Clinical Physician', qual: '', focus: 'Over 30 years in clinical practice', room: 'OPD 4', fee: 400, tok: 'D', opd: true },
    { id: 'D05', name: 'Dr. Anand Yadav', dept: 'GM', role: 'Resident Medical Officer and General Physician', qual: 'MBBS', focus: 'Emergency and ward duty', rmo: true },
    { id: 'D06', name: 'Dr. Preeti Sharma', dept: 'OBG', role: 'General Physician and RMO (Obstetrics and Gynaecology)', qual: 'BAMS', focus: 'Antenatal, postnatal and labour room care', rmo: true },
    { id: 'D07', name: 'Dr. Kishan Sharma', dept: 'GM', role: 'Resident Medical Officer and General Physician', qual: 'BAMS', focus: 'Urology and kidney stone care', rmo: true },
    { id: 'D08', name: 'Dr. Mayuri Irale', dept: 'GM', role: 'Resident Medical Officer and General Physician', qual: 'BAMS', focus: 'Anorectal and abdominal disorders', rmo: true },
    { id: 'V01', name: 'Cardiology consultant', dept: 'CAR', role: 'Visiting consultant', room: 'OPD 5', fee: 800, tok: 'E', opd: true, visiting: true },
    { id: 'V02', name: 'Paediatrics consultant', dept: 'PED', role: 'Visiting consultant', room: 'OPD 6', fee: 600, tok: 'F', opd: true, visiting: true },
    { id: 'V03', name: 'Orthopaedics consultant', dept: 'ORT', role: 'Visiting consultant', room: 'OPD 7', fee: 700, tok: 'G', opd: true, visiting: true },
    { id: 'V04', name: 'Neurology consultant', dept: 'NEU', role: 'Visiting consultant', room: 'OPD 5', fee: 800, tok: 'H', opd: true, visiting: true },
    { id: 'V05', name: 'Gastroenterology consultant', dept: 'GAS', role: 'Visiting consultant', room: 'OPD 6', fee: 800, tok: 'J', opd: true, visiting: true },
    { id: 'V06', name: 'Respiratory medicine consultant', dept: 'RES', role: 'Visiting consultant', room: 'OPD 7', fee: 700, tok: 'K', opd: true, visiting: true },
    { id: 'V07', name: 'Urology consultant', dept: 'URO', role: 'Visiting consultant', room: 'OPD 5', fee: 800, tok: 'L', opd: true, visiting: true },
    { id: 'V08', name: 'ENT consultant', dept: 'ENT', role: 'Visiting consultant', room: 'OPD 6', fee: 600, tok: 'M', opd: true, visiting: true },
    { id: 'V09', name: 'Dermatology consultant', dept: 'DER', role: 'Visiting consultant', room: 'OPD 7', fee: 600, tok: 'N', opd: true, visiting: true },
    { id: 'V10', name: 'Dietitian', dept: 'NUT', role: 'Nutrition and dietetics', room: 'OPD 8', fee: 400, tok: 'P', opd: true, visiting: true },
    { id: 'V11', name: 'Physiotherapist', dept: 'PHY', role: 'Physiotherapy', room: 'Physio room', fee: 400, tok: 'Q', opd: true, visiting: true }
  ];
  db.wards = [
    { id: 'GWM', name: 'General Ward (Male)', n: 6, rate: 1500, type: 'General' }, { id: 'GWF', name: 'General Ward (Female)', n: 6, rate: 1500, type: 'General' },
    { id: 'SP', name: 'Semi-private rooms', n: 4, rate: 2800, type: 'Semi-private' }, { id: 'PR', name: 'Private rooms', n: 4, rate: 4500, type: 'Private' },
    { id: 'MAT', name: 'Maternity ward', n: 4, rate: 2500, type: 'Maternity' }, { id: 'ICU', name: 'ICU', n: 4, rate: 8000, type: 'ICU' },
    { id: 'ER', name: 'Emergency', n: 2, rate: 1000, type: 'Emergency' }
  ];
  db.wards.forEach(w => { for (let i = 1; i <= w.n; i++) db.beds.push({ id: w.id + '-' + i, ward: w.id, status: 'Available', adm: null }); });
  BEDX('GWM-4').status = 'Cleaning'; BEDX('GWF-6').status = 'Maintenance'; BEDX('PR-2').status = 'Reserved';

  /* ----- pharmacy stock ----- */
  [
    ['Paracetamol 650 mg tablet', 'Analgesic', 'tab', 1840, 400, 2.1, 'OTC', 410], ['Paracetamol syrup 250 mg/5 ml, 60 ml', 'Analgesic', 'syr', 64, 30, 48, 'OTC', 300],
    ['Pantoprazole 40 mg tablet', 'PPI', 'tab', 920, 300, 7.5, 'H', 380], ['Domperidone 10 mg tablet', 'Antiemetic', 'tab', 310, 150, 3.2, 'H', 260],
    ['Ondansetron 4 mg tablet', 'Antiemetic', 'tab', 260, 120, 5.8, 'H', 340], ['Azithromycin 500 mg tablet', 'Macrolide', 'tab', 186, 90, 23.5, 'H', 215],
    ['Amoxicillin + clavulanate 625 mg tablet', 'Penicillin', 'tab', 240, 120, 20.4, 'H', 190], ['Cefixime 200 mg tablet', 'Cephalosporin', 'tab', 72, 100, 11.2, 'H1', 150],
    ['Co-trimoxazole DS tablet', 'Sulfa', 'tab', 140, 60, 2.9, 'H', 420], ['Doxycycline 100 mg capsule', 'Tetracycline', 'tab', 210, 80, 4.6, 'H', 365],
    ['Cetirizine 10 mg tablet', 'Antihistamine', 'tab', 560, 200, 1.8, 'OTC', 500], ['Levocetirizine + montelukast tablet', 'Antihistamine', 'tab', 330, 120, 9.4, 'H', 310],
    ['Ibuprofen 400 mg tablet', 'NSAID', 'tab', 420, 150, 1.6, 'H', 290], ['Diclofenac gel 30 g', 'NSAID', 'unit', 58, 25, 92, 'OTC', 240],
    ['Metformin 500 mg tablet', 'Antidiabetic', 'tab', 1260, 400, 1.9, 'H', 450], ['Glimepiride 1 mg tablet', 'Antidiabetic', 'tab', 480, 200, 4.2, 'H', 330],
    ['Telmisartan 40 mg tablet', 'Antihypertensive', 'tab', 760, 250, 6.8, 'H', 395], ['Amlodipine 5 mg tablet', 'Antihypertensive', 'tab', 640, 250, 2.6, 'H', 26],
    ['Atorvastatin 10 mg tablet', 'Statin', 'tab', 520, 200, 5.9, 'H', 360], ['Aspirin 75 mg tablet', 'Antiplatelet', 'tab', 380, 150, 0.6, 'H', 480],
    ['Clopidogrel 75 mg tablet', 'Antiplatelet', 'tab', 210, 100, 6.4, 'H', 310], ['Thyroxine 50 mcg tablet', 'Thyroid', 'tab', 300, 120, 1.4, 'H', 270],
    ['Ferrous ascorbate + folic acid tablet', 'Haematinic', 'tab', 410, 150, 8.9, 'OTC', 330], ['Vitamin C 500 mg tablet', 'Vitamin', 'tab', 290, 100, 1.5, 'OTC', 19],
    ['Calcium + vitamin D3 tablet', 'Supplement', 'tab', 350, 150, 6.2, 'OTC', 400], ['ORS sachet 21 g', 'Rehydration', 'unit', 38, 80, 21, 'OTC', 520],
    ['Zinc syrup 20 mg/5 ml, 60 ml', 'Supplement', 'syr', 44, 20, 62, 'OTC', 280], ['Salbutamol inhaler 100 mcg', 'Bronchodilator', 'unit', 36, 20, 148, 'H', 350],
    ['Salbutamol + ipratropium respules', 'Bronchodilator', 'unit', 120, 60, 18.5, 'H', 240], ['Alprazolam 0.25 mg tablet', 'Benzodiazepine', 'tab', 90, 40, 2.2, 'H1', 300],
    ['Ceftriaxone 1 g injection', 'Cephalosporin', 'inj', 84, 60, 58, 'H1', 260], ['Piperacillin + tazobactam 4.5 g injection', 'Penicillin', 'inj', 22, 30, 412, 'H', 180],
    ['Pantoprazole 40 mg injection', 'PPI', 'inj', 96, 50, 46, 'H', 320], ['Ondansetron 4 mg injection', 'Antiemetic', 'inj', 110, 50, 13.5, 'H', 290],
    ['Enoxaparin 40 mg injection', 'Anticoagulant', 'inj', 28, 20, 385, 'H', 200], ['Insulin regular 40 IU/ml, 10 ml vial', 'Insulin', 'inj', 18, 12, 148, 'H', 120],
    ['Tramadol 50 mg injection', 'Opioid', 'inj', 40, 25, 24, 'H1', 230], ['Noradrenaline 4 mg/4 ml injection', 'Vasopressor', 'inj', 12, 10, 96, 'H', 160],
    ['Midazolam 5 mg injection', 'Benzodiazepine', 'inj', 16, 10, 38, 'H1', 210], ['Normal saline 0.9%, 500 ml', 'IV fluid', 'inj', 140, 80, 42, 'H', 400],
    ['Ringer lactate 500 ml', 'IV fluid', 'inj', 96, 60, 48, 'H', 380], ['Dextrose 5%, 500 ml', 'IV fluid', 'inj', 0, 40, 45, 'H', 350]
  ].forEach((r, i) => db.items.push({ id: 'M' + (101 + i), name: r[0], cls: r[1], form: r[2], stock: r[3], reorder: r[4], mrp: r[5], sched: r[6], batch: 'B' + ri(1000, 9999) + pick(['A', 'C', 'K', 'R']), exp: now + r[7] * DAY }));
  const IID = n => db.items.find(i => i.name.startsWith(n));
  const rxLine = (n, dose, freq, days, note) => { const it = IID(n); return { itemId: it.id, name: it.name, dose, freq, days, note: note || '' }; };

  /* ----- test master (sample rates) ----- */
  db.tests = [
    { code: 'CBC', name: 'Complete blood count', dept: 'Pathology', price: 350, tat: '2 h', params: [{ p: 'Haemoglobin', u: 'g/dL', lo: 12, hi: 16, clo: 7, dec: 1 }, { p: 'Total leucocyte count', u: '/µL', lo: 4000, hi: 11000 }, { p: 'Platelet count', u: '×10³/µL', lo: 150, hi: 450, clo: 50 }, { p: 'Haematocrit', u: '%', lo: 36, hi: 46, dec: 1 }] },
    { code: 'FBS', name: 'Blood sugar (fasting)', dept: 'Pathology', price: 80, tat: '1 h', params: [{ p: 'Fasting plasma glucose', u: 'mg/dL', lo: 70, hi: 100, clo: 50, chi: 400 }] },
    { code: 'HBA1C', name: 'HbA1c', dept: 'Pathology', price: 450, tat: '4 h', params: [{ p: 'HbA1c', u: '%', lo: 4, hi: 5.6, dec: 1 }] },
    { code: 'KFT', name: 'Kidney function test', dept: 'Pathology', price: 650, tat: '3 h', params: [{ p: 'Blood urea', u: 'mg/dL', lo: 15, hi: 40 }, { p: 'Serum creatinine', u: 'mg/dL', lo: 0.6, hi: 1.2, dec: 2 }, { p: 'Sodium', u: 'mmol/L', lo: 135, hi: 145, clo: 120, chi: 160 }, { p: 'Potassium', u: 'mmol/L', lo: 3.5, hi: 5.1, clo: 2.8, chi: 6, dec: 1 }] },
    { code: 'LFT', name: 'Liver function test', dept: 'Pathology', price: 700, tat: '3 h', params: [{ p: 'Total bilirubin', u: 'mg/dL', lo: 0.3, hi: 1.2, dec: 1 }, { p: 'SGOT (AST)', u: 'U/L', lo: 10, hi: 40 }, { p: 'SGPT (ALT)', u: 'U/L', lo: 10, hi: 40 }, { p: 'Alkaline phosphatase', u: 'U/L', lo: 44, hi: 147 }] },
    { code: 'LIPID', name: 'Lipid profile', dept: 'Pathology', price: 600, tat: '4 h', params: [{ p: 'Total cholesterol', u: 'mg/dL', lo: 0, hi: 200 }, { p: 'Triglycerides', u: 'mg/dL', lo: 0, hi: 150 }, { p: 'HDL cholesterol', u: 'mg/dL', lo: 40, hi: 100 }, { p: 'LDL cholesterol', u: 'mg/dL', lo: 0, hi: 100 }] },
    { code: 'TSH', name: 'Thyroid stimulating hormone', dept: 'Pathology', price: 400, tat: '6 h', params: [{ p: 'TSH', u: 'µIU/mL', lo: 0.4, hi: 4, dec: 2 }] },
    { code: 'CRP', name: 'C-reactive protein', dept: 'Pathology', price: 450, tat: '3 h', params: [{ p: 'CRP', u: 'mg/L', lo: 0, hi: 5, dec: 1 }] },
    { code: 'FERR', name: 'Serum ferritin', dept: 'Pathology', price: 700, tat: '6 h', params: [{ p: 'Ferritin', u: 'ng/mL', lo: 15, hi: 150 }] },
    { code: 'URINE', name: 'Urine routine and microscopy', dept: 'Pathology', price: 150, tat: '2 h', params: [{ p: 'Pus cells', u: '/hpf', lo: 0, hi: 5 }, { p: 'Red blood cells', u: '/hpf', lo: 0, hi: 2 }] },
    { code: 'TROP', name: 'Troponin I', dept: 'Pathology', price: 1200, tat: '1 h', params: [{ p: 'Troponin I', u: 'ng/mL', lo: 0, hi: 0.04, chi: 0.5, dec: 2 }] },
    { code: 'DENG', name: 'Dengue NS1 antigen', dept: 'Pathology', price: 600, tat: '2 h', qual: ['Negative', 'Positive'] },
    { code: 'ECG', name: 'ECG (12 lead)', dept: 'Cardiology', price: 250, tat: '30 min', report: true },
    { code: 'CXR', name: 'X-ray chest PA view', dept: 'Radiology', price: 400, tat: '1 h', report: true },
    { code: 'USG', name: 'Ultrasound whole abdomen', dept: 'Radiology', price: 1200, tat: '2 h', report: true },
    { code: 'USGO', name: 'Ultrasound obstetric', dept: 'Radiology', price: 1300, tat: '2 h', report: true }
  ];
  const REPORT_TXT = {
    ECG: ['Sinus rhythm, rate 78 per minute. Normal axis. No ST-T changes.', 'Normal ECG.'],
    CXR: ['Both lung fields clear. Cardiac size normal. Costophrenic angles clear.', 'No active lung lesion.'],
    USG: ['Liver normal in size and echotexture. Gall bladder well distended, no calculus. Kidneys normal. No free fluid.', 'Normal study.'],
    USGO: ['Single live intrauterine fetus. Fetal heart activity present. Placenta fundal. Liquor adequate.', 'Growth corresponds to dates.']
  };
  const fmtV = (par, v) => par.dec ? v.toFixed(par.dec) : String(Math.round(v));
  function genResults(codes, abn) {
    const out = {};
    codes.forEach(c => {
      const t = TEST(c);
      if (t.report) out[c] = { findings: REPORT_TXT[c][0], impression: REPORT_TXT[c][1] };
      else if (t.qual) out[c] = { q: t.qual[0] };
      else out[c] = t.params.map(par => {
        let v = par.lo === 0 ? par.hi * rf(0.45, 0.85, 3) : par.lo + (par.hi - par.lo) * rf(0.2, 0.8, 3);
        if (abn && chance(0.35)) v = chance(0.5) && par.lo > 0 ? par.lo * rf(0.8, 0.95, 3) : par.hi * rf(1.08, 1.35, 3);
        return { p: par.p, v: fmtV(par, v) };
      });
    });
    return out;
  }

  /* ----- patients ----- */
  const M = ['Amit', 'Rakesh', 'Suresh', 'Irfan', 'Gurpreet', 'Manoj', 'Deepak', 'Sanjay', 'Vinod', 'Rajesh', 'Karan', 'Naveen', 'Harish', 'Imran', 'Joseph', 'Anil', 'Prakash', 'Yogesh', 'Tarun', 'Lalit', 'Satish', 'Bhupinder', 'Arif', 'Dinesh', 'Mukesh', 'Pankaj', 'Ravi', 'Sunil', 'Tejas', 'Umesh', 'Ashok', 'Mahesh'];
  const F = ['Pooja', 'Kiran', 'Meena', 'Shabnam', 'Harleen', 'Anita', 'Geeta', 'Neelam', 'Savita', 'Farah', 'Jyoti', 'Kavya', 'Lata', 'Mamta', 'Nisha', 'Poonam', 'Ritu', 'Seema', 'Tanvi', 'Usha', 'Varsha', 'Yasmin', 'Zoya', 'Asha', 'Babita', 'Chhaya', 'Divya', 'Ekta', 'Garima', 'Sarita', 'Komal', 'Shalini'];
  const SN = ['Singh', 'Gupta', 'Khan', 'Kaur', 'Chaudhary', 'Saini', 'Malik', 'Bhatia', 'Rana', 'Ansari', 'Thomas', 'Nagar', 'Dahiya', 'Arora', 'Sehgal', 'Mittal', 'Goyal', 'Jain', 'Pandey', 'Mishra', 'Bisht', 'Solanki', 'Tanwar', 'Hooda', 'Kataria', 'Dubey', 'Bhardwaj', 'Sachdeva', 'Lamba', 'Gahlot'];
  const KID = ['Vivaan', 'Anaya', 'Myra', 'Kabir', 'Ishaan', 'Diya', 'Saanvi', 'Reyansh', 'Aadhya', 'Advik'];
  const AREA = ['Nawada', 'Uttam Nagar', 'Dwarka Mor', 'Mohan Garden', 'Bindapur', 'Kakrola', 'Hastsal', 'Matiala', 'Vikaspuri', 'Janakpuri', 'Najafgarh', 'Dabri', 'Palam', 'Tilak Nagar'];
  const used = new Set();
  function mkP(o = {}) {
    const i = db.patients.length, sex = o.sex || (chance(0.5) ? 'M' : 'F'), age = o.age ?? ri(19, 76);
    let name = o.name;
    for (let k = 0; !name || used.has(name); k++) { name = (age < 13 ? pick(KID) : pick(sex === 'M' ? M : F)) + ' ' + pick(SN); if (k > 40) break; }
    used.add(name);
    const cond = o.conditions || (age > 45 ? [...new Set([pick(['Type 2 diabetes', 'Hypertension', 'Hypertension', 'Hypothyroidism']), ...(chance(0.3) ? ['Hypertension'] : [])])] : chance(0.08) ? ['Asthma'] : []);
    const p = {
      id: 'P' + (1001 + i), uhid: 'SDM-' + (104500 + i * 13 + ri(0, 9)), name, age, sex, phone: '+91 9' + ri(1, 9) + '••• ••' + ri(100, 999),
      blood: pick(['A+', 'B+', 'O+', 'AB+', 'B+', 'O+', 'A-', 'O-']), area: o.area || pick(AREA), abha: o.abha ?? (chance(0.6) ? '91-' + ri(1000, 9999) + '-••••-' + ri(1000, 9999) : ''),
      allergies: o.allergies || (chance(0.12) ? [pick(['Penicillin', 'Sulfa drugs', 'NSAIDs', 'Dust mites'])] : []), conditions: cond,
      ins: o.ins !== undefined ? o.ins : (chance(0.3) ? { type: 'TPA', payer: pick(INSURERS), policy: '••••' + ri(1000, 9999) } : chance(0.15) ? { type: 'PMJAY', payer: 'Ayushman Bharat PM-JAY', policy: 'PMJAY-••••' + ri(100, 999) } : null),
      since: now - ri(5, 300) * DAY, kin: o.kin || ''
    };
    db.patients.push(p); return p;
  }
  const sunita = mkP({ name: 'Sunita Chauhan', sex: 'F', age: 34, area: 'Nawada', abha: '91-4821-••••-3307', allergies: ['Penicillin'], conditions: ['Iron deficiency anaemia'], ins: { type: 'TPA', payer: 'Star Health', policy: '••••6142' }, kin: 'Husband: Manish Chauhan' });
  const ramesh = mkP({ name: 'Ramesh Chauhan', sex: 'M', age: 67, area: 'Nawada', abha: '91-4821-••••-9051', allergies: [], conditions: ['Type 2 diabetes', 'Hypertension'], ins: { type: 'TPA', payer: 'Star Health', policy: '••••6142' }, kin: 'Daughter-in-law: Sunita Chauhan' });
  const aarav = mkP({ name: 'Aarav Chauhan', sex: 'M', age: 6, area: 'Nawada', abha: '', allergies: [], conditions: [], ins: { type: 'TPA', payer: 'Star Health', policy: '••••6142' }, kin: 'Mother: Sunita Chauhan' });
  sunita.since = now - 132 * DAY; ramesh.since = now - 420 * DAY; aarav.since = now - 132 * DAY;

  /* ----- builders ----- */
  const NURSES = ['Sr. Reena Joseph', 'Sr. Anju Thomas', 'Sr. Kavita Negi', 'Sr. Shalu Rani', 'Br. Manoj Bisht', 'Sr. Pinky Rawat'];
  const opdVitals = (hot) => ({ sbp: ri(108, 138), dbp: ri(68, 88), hr: hot ? ri(92, 108) : ri(68, 88), temp: hot ? rf(38, 38.9) : rf(36.5, 37.2), spo2: ri(96, 99), wt: ri(52, 86), ht: ri(152, 176), by: pick(NURSES) });
  function mkInv(pid, kind, t, items, mode, o = {}) {
    const total = items.reduce((a, i) => a + i.q * i.r, 0);
    const inv = { id: nid('INV'), pid, kind, t, items, total, paid: mode ? total : 0, mode: mode || null, status: mode ? 'Paid' : 'Due', ...o };
    db.invoices.push(inv); return inv;
  }
  function mkLab(pid, did, codes, t, status, o = {}) {
    const lo = { id: nid('LB'), pid, did, t, tests: codes.slice(), status, src: o.src || 'OPD', admId: o.admId || null, priority: o.priority || 'Routine', sampleId: null, results: null, critical: false, releasedAt: null, invId: null };
    if (status !== 'Ordered') lo.sampleId = 'S' + ri(100000, 999999);
    if (status === 'Result entered' || status === 'Released') lo.results = o.results || genResults(codes, o.abn);
    if (status === 'Released') lo.releasedAt = Math.min(o.releasedAt || t + ri(60, 170) * MIN, now - 4 * MIN);
    if (!o.noInv) { const inv = mkInv(pid, 'Lab', t, codes.map(c => ({ d: TEST(c).name, q: 1, r: TEST(c).price })), o.due ? null : pick(['UPI', 'UPI', 'Cash', 'Card']), { labId: lo.id }); lo.invId = inv.id; }
    db.labOrders.push(lo); return lo;
  }
  const rxQty = (r) => { const it = ITEM(r.itemId); return it.form === 'tab' ? Math.max(1, (FREQ_N[r.freq] || 1) * (r.freq === 'SOS' ? 5 : r.days)) : it.form === 'unit' && r.freq === 'SOS' ? 5 : 1; };
  function mkRx(pid, did, lines, t, status, o = {}) {
    const ro = { id: nid('RX'), pid, did, encId: o.encId || null, t, src: o.src || 'OPD', admId: o.admId || null, status, items: lines.map(r => ({ ...r, qty: rxQty(r) })), dispensedAt: null };
    if (status === 'Dispensed') { ro.dispensedAt = Math.min(t + ri(8, 30) * MIN, now - 2 * MIN); mkInv(pid, 'Pharmacy', ro.dispensedAt, ro.items.map(i => ({ d: i.name, q: i.qty, r: ITEM(i.itemId).mrp })), pick(['UPI', 'Cash', 'UPI', 'Card']), { rxId: ro.id }); }
    db.rxOrders.push(ro); return ro;
  }
  const TM = {
    fever: { cc: 'Fever, body ache and headache for 3 days', exam: 'Temp 38.4 °C. Throat mildly congested. Chest clear.', dx: [['B34.9', 'Viral fever']], rx: [['Paracetamol 650', '1 tablet', 'TDS', 5, 'After food'], ['ORS', '1 sachet in 1 litre of water', 'SOS', 3, 'Sip through the day']], tests: ['CBC', 'DENG'], advice: 'Plenty of fluids and rest. Return at once if there is bleeding, repeated vomiting or drowsiness.', fu: 3 },
    reflux: { cc: 'Burning in upper abdomen after meals for 2 weeks', exam: 'Mild epigastric tenderness. No guarding.', dx: [['K21.9', 'Gastro-oesophageal reflux disease']], rx: [['Pantoprazole 40 mg tablet', '1 tablet', 'OD', 14, '30 minutes before breakfast'], ['Domperidone', '1 tablet', 'TDS', 5, 'Before meals']], tests: [], advice: 'Small frequent meals. Avoid late dinners, tea on an empty stomach and spicy food.', fu: 14 },
    dm: { cc: 'Routine review of diabetes and blood pressure', exam: 'BP 138/86. Feet examined, sensation intact.', dx: [['E11.9', 'Type 2 diabetes mellitus'], ['I10', 'Essential hypertension']], rx: [['Metformin', '1 tablet', 'BD', 30, 'After food'], ['Telmisartan', '1 tablet', 'OD', 30, 'Morning']], tests: ['FBS', 'HBA1C', 'KFT', 'LIPID'], advice: '30 minutes of brisk walking daily. Keep a home sugar chart.', fu: 30 },
    chest: { cc: 'Cough with sputum and fever for 5 days', exam: 'Crepitations at right base. SpO₂ 96% on room air.', dx: [['J18.9', 'Pneumonia (community acquired)']], rx: [['Azithromycin', '1 tablet', 'OD', 3, 'After food'], ['Paracetamol 650', '1 tablet', 'TDS', 3, 'If fever']], tests: ['CBC', 'CXR'], advice: 'Steam inhalation twice daily. Review with reports.', fu: 3 },
    uti: { cc: 'Burning urination and frequency for 2 days', exam: 'Suprapubic tenderness. No renal angle tenderness.', dx: [['N39.0', 'Urinary tract infection']], rx: [['Cefixime', '1 tablet', 'BD', 5, 'After food']], tests: ['URINE'], advice: 'Drink 3 litres of water a day.', fu: 5 },
    anaemia: { cc: 'Tiredness and breathlessness on climbing stairs for 2 months', exam: 'Pallor present. No oedema.', dx: [['D50.9', 'Iron deficiency anaemia']], rx: [['Ferrous ascorbate', '1 tablet', 'OD', 30, 'After lunch'], ['Vitamin C', '1 tablet', 'OD', 30, 'With the iron tablet']], tests: ['CBC', 'FERR'], advice: 'Iron-rich diet: green leafy vegetables, jaggery, dates. Avoid tea with meals.', fu: 30 },
    htn: { cc: 'Headache and giddiness since morning', exam: 'BP 164/98. No focal deficit.', dx: [['I10', 'Essential hypertension']], rx: [['Amlodipine', '1 tablet', 'OD', 15, 'Morning'], ['Telmisartan', '1 tablet', 'OD', 15, 'Night']], tests: ['KFT', 'ECG'], advice: 'Low-salt diet. Record BP twice a day at home.', fu: 7 },
    rhinitis: { cc: 'Sneezing, runny nose and itchy eyes for 1 week', exam: 'Nasal mucosa pale and boggy. Chest clear.', dx: [['J30.4', 'Allergic rhinitis']], rx: [['Levocetirizine', '1 tablet', 'HS', 10, 'At bedtime']], tests: [], advice: 'Avoid dust and cold drinks. Steam inhalation.', fu: 10 },
    throat: { cc: 'Sore throat and fever for 2 days', exam: 'Pharynx congested. Tonsils not enlarged.', dx: [['J02.9', 'Acute pharyngitis']], rx: [['Azithromycin', '1 tablet', 'OD', 3, 'After food'], ['Paracetamol 650', '1 tablet', 'TDS', 3, 'If fever']], tests: [], advice: 'Warm saline gargles three times a day.', fu: 5 },
    kid: { cc: 'Fever and cold for 2 days', exam: 'Temp 38.1 °C. Throat congested. Chest clear. Active and playful.', dx: [['J06.9', 'Acute upper respiratory infection']], rx: [['Paracetamol syrup', '5 ml', 'TDS', 3, 'If fever above 38 °C'], ['Zinc syrup', '5 ml', 'OD', 10, 'After food']], tests: [], advice: 'Plenty of fluids. Tepid sponging for fever.', fu: 3 },
    anc: { cc: 'Antenatal check-up, 22 weeks', exam: 'BP 112/70. Fundal height corresponds to dates. Fetal heart sound heard.', dx: [['Z34.9', 'Supervision of normal pregnancy']], rx: [['Ferrous ascorbate', '1 tablet', 'OD', 30, 'After lunch'], ['Calcium', '1 tablet', 'BD', 30, 'After food']], tests: ['CBC', 'USGO'], advice: 'Rest on the left side. Count fetal movements daily.', fu: 28 },
    periods: { cc: 'Heavy periods for 3 cycles', exam: 'Mild pallor. Abdomen soft.', dx: [['N92.0', 'Heavy menstrual bleeding']], rx: [['Ferrous ascorbate', '1 tablet', 'OD', 30, 'After lunch']], tests: ['CBC', 'TSH', 'USG'], advice: 'Keep a menstrual diary. Review with the ultrasound report.', fu: 7 },
    pcos: { cc: 'Irregular periods and weight gain', exam: 'BMI 29. No thyroid swelling.', dx: [['E28.2', 'Polycystic ovarian syndrome']], rx: [['Metformin', '1 tablet', 'BD', 30, 'After food']], tests: ['TSH', 'FBS', 'USG'], advice: '45 minutes of exercise daily. Cut down refined sugar.', fu: 30 }
  };
  const GM_T = ['fever', 'reflux', 'dm', 'chest', 'uti', 'htn', 'rhinitis', 'throat'], OBG_T = ['anc', 'periods', 'pcos'];
  /* complete encounter with its downstream orders; stage controls how far the orders have moved */
  function mkEnc(pid, did, key, t, o = {}) {
    const tm = TM[key];
    const e = { id: nid('EN'), apptId: o.apptId || null, pid, did, t, cc: tm.cc, exam: tm.exam, dx: tm.dx.map(([code, name]) => ({ code, name })), rx: tm.rx.map(r => rxLine(...r)), tests: tm.tests.slice(), advice: tm.advice, fu: tm.fu, admit: false, vitals: o.vitals || null };
    db.encounters.push(e);
    if (e.rx.length) mkRx(pid, did, e.rx, t, o.rx || 'Dispensed', { encId: e.id });
    if (e.tests.length) { const l = mkLab(pid, did, e.tests, t, o.lab || 'Released', { due: o.labDue, abn: o.abn, results: o.results }); e.labId = l.id; }
    return e;
  }
  const slotAt = off => { const ms = Math.round((now + off * MIN) / (10 * MIN)) * (10 * MIN); return { date: dkey(ms), time: hm(ms), ms }; };
  const REASONS = ['Fever for 2 days', 'Follow-up visit', 'Cough and cold', 'Stomach pain', 'Diabetes review', 'Blood pressure check', 'Headache', 'Body ache and weakness', 'Loose motions', 'Chest discomfort', 'Skin rash', 'Back pain'];
  const tokN = {};
  function mkAppt(p, did, off, status, o = {}) {
    const s = slotAt(off), d = D(did);
    const a = { id: nid('AP'), pid: p.id, did, date: s.date, time: s.time, ms: s.ms, type: o.type || 'OPD', status, token: null, src: o.src || pick(['Front desk', 'Front desk', 'App', 'Phone']), reason: o.reason || pick(REASONS), visit: o.visit || pick(['New', 'Follow-up']), vitals: null, paid: o.paid ?? (status !== 'Booked' || chance(0.4)), fee: d.fee, checkedInAt: null, startedAt: null, doneAt: null, encId: null };
    if (['Checked in', 'In consultation', 'Completed'].includes(status)) {
      tokN[did] = (tokN[did] || 0) + 1; a.token = d.tok + '-' + pad2(tokN[did]);
      a.checkedInAt = s.ms - ri(6, 18) * MIN; a.paid = true;
      if (o.vitals !== false) a.vitals = { ...opdVitals(/fever/i.test(a.reason)), t: a.checkedInAt + ri(3, 8) * MIN };
    }
    if (status === 'In consultation') a.startedAt = now - ri(4, 11) * MIN;
    if (status === 'Completed') { a.startedAt = s.ms + ri(0, 10) * MIN; a.doneAt = a.startedAt + ri(7, 14) * MIN; }
    if (a.paid) mkInv(p.id, 'OPD', a.checkedInAt || s.ms - 2 * HR, [{ d: 'Consultation, ' + docName(d), q: 1, r: d.fee }], a.src === 'App' ? 'UPI' : pick(['UPI', 'Cash', 'Card', 'UPI']), { apptId: a.id });
    db.appts.push(a); return a;
  }

  /* ----- today's OPD: Dr. K. S. Shekhar (the doctor login) ----- */
  const d1 = [
    [-150, 'Completed', 'dm', { reason: 'Diabetes review', visit: 'Follow-up' }, { rx: 'Dispensed', lab: 'Released', abn: true }],
    [-130, 'Completed', 'fever', { reason: 'Fever for 3 days' }, { rx: 'Dispensed', lab: 'Result entered' }],
    [-110, 'Completed', 'reflux', { reason: 'Burning in stomach' }, { rx: 'Pending' }],
    [-90, 'No-show', null, {}, {}],
    [-70, 'Completed', 'uti', { reason: 'Burning urination' }, { rx: 'Pending', lab: 'Sample collected', labDue: false }],
    [-40, 'Checked in', null, { reason: 'Fever for 2 days', visit: 'New' }, {}],
    [-30, 'Checked in', null, { reason: 'Diabetes follow-up', visit: 'Follow-up' }, {}],
    [-20, 'Checked in', null, { reason: 'Chest discomfort on climbing stairs', visit: 'New' }, {}],
    [-5, 'Checked in', null, { reason: 'Loose motions since last night', visit: 'New', src: 'Front desk', vitals: false }, {}],
    [40, 'Booked', null, { src: 'Phone' }, {}], [60, 'Booked', null, { src: 'App' }, {}], [90, 'Booked', null, { src: 'App', type: 'Video', reason: 'Review of reports' }, {}], [120, 'Booked', null, {}, {}]
  ];
  d1.forEach(([off, st, key, ao, eo]) => {
    const p = mkP(key === 'dm' ? { age: ri(52, 68), conditions: ['Type 2 diabetes', 'Hypertension'] } : {});
    const a = mkAppt(p, 'D01', off, st, ao);
    if (st === 'Completed' && key) { const e = mkEnc(p.id, 'D01', key, a.doneAt, { apptId: a.id, vitals: a.vitals, ...eo }); a.encId = e.id; }
  });
  const sunitaAppt = mkAppt(sunita, 'D01', 20, 'Booked', { src: 'App', reason: 'Follow-up: anaemia, review of reports', visit: 'Follow-up', paid: true });
  /* ----- other OPDs ----- */
  const run = (did, list, keys) => list.forEach(([off, st, extra]) => {
    const p = mkP(did === 'V02' ? { age: ri(1, 11) } : did === 'D03' ? { sex: 'F', age: ri(21, 48) } : {});
    const a = mkAppt(p, did, off, st, extra || {});
    if (st === 'Completed' && keys) { const e = mkEnc(p.id, did, pick(keys), a.doneAt, { apptId: a.id, vitals: a.vitals, rx: chance(0.6) ? 'Dispensed' : 'Pending', lab: pick(['Ordered', 'Sample collected', 'Processing', 'Released']), abn: chance(0.4) }); a.encId = e.id; }
  });
  run('D02', [[-160, 'Completed'], [-140, 'Completed'], [-120, 'Completed'], [-100, 'Completed'], [-45, 'In consultation'], [-25, 'Checked in'], [-10, 'Checked in', { vitals: false }], [15, 'Booked'], [45, 'Booked'], [75, 'Booked']], GM_T);
  run('D03', [[-150, 'Completed'], [-125, 'Completed'], [-95, 'Completed'], [-35, 'In consultation'], [-15, 'Checked in'], [10, 'Booked'], [35, 'Booked'], [70, 'Booked']], OBG_T);
  run('D04', [[-120, 'Completed'], [-80, 'Completed'], [-30, 'Checked in'], [20, 'Booked'], [60, 'Booked']], null);
  run('V02', [[-100, 'Completed'], [-50, 'In consultation'], [-20, 'Checked in'], [30, 'Booked']], null);
  run('V03', [[-90, 'Completed'], [-40, 'Checked in'], [10, 'Booked'], [50, 'Booked']], null);
  /* tomorrow and the day after */
  [['D01', 1], ['D01', 1], ['D01', 1], ['D02', 1], ['D02', 1], ['D03', 1], ['D03', 1], ['V01', 1], ['V01', 1], ['V08', 1], ['D01', 2], ['D02', 2], ['V04', 2], ['V09', 2]].forEach(([did, dd], i) => {
    const p = mkP(did === 'D03' ? { sex: 'F', age: ri(22, 45) } : {}), base = new Date(now + dd * DAY); base.setHours(10, 0, 0, 0);
    const ms = base.getTime() + (i * 20 % 180) * MIN, d = D(did);
    db.appts.push({ id: nid('AP'), pid: p.id, did, date: dkey(ms), time: hm(ms), ms, type: i % 5 === 4 ? 'Video' : 'OPD', status: 'Booked', token: null, src: pick(['App', 'Phone', 'Front desk']), reason: pick(REASONS), visit: pick(['New', 'Follow-up']), vitals: null, paid: chance(0.5), fee: d.fee, checkedInAt: null, startedAt: null, doneAt: null, encId: null });
  });

  /* ----- history for the patient-app family ----- */
  const hbRes = (hb, tlc, plt, hct) => [{ p: 'Haemoglobin', v: hb.toFixed(1) }, { p: 'Total leucocyte count', v: String(tlc) }, { p: 'Platelet count', v: String(plt) }, { p: 'Haematocrit', v: hct.toFixed(1) }];
  mkEnc(sunita.id, 'D02', 'throat', now - 131 * DAY, {});
  const e1 = mkEnc(sunita.id, 'D01', 'anaemia', now - 44 * DAY, { results: { CBC: hbRes(9.6, 7200, 268, 31.2), FERR: [{ p: 'Ferritin', v: '8' }] } });
  LAB(e1.labId).releasedAt = now - 44 * DAY + 5 * HR;
  const e2 = { id: nid('EN'), apptId: null, pid: sunita.id, did: 'D01', t: now - 14 * DAY, cc: 'Follow-up after 4 weeks of iron tablets. Tiredness is better.', exam: 'Pallor reduced. Pulse 82 per minute.', dx: [{ code: 'D50.9', name: 'Iron deficiency anaemia' }], rx: [rxLine('Ferrous ascorbate', '1 tablet', 'OD', 30, 'After lunch'), rxLine('Vitamin C', '1 tablet', 'OD', 30, 'With the iron tablet')], tests: ['CBC'], advice: 'Continue iron for 2 more months. Repeat haemoglobin after 2 weeks.', fu: 14, admit: false, vitals: null };
  db.encounters.push(e2);
  mkRx(sunita.id, 'D01', e2.rx, e2.t, 'Dispensed', { encId: e2.id });
  const l2 = mkLab(sunita.id, 'D01', ['CBC'], e2.t, 'Released', { results: { CBC: hbRes(10.8, 6900, 254, 34) }, releasedAt: e2.t + 3 * HR, due: true }); e2.labId = l2.id;
  mkEnc(aarav.id, 'D02', 'kid', now - 20 * DAY, {});
  mkEnc(ramesh.id, 'D01', 'dm', now - 62 * DAY, { abn: true });
  /* history for a few OPD regulars so patient records are not empty */
  db.patients.slice(3, 22).forEach(p => { if (p.age > 12 && chance(0.75)) mkEnc(p.id, pick(['D01', 'D02']), pick(GM_T), now - ri(20, 200) * DAY, { abn: chance(0.4) }); });

  /* ----- in-patients ----- */
  const PROF = {
    stable: { hr: [70, 86], sbp: [112, 128], dbp: [70, 82], rr: [14, 18], spo2: [97, 99], temp: [36.5, 37.2] },
    recovering: { hr: [84, 90], sbp: [118, 130], dbp: [72, 82], rr: [18, 20], spo2: [95, 96], temp: [37.2, 37.7] },
    febrile: { hr: [96, 108], sbp: [112, 120], dbp: [64, 74], rr: [18, 20], spo2: [96, 98], temp: [38.3, 38.9] },
    sick: { hr: [113, 116], sbp: [103, 106], dbp: [58, 64], rr: [22, 23], spo2: [96, 97], temp: [38.5, 38.8] },
    copd: { hr: [86, 90], sbp: [124, 136], dbp: [76, 84], rr: [19, 20], spo2: [94, 95], temp: [36.8, 37.3] },
    hyper: { hr: [78, 90], sbp: [162, 176], dbp: [98, 106], rr: [16, 18], spo2: [97, 99], temp: [36.6, 37.1] },
    vent: { hr: [104, 114], sbp: [94, 100], dbp: [52, 58], rr: [16, 16], spo2: [94, 96], temp: [37.9, 38.4], o2: true, avpu: 'P' },
    dka: { hr: [98, 108], sbp: [106, 114], dbp: [62, 70], rr: [22, 24], spo2: [97, 99], temp: [36.8, 37.3] },
    niv: { hr: [92, 102], sbp: [128, 140], dbp: [76, 84], rr: [22, 24], spo2: [92, 93], temp: [36.9, 37.4], o2: true }
  };
  const MARS = {
    pneumonia: [['Inj Ceftriaxone', '1 g', 'IV', 'BD', ['08:00', '20:00']], ['Tab Azithromycin', '500 mg', 'Oral', 'OD', ['10:00']], ['Neb Salbutamol + ipratropium', '1 respule', 'Nebulised', 'TDS', ['06:00', '14:00', '22:00']], ['Tab Paracetamol', '650 mg', 'Oral', 'TDS', ['06:00', '14:00', '22:00']], ['Tab Pantoprazole', '40 mg', 'Oral', 'OD', ['06:00']]],
    dengue: [['IV Normal saline', '100 ml per hour', 'IV', 'Continuous', []], ['Tab Paracetamol', '650 mg', 'Oral', 'TDS', ['06:00', '14:00', '22:00']], ['Tab Pantoprazole', '40 mg', 'Oral', 'OD', ['06:00']]],
    age: [['IV Ringer lactate', '75 ml per hour', 'IV', 'Continuous', []], ['Inj Ondansetron', '4 mg', 'IV', 'TDS', ['06:00', '14:00', '22:00']], ['Tab Pantoprazole', '40 mg', 'Oral', 'OD', ['06:00']]],
    urosepsis: [['Inj Piperacillin + tazobactam', '4.5 g', 'IV', 'TDS', ['06:00', '14:00', '22:00']], ['IV Normal saline', '125 ml per hour', 'IV', 'Continuous', []], ['Tab Paracetamol', '650 mg', 'Oral', 'TDS', ['06:00', '14:00', '22:00']], ['Inj Pantoprazole', '40 mg', 'IV', 'OD', ['06:00']]],
    dm: [['Inj Insulin regular', 'As per sliding scale', 'SC', 'TDS', ['08:00', '14:00', '20:00']], ['Tab Metformin', '500 mg', 'Oral', 'BD', ['08:00', '20:00']], ['Tab Telmisartan', '40 mg', 'Oral', 'OD', ['08:00']]],
    copd: [['Neb Salbutamol + ipratropium', '1 respule', 'Nebulised', 'QID', ['00:00', '06:00', '12:00', '18:00']], ['Inj Hydrocortisone', '100 mg', 'IV', 'TDS', ['06:00', '14:00', '22:00']], ['Tab Azithromycin', '500 mg', 'Oral', 'OD', ['10:00']]],
    enteric: [['Inj Ceftriaxone', '2 g', 'IV', 'OD', ['10:00']], ['Tab Paracetamol', '650 mg', 'Oral', 'TDS', ['06:00', '14:00', '22:00']], ['Tab Pantoprazole', '40 mg', 'Oral', 'OD', ['06:00']]],
    pyelo: [['Inj Ceftriaxone', '1 g', 'IV', 'BD', ['08:00', '20:00']], ['IV Normal saline', '100 ml per hour', 'IV', 'Continuous', []], ['Tab Paracetamol', '650 mg', 'Oral', 'TDS', ['06:00', '14:00', '22:00']]],
    htn: [['Tab Amlodipine', '5 mg', 'Oral', 'OD', ['08:00']], ['Tab Telmisartan', '40 mg', 'Oral', 'OD', ['20:00']]],
    viral: [['IV Ringer lactate', '100 ml per hour', 'IV', 'Continuous', []], ['Tab Paracetamol', '650 mg', 'Oral', 'TDS', ['06:00', '14:00', '22:00']]],
    cellulitis: [['Inj Ceftriaxone', '1 g', 'IV', 'BD', ['08:00', '20:00']], ['Tab Paracetamol', '650 mg', 'Oral', 'TDS', ['06:00', '14:00', '22:00']], ['Inj Enoxaparin', '40 mg', 'SC', 'OD', ['20:00']]],
    bronch: [['Neb Salbutamol + ipratropium', '1 respule', 'Nebulised', 'TDS', ['06:00', '14:00', '22:00']], ['Tab Azithromycin', '500 mg', 'Oral', 'OD', ['10:00']], ['Tab Metformin', '500 mg', 'Oral', 'BD', ['08:00', '20:00']]],
    colic: [['IV Normal saline', '125 ml per hour', 'IV', 'Continuous', []], ['Inj Ondansetron', '4 mg', 'IV', 'TDS', ['06:00', '14:00', '22:00']], ['Inj Tramadol', '50 mg', 'IV', 'SOS', []]],
    pnc: [['Tab Paracetamol', '650 mg', 'Oral', 'TDS', ['06:00', '14:00', '22:00']], ['Tab Ferrous ascorbate + folic acid', '1 tablet', 'Oral', 'OD', ['14:00']], ['Tab Calcium + vitamin D3', '1 tablet', 'Oral', 'BD', ['08:00', '20:00']]],
    pih: [['Tab Labetalol', '100 mg', 'Oral', 'BD', ['08:00', '20:00']], ['Tab Ferrous ascorbate + folic acid', '1 tablet', 'Oral', 'OD', ['14:00']]],
    hyperemesis: [['IV Ringer lactate', '125 ml per hour', 'IV', 'Continuous', []], ['Inj Ondansetron', '4 mg', 'IV', 'TDS', ['06:00', '14:00', '22:00']], ['Inj Thiamine', '100 mg', 'IV', 'OD', ['10:00']]],
    septic: [['Inj Piperacillin + tazobactam', '4.5 g', 'IV', 'QID', ['00:00', '06:00', '12:00', '18:00']], ['Inj Noradrenaline', '0.1 mcg/kg/min', 'IV infusion', 'Continuous', []], ['Inj Midazolam', '2 mg per hour', 'IV infusion', 'Continuous', []], ['Inj Pantoprazole', '40 mg', 'IV', 'OD', ['06:00']], ['Inj Enoxaparin', '40 mg', 'SC', 'OD', ['20:00']]],
    dka: [['Inj Insulin regular', '0.1 units/kg per hour', 'IV infusion', 'Continuous', []], ['IV Normal saline', '250 ml per hour', 'IV', 'Continuous', []], ['Inj Potassium chloride', '20 mEq in each 500 ml', 'IV', 'With fluids', []], ['Inj Pantoprazole', '40 mg', 'IV', 'OD', ['06:00']]],
    niv: [['Neb Salbutamol + ipratropium', '1 respule', 'Nebulised', 'QID', ['00:00', '06:00', '12:00', '18:00']], ['Inj Hydrocortisone', '100 mg', 'IV', 'TDS', ['06:00', '14:00', '22:00']], ['Inj Ceftriaxone', '1 g', 'IV', 'BD', ['08:00', '20:00']]],
    head: [['Inj Paracetamol', '1 g', 'IV', 'TDS', ['06:00', '14:00', '22:00']], ['Inj Ondansetron', '4 mg', 'IV', 'SOS', []]]
  };
  const NOTE = {
    pneumonia: 'Fever settling. Chest: crepitations reduced on the right. Continue IV antibiotics, plan oral switch tomorrow if afebrile.',
    dengue: 'Platelets falling but no bleeding. Tolerating oral fluids. Repeat platelet count in the evening, watch for warning signs.',
    age: 'No vomiting since last night, two loose stools. Hydration good. Fit for discharge today on oral rehydration.',
    urosepsis: 'Still febrile with tachycardia. Urine output adequate. Continue IV antibiotics and fluids, hourly pulse and BP, blood culture report awaited.',
    dm: 'Sugars improving on insulin: fasting 142. Diet counselling done. Shift to oral drugs, discharge planned today.',
    copd: 'Wheeze reduced. Maintaining saturation on room air. Continue nebulisation, taper steroid from tomorrow.',
    enteric: 'Fever spikes less frequent. Abdomen soft. Continue IV ceftriaxone, soft diet.',
    pyelo: 'Loin pain better. Febrile once overnight. Continue IV antibiotics, urine culture sent.',
    htn: 'BP 168/100 on admission, now 150/92. No headache or visual symptoms. Continue oral drugs, ECG normal.',
    viral: 'Afebrile for 12 hours. Taking orally. Stop IV fluids by evening.',
    cellulitis: 'Redness receding from the marked line. Limb elevated. Continue antibiotics, likely discharge tomorrow on oral drugs.',
    bronch: 'Cough improving, sugars controlled. Continue nebulisation.',
    colic: 'Pain controlled. Passing urine. Ultrasound shows 5 mm lower ureteric stone, plan medical expulsive therapy.',
    pnc: 'Mother and baby comfortable. Breastfeeding established. Uterus well contracted.',
    pih: 'BP 142/92. No headache, no epigastric pain. Urine protein trace. Continue monitoring 4 hourly.',
    hyperemesis: 'Vomiting reduced to two episodes. Urine ketones negative today. Start small oral feeds.',
    septic: 'On ventilator, FiO₂ reduced to 50%. Noradrenaline requirement coming down. Urine output 35 ml per hour. Continue antibiotics, sedation hold in the morning.',
    dka: 'Sugars 248, ketones reducing. Potassium is low and replacement is running, repeat in 2 hours. Continue insulin infusion as per protocol.',
    niv: 'On BiPAP 14/6, breathing easier. ABG improving. Trial off NIV during meals.',
    head: 'GCS 15, pupils equal and reacting. One episode of vomiting. Observe for 24 hours, neuro chart hourly.'
  };
  function mkAdm(bedId, p, did, dx, icd, day, mkey, prof, o = {}) {
    const t0 = day === 1 ? now - ri(90, 300) * MIN : now - (day - 1) * DAY - ri(1, 8) * HR;
    const ward = WARD(bedId.split('-')[0]), isICU = ward.id === 'ICU';
    const payer = o.payer || (p.ins ? { type: p.ins.type, name: p.ins.payer } : { type: 'Self', name: 'Self-pay' });
    const a = { id: nid('IP'), pid: p.id, did, bed: bedId, dx, icd, t0, payer, status: 'Admitted', exp: o.exp ?? now + ri(1, 3) * DAY, diet: o.diet || 'Normal diet', vit: [], mar: [], notes: [], charges: [], deposits: [], icu: o.icu || null, dc: null, tasks: [], rmo: 'D05', mkey };
    const pr = PROF[prof], from = o.from ? PROF[o.from] : pr, n = isICU ? 10 : 6, step = isICU ? HR : 4 * HR, last = now - (isICU ? ri(8, 35) : ri(25, 150)) * MIN;
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 1 : i / (n - 1), mix = k => { const a1 = from[k], b1 = pr[k]; return [a1[0] + (b1[0] - a1[0]) * f, a1[1] + (b1[1] - a1[1]) * f]; };
      const g = (k, d = 0) => { const [lo, hi] = mix(k); return +(lo + R() * (hi - lo)).toFixed(d); };
      const t = last - (n - 1 - i) * step;
      if (t < t0) continue;
      a.vit.push({ t, hr: g('hr'), sbp: g('sbp'), dbp: g('dbp'), rr: g('rr'), spo2: g('spo2'), temp: g('temp', 1), avpu: pr.avpu || 'A', o2: !!pr.o2, pain: ri(0, 3), by: pick(NURSES) });
    }
    if (!a.vit.length) a.vit.push({ t: t0 + 20 * MIN, hr: ri(pr.hr[0], pr.hr[1]), sbp: ri(pr.sbp[0], pr.sbp[1]), dbp: ri(pr.dbp[0], pr.dbp[1]), rr: ri(pr.rr[0], pr.rr[1]), spo2: ri(pr.spo2[0], pr.spo2[1]), temp: rf(pr.temp[0], pr.temp[1]), avpu: pr.avpu || 'A', o2: !!pr.o2, pain: 2, by: pick(NURSES) });
    MARS[mkey].forEach((m, i) => {
      const row = { id: 'm' + i, drug: m[0], dose: m[1], route: m[2], freq: m[3], times: m[4], given: {}, held: {} };
      m[4].forEach(tm => { const ms = keyMs(today, tm); if (ms < now - 12 * MIN && ms > t0 && !(o.overdue && o.overdue[0] === i && o.overdue[1] === tm)) row.given[tm] = { t: ms + ri(0, 14) * MIN, by: pick(NURSES) }; });
      a.mar.push(row);
    });
    a.notes.push({ t: Math.max(t0 + 40 * MIN, now - ri(70, 160) * MIN), by: D(did).name, role: 'Doctor', kind: 'Progress note', text: NOTE[mkey] });
    a.notes.push({ t: Math.max(t0 + 50 * MIN, now - ri(15, 60) * MIN), by: pick(NURSES), role: 'Nurse', kind: 'Nursing note', text: pick(['Patient comfortable. Medicines given as charted. IV site clean, no swelling.', 'Vitals recorded. Took breakfast well. No fresh complaints.', 'Oral intake fair. Attendant counselled on hand hygiene and fall precautions.']) });
    a.notes.push({ t: t0 + 25 * MIN, by: 'Dr. Anand Yadav', role: 'Doctor', kind: 'Admission note', text: 'Admitted with ' + dx.toLowerCase() + '. History and examination recorded. Treatment started as charted, consultant informed.' });
    for (let dno = 0; dno < day; dno++) {
      const t = Math.max(t0 + HR, now - dno * DAY - ri(1, 5) * HR);
      a.charges.push({ d: 'Pharmacy and consumables', amt: isICU ? ri(3800, 7200) : ri(650, 2400), t, k: 'Pharmacy' });
      a.charges.push({ d: 'Laboratory investigations', amt: isICU ? ri(1800, 3600) : ri(350, 1700), t, k: 'Lab' });
      if (isICU && a.icu && (a.icu.vent || a.icu.niv)) a.charges.push({ d: a.icu.vent ? 'Ventilator charges' : 'NIV (BiPAP) charges', amt: a.icu.vent ? 3500 : 1800, t, k: 'Procedure' });
    }
    a.deposits.push({ amt: payer.type === 'Self' ? (isICU ? 20000 : ward.id === 'ER' ? 2000 : 5000) : payer.type === 'TPA' ? 5000 : 0, t: t0 + 30 * MIN, mode: pick(['UPI', 'Card', 'Cash']) });
    if (!a.deposits[0].amt) a.deposits = [];
    const bed = BEDX(bedId); bed.status = 'Occupied'; bed.adm = a.id;
    db.admissions.push(a);
    if (payer.type !== 'Self') db.claims.push({ id: nid('CL'), admId: a.id, pid: p.id, payer: payer.name, ptype: payer.type, stage: 'Pre-auth', amount: o.claim || (isICU ? 150000 : pick([40000, 50000, 60000])), approved: null, status: 'Approved', t: t0 + 40 * MIN, respT: t0 + ri(62, 95) * MIN });
    db.claims.filter(c => c.admId === a.id && c.status === 'Approved').forEach(c => c.approved = c.amount);
    return a;
  }
  const tpa = n => ({ type: 'TPA', name: n }), self = { type: 'Self', name: 'Self-pay' }, pmjay = { type: 'PMJAY', name: 'Ayushman Bharat PM-JAY' };
  mkAdm('GWM-1', mkP({ sex: 'M', age: 58, ins: null }), 'D01', 'Dengue fever with low platelets', 'A90', 3, 'dengue', 'febrile', { payer: self });
  const admRamesh = mkAdm('GWM-2', ramesh, 'D01', 'Community-acquired pneumonia', 'J18.9', 3, 'pneumonia', 'recovering', { from: 'febrile', payer: tpa('Star Health'), claim: 60000, diet: 'Diabetic diet' });
  /* one dose left overdue so the nurse and the alert list have something real to act on */
  const odT = hm(Math.floor((now - 50 * MIN) / HR) * HR);
  admRamesh.mar[1].times = [odT]; admRamesh.mar[1].given = {};
  const admAge = mkAdm('GWM-3', mkP({ sex: 'M', age: 46, ins: null, allergies: [] }), 'D02', 'Acute gastroenteritis with dehydration', 'A09', 2, 'age', 'stable', { payer: self, exp: now + 2 * HR });
  const admSick = mkAdm('GWM-5', mkP({ sex: 'M', age: 63, allergies: [], conditions: ['Type 2 diabetes'], ins: { type: 'PMJAY', payer: 'Ayushman Bharat PM-JAY', policy: 'PMJAY-••••418' } }), 'D01', 'Urinary tract infection with sepsis', 'N39.0', 2, 'urosepsis', 'sick', { from: 'febrile', payer: pmjay, diet: 'Diabetic diet' });
  const admDm = mkAdm('GWF-1', mkP({ sex: 'F', age: 52, conditions: ['Type 2 diabetes'], ins: { type: 'TPA', payer: 'HDFC ERGO', policy: '••••2290' } }), 'D01', 'Type 2 diabetes with uncontrolled sugars', 'E11.9', 3, 'dm', 'stable', { payer: tpa('HDFC ERGO'), claim: 40000, diet: 'Diabetic diet', exp: now + 3 * HR });
  mkAdm('GWF-2', mkP({ sex: 'F', age: 71, conditions: ['COPD'], ins: null }), 'D02', 'COPD with acute exacerbation', 'J44.1', 4, 'copd', 'copd', { payer: pmjay });
  mkAdm('GWF-4', mkP({ sex: 'F', age: 29, ins: null }), 'D02', 'Enteric fever', 'A01.0', 3, 'enteric', 'febrile', { payer: self, diet: 'Soft diet' });
  mkAdm('GWF-5', mkP({ sex: 'F', age: 44, ins: { type: 'TPA', payer: 'Niva Bupa', policy: '••••7731' } }), 'D01', 'Acute pyelonephritis', 'N10', 1, 'pyelo', 'febrile', { payer: tpa('Niva Bupa') });
  const admHtn = mkAdm('SP-1', mkP({ sex: 'M', age: 55, conditions: ['Hypertension'], ins: { type: 'TPA', payer: 'ICICI Lombard', policy: '••••5104' } }), 'D01', 'Hypertensive urgency', 'I10', 1, 'htn', 'hyper', { payer: tpa('ICICI Lombard'), diet: 'Low-salt diet' });
  mkAdm('SP-2', mkP({ sex: 'F', age: 38, ins: null }), 'D02', 'Viral fever with dehydration', 'B34.9', 2, 'viral', 'stable', { payer: self });
  mkAdm('SP-4', mkP({ sex: 'M', age: 67, ins: { type: 'TPA', payer: 'Care Health', policy: '••••8816' } }), 'D02', 'Cellulitis of left leg', 'L03.1', 5, 'cellulitis', 'stable', { payer: tpa('Care Health'), claim: 60000, exp: now + DAY });
  mkAdm('PR-1', mkP({ sex: 'F', age: 61, conditions: ['Type 2 diabetes'], ins: { type: 'TPA', payer: 'Star Health', policy: '••••3348' } }), 'D01', 'Acute bronchitis with diabetes', 'J20.9', 2, 'bronch', 'recovering', { payer: tpa('Star Health'), diet: 'Diabetic diet' });
  mkAdm('PR-3', mkP({ sex: 'M', age: 49, ins: null }), 'D02', 'Renal colic, stone in lower ureter', 'N20.1', 1, 'colic', 'stable', { payer: self });
  mkAdm('MAT-1', mkP({ sex: 'F', age: 27, ins: null, conditions: [] }), 'D03', 'Normal delivery, postnatal day 1', 'O80', 2, 'pnc', 'stable', { payer: self });
  mkAdm('MAT-2', mkP({ sex: 'F', age: 31, conditions: [], ins: { type: 'TPA', payer: 'Niva Bupa', policy: '••••1127' } }), 'D03', 'Pregnancy-induced hypertension, under observation', 'O13', 1, 'pih', 'hyper', { payer: tpa('Niva Bupa') });
  mkAdm('MAT-3', mkP({ sex: 'F', age: 24, conditions: [], ins: null }), 'D03', 'Hyperemesis gravidarum', 'O21.0', 2, 'hyperemesis', 'stable', { payer: pmjay });
  const admVent = mkAdm('ICU-1', mkP({ sex: 'M', age: 64, allergies: [], conditions: ['Type 2 diabetes'], ins: { type: 'TPA', payer: 'Star Health', policy: '••••9902' } }), 'D01', 'Septic shock due to pneumonia, on ventilator', 'R57.2', 4, 'septic', 'vent', { payer: tpa('Star Health'), claim: 250000, diet: 'Nil by mouth, tube feeds', icu: { vent: { mode: 'PC-AC', fio2: 50, peep: 8, rate: 16, pip: 24 }, drips: [{ d: 'Noradrenaline', r: '0.1 mcg/kg/min' }, { d: 'Midazolam', r: '2 mg/h' }], lines: [{ l: 'Central line, right internal jugular', day: 4 }, { l: 'Endotracheal tube 7.5', day: 4 }, { l: 'Urinary catheter', day: 4 }, { l: 'Arterial line, left radial', day: 3 }], gcs: 'E2 VT M5', rass: -2, apache: 24, sofa: 9, io: { in: 1850, out: 1420 } } });
  const admDka = mkAdm('ICU-2', mkP({ sex: 'F', age: 58, conditions: ['Type 2 diabetes'], ins: null }), 'D01', 'Diabetic ketoacidosis', 'E11.1', 2, 'dka', 'dka', { payer: self, diet: 'Nil by mouth', icu: { vent: null, drips: [{ d: 'Insulin regular', r: '0.1 units/kg/h' }], lines: [{ l: 'Peripheral IV, left forearm', day: 2 }, { l: 'Urinary catheter', day: 2 }], gcs: 'E4 V5 M6', rass: 0, apache: 14, sofa: 4, io: { in: 2600, out: 2150 } } });
  mkAdm('ICU-3', mkP({ sex: 'M', age: 70, conditions: ['COPD'], ins: null }), 'D02', 'COPD with respiratory failure, on NIV', 'J96.0', 3, 'niv', 'niv', { payer: pmjay, diet: 'Soft diet between NIV', icu: { vent: null, niv: { ipap: 14, epap: 6, fio2: 40 }, drips: [], lines: [{ l: 'Peripheral IV, right hand', day: 3 }], gcs: 'E4 V5 M6', rass: 0, apache: 17, sofa: 5, io: { in: 1400, out: 1100 } } });
  mkAdm('ER-1', mkP({ sex: 'M', age: 35, ins: null }), 'D05', 'Head injury after road traffic accident, under observation', 'S09.9', 1, 'head', 'stable', { payer: self });
  /* one pre-authorisation still waiting, one enhancement with a query */
  const clHtn = db.claims.find(c => c.admId === admHtn.id); clHtn.status = 'Sent'; clHtn.approved = null; clHtn.respT = null; clHtn.t = now - 26 * MIN;
  db.claims.push({ id: nid('CL'), admId: admVent.id, pid: admVent.pid, payer: 'Star Health', ptype: 'TPA', stage: 'Enhancement', amount: 120000, approved: null, status: 'Query raised', t: now - 3 * HR, respT: now - 2 * HR, note: 'Insurer has asked for the ICU progress notes and ventilator chart.' });
  /* two discharges already under way */
  admAge.status = 'Discharge in progress';
  admAge.dc = { t: now - 22 * MIN, by: 'Dr. Guru Dutt Tyagi', steps: { summary: true, meds: false, bill: false, clear: false, nursing: false }, summary: { course: 'Admitted with vomiting and loose stools with dehydration. Treated with IV fluids and antiemetics. Symptom free for 18 hours and taking orally.', advice: 'ORS after every loose stool. Light home food for 3 days. Return if vomiting or fever recurs.', fu: 5, meds: [rxLine('ORS', '1 sachet in 1 litre of water', 'SOS', 3, 'After every loose stool'), rxLine('Pantoprazole 40 mg tablet', '1 tablet', 'OD', 5, 'Before breakfast')] } };
  mkRx(admAge.pid, 'D02', admAge.dc.summary.meds, admAge.dc.t, 'Pending', { src: 'Discharge', admId: admAge.id });
  admDm.status = 'Discharge in progress';
  admDm.dc = { t: now - 48 * MIN, by: 'Dr. K. S. Shekhar', steps: { summary: true, meds: true, bill: true, clear: false, nursing: false }, summary: { course: 'Admitted with high sugars. Controlled on insulin and then shifted to oral drugs. Diet and foot-care counselling given.', advice: 'Diabetic diet. Check fasting sugar twice a week and record it.', fu: 7, meds: [rxLine('Metformin', '1 tablet', 'BD', 30, 'After food'), rxLine('Glimepiride', '1 tablet', 'OD', 30, 'Before breakfast')] } };
  mkRx(admDm.pid, 'D01', admDm.dc.summary.meds, admDm.dc.t, 'Dispensed', { src: 'Discharge', admId: admDm.id });
  const dmFinal = ipdBill(admDm).total;
  db.claims.push({ id: nid('CL'), admId: admDm.id, pid: admDm.pid, payer: 'HDFC ERGO', ptype: 'TPA', stage: 'Final', amount: dmFinal, approved: null, status: 'Sent', t: now - 34 * MIN, respT: null });
  /* in-patient lab work, including one critical value and one ward indent */
  const kRes = [{ p: 'Blood urea', v: '46' }, { p: 'Serum creatinine', v: '1.10' }, { p: 'Sodium', v: '134' }, { p: 'Potassium', v: '2.7' }];
  const critLab = mkLab(admDka.pid, 'D01', ['KFT'], now - 95 * MIN, 'Released', { src: 'IPD', admId: admDka.id, priority: 'Urgent', results: { KFT: kRes }, releasedAt: now - 18 * MIN, noInv: true }); critLab.critical = true;
  mkLab(admSick.pid, 'D01', ['CBC', 'CRP', 'KFT'], now - 70 * MIN, 'Processing', { src: 'IPD', admId: admSick.id, priority: 'Urgent', noInv: true });
  mkLab(db.admissions[0].pid, 'D01', ['CBC'], now - 40 * MIN, 'Sample collected', { src: 'IPD', admId: db.admissions[0].id, noInv: true });
  mkLab(admRamesh.pid, 'D01', ['CBC', 'CRP'], now - 26 * HR, 'Released', { src: 'IPD', admId: admRamesh.id, noInv: true, results: { CBC: hbRes(12.6, 13400, 310, 38.4), CRP: [{ p: 'CRP', v: '48.0' }] }, releasedAt: now - 23 * HR });
  mkLab(admRamesh.pid, 'D01', ['CXR'], now - 50 * HR, 'Released', { src: 'IPD', admId: admRamesh.id, noInv: true, results: { CXR: { findings: 'Patchy consolidation in the right lower zone. Cardiac size normal. No pleural effusion.', impression: 'Right lower lobe pneumonia.' } }, releasedAt: now - 48 * HR });
  mkRx(admSick.pid, 'D01', [rxLine('Piperacillin', '4.5 g', 'TDS', 2, 'Ward indent'), rxLine('Normal saline', '500 ml', 'TDS', 1, 'Ward indent')], now - 35 * MIN, 'Pending', { src: 'Ward indent', admId: admSick.id });
  admRamesh.notes.unshift({ t: now - 30 * MIN, by: 'Sr. Reena Joseph', role: 'Nurse', kind: 'Nursing note', text: 'Patient was away for chest X-ray at ' + slotLabel(odT) + '. Azithromycin dose still to be given.' });
  admRamesh.tasks.push({ id: 't1', text: 'Blood sugar check before lunch', due: keyMs(today, '12:30'), done: false });
  admSick.tasks.push({ id: 't1', text: 'Hourly pulse and BP as ordered', due: now + 10 * MIN, done: false }, { id: 't2', text: 'Send blood culture bottles to the lab', due: now - 20 * MIN, done: false });
  db.admissions[0].tasks.push({ id: 't1', text: 'Evening platelet count sample', due: keyMs(today, '17:00'), done: false });

  /* ----- admission requests, emergency, procedures ----- */
  const reqP = mkP({ sex: 'F', age: 66, conditions: ['Hypertension'], ins: { type: 'TPA', payer: 'Care Health', policy: '••••4471' } });
  db.admReqs.push({ id: nid('AR'), pid: reqP.id, did: 'D02', t: now - 18 * MIN, dx: 'Acute bronchitis with breathlessness', ward: 'General', src: 'OPD', status: 'Requested' });
  const erP1 = mkP({ sex: 'M', age: 59, conditions: ['Hypertension'] }), erP2 = mkP({ age: 4, sex: 'F' }), erP3 = mkP({ sex: 'M', age: 23, ins: null });
  db.er = [
    { id: nid('ER'), pid: erP1.id, name: erP1.name, age: 59, sex: 'M', t: now - 24 * MIN, triage: 'Red', complaint: 'Chest pain with sweating for 40 minutes', status: 'Under treatment', by: 'Dr. Anand Yadav', note: 'ECG done, troponin sent. Physician informed.' },
    { id: nid('ER'), pid: db.admissions[db.admissions.length - 1].pid, name: P(db.admissions[db.admissions.length - 1].pid).name, age: 35, sex: 'M', t: now - 150 * MIN, triage: 'Yellow', complaint: 'Road traffic accident, scalp laceration', status: 'Admitted', by: 'Dr. Anand Yadav', note: 'Wound sutured. Shifted to ER-01 for observation.' },
    { id: nid('ER'), pid: erP2.id, name: erP2.name, age: 4, sex: 'F', t: now - 38 * MIN, triage: 'Yellow', complaint: 'High fever with one episode of fits', status: 'Under treatment', by: 'Dr. Anand Yadav', note: 'Temperature 39.4 °C. Tepid sponging, paracetamol given.' },
    { id: nid('ER'), pid: erP3.id, name: erP3.name, age: 23, sex: 'M', t: now - 9 * MIN, triage: 'Green', complaint: 'Cut on right palm while cooking', status: 'Waiting', by: '', note: '' }
  ];
  mkLab(erP1.id, 'D05', ['TROP', 'ECG'], now - 20 * MIN, 'Processing', { src: 'Emergency', priority: 'Urgent', noInv: true });
  db.admReqs.push({ id: nid('AR'), pid: erP1.id, did: 'D01', t: now - 6 * MIN, dx: 'Chest pain under evaluation', ward: 'ICU', src: 'Emergency', status: 'Requested' });
  db.ot = [
    { id: nid('OT'), t: keyMs(today, '09:30'), room: 'Labour room', proc: 'Normal delivery', pt: 'MAT-01 patient', team: 'Obstetrics and Gynaecology team', anaes: 'Not required', status: 'Done', chk: [1, 1, 1] },
    { id: nid('OT'), t: now + 25 * MIN, room: 'Minor OT', proc: 'Incision and drainage of abscess', pt: mkP({ sex: 'M', age: 41 }).name, team: 'Visiting surgeon', anaes: 'Local anaesthesia', status: 'In progress', chk: [1, 1, 0] },
    { id: nid('OT'), t: now + 100 * MIN, room: 'Minor OT', proc: 'Plaster cast for forearm fracture', pt: mkP({ age: 9, sex: 'M' }).name, team: 'Orthopaedics consultant (visiting)', anaes: 'Not required', status: 'Scheduled', chk: [0, 0, 0] },
    { id: nid('OT'), t: keyMs(dkey(now + DAY), '10:00'), room: 'Minor OT', proc: 'Excision of sebaceous cyst', pt: mkP({ sex: 'F', age: 37 }).name, team: 'Visiting surgeon', anaes: 'Local anaesthesia', status: 'Scheduled', chk: [0, 0, 0] }
  ];

  /* ----- staff (doctors are real, everyone else is sample) ----- */
  db.staff = db.doctors.filter(d => !d.visiting).map((d, i) => ({ id: d.id, name: d.name, role: d.rmo ? 'RMO' : 'Consultant', dept: DEPT(d.dept).name, shift: d.rmo ? ['Morning, Emergency and wards', 'Morning, Maternity', 'Evening, Emergency and wards', 'Night, Emergency and wards'][i - 4] : 'OPD 10 am to 1:30 pm, 5 pm to 7:30 pm', status: d.rmo && i > 5 ? 'Off duty' : 'On duty', real: true }));
  [['Sr. Reena Joseph', 'Staff nurse', 'General Ward (Male)', 'Morning', 'On duty'], ['Sr. Anju Thomas', 'Staff nurse', 'General Ward (Female)', 'Morning', 'On duty'], ['Sr. Kavita Negi', 'ICU nurse', 'ICU', 'Morning', 'On duty'], ['Br. Manoj Bisht', 'ICU nurse', 'ICU', 'Morning', 'On duty'],
  ['Sr. Shalu Rani', 'Staff nurse', 'Maternity ward', 'Morning', 'On duty'], ['Sr. Pinky Rawat', 'Staff nurse', 'Emergency', 'Morning', 'On duty'], ['Sr. Deepa Mathew', 'Nursing in-charge', 'All wards', 'General', 'On duty'], ['Sr. Lovely George', 'Staff nurse', 'General Ward (Male)', 'Night', 'Off duty'],
  ['Pooja Rawat', 'Front office executive', 'Reception', 'Morning', 'On duty'], ['Sahil Arora', 'Front office executive', 'Reception', 'Evening', 'Off duty'], ['Imran Sheikh', 'Chief pharmacist', 'Pharmacy', 'Morning', 'On duty'], ['Ritika Jain', 'Pharmacist', 'Pharmacy', 'Evening', 'Off duty'],
  ['Deepak Negi', 'Senior lab technician', 'Laboratory', 'Morning', 'On duty'], ['Farhan Ansari', 'Lab technician', 'Laboratory', 'Morning', 'On leave'], ['Neha Agarwal', 'Billing and TPA executive', 'Billing', 'Morning', 'On duty'], ['Rohit Dahiya', 'Billing executive', 'Billing', 'Evening', 'Off duty'],
  ['Sunder Lal', 'Housekeeping supervisor', 'Housekeeping', 'Morning', 'On duty'], ['Vicky Kumar', 'Ward attendant', 'Wards', 'Morning', 'On duty'], ['Hospital Administrator', 'Super admin', 'Administration', 'General', 'On duty']
  ].forEach((s, i) => db.staff.push({ id: 'ST' + (i + 1), name: s[0], role: s[1], dept: s[2], shift: s[3], status: s[4], real: false }));

  /* ----- notification rules ----- */
  const T = (id, name, aud, when, ch) => db.triggers.push({ id, name, aud, when, ch: { app: ch.includes('a'), sms: ch.includes('s'), wa: ch.includes('w') }, on: true });
  T('appt_confirm', 'Appointment confirmed', 'Patient', 'When an appointment is booked or changed', 'asw');
  T('appt_remind', 'Appointment reminder', 'Patient', '24 hours and 2 hours before the slot', 'asw');
  T('token', 'Token and queue position', 'Patient', 'At check-in, and when two patients are ahead', 'aw');
  T('turn', 'Your turn', 'Patient', 'When the doctor calls the token', 'as');
  T('rx_ready', 'Prescription ready', 'Patient', 'When the doctor finishes the consultation', 'aw');
  T('lab_ready', 'Lab report ready', 'Patient', 'When the lab releases a report', 'asw');
  T('bill', 'Bill and payment receipt', 'Patient', 'When a bill is raised or paid', 'as');
  T('meds', 'Medicines ready', 'Patient', 'When the pharmacy dispenses', 'a');
  T('ipd_family', 'In-patient updates to family', 'Family', 'Admission, bed shifting, doctor visit and each discharge step', 'aw');
  T('discharge', 'Discharge summary ready', 'Patient', 'When discharge is complete', 'asw');
  T('followup', 'Follow-up reminder', 'Patient', 'Two days before the follow-up date', 'asw');
  T('feedback', 'Feedback request', 'Patient', 'Two hours after a visit or discharge', 'aw');
  T('crit_lab', 'Critical lab value', 'Doctor', 'As soon as the lab verifies a critical result', 'as');
  T('news', 'Early warning score alert', 'Doctor and nurse in charge', 'When NEWS2 reaches 5 or more', 'as');
  T('rx_pharm', 'New prescription or ward indent', 'Pharmacy', 'When a doctor prescribes or a ward raises an indent', 'a');
  T('lab_order', 'New test order', 'Laboratory', 'When a test is ordered', 'a');
  T('adm_req', 'Admission request', 'Front desk', 'When a doctor advises admission', 'a');
  T('dc_steps', 'Discharge clearance', 'Billing, pharmacy and nursing', 'When a doctor starts a discharge', 'a');
  T('stock', 'Low stock and expiry', 'Pharmacy', 'Stock below reorder level, or expiry within 30 days', 'a');
  T('claim', 'Insurance approval timers', 'Billing', 'Pre-authorisation nearing 1 hour, final approval nearing 3 hours', 'as');

  /* ----- purchase orders, access log, revenue history ----- */
  db.pos = [
    { id: 'PO-2291', supplier: 'Mediline Distributors', t: now - 2 * DAY, status: 'Sent', lines: [{ itemId: IID('Cefixime').id, qty: 300 }, { itemId: IID('ORS').id, qty: 200 }] },
    { id: 'PO-2290', supplier: 'Shree Pharma Agency', t: now - 5 * DAY, status: 'Received', lines: [{ itemId: IID('Paracetamol 650').id, qty: 2000 }, { itemId: IID('Metformin').id, qty: 1000 }] },
    { id: 'PO-2292', supplier: 'Mediline Distributors', t: now - 3 * HR, status: 'Draft', lines: [{ itemId: IID('Dextrose').id, qty: 80 }, { itemId: IID('Piperacillin').id, qty: 40 }] }
  ];
  db.access = [
    { pid: sunita.id, t: now - 14 * DAY, who: 'Dr. K. S. Shekhar', role: 'Doctor', what: 'Opened record during consultation' },
    { pid: sunita.id, t: now - 14 * DAY + 3 * HR, who: 'Deepak Negi', role: 'Laboratory', what: 'Entered CBC result' },
    { pid: sunita.id, t: now - 14 * DAY + 20 * MIN, who: 'Imran Sheikh', role: 'Pharmacy', what: 'Viewed prescription to dispense' },
    { pid: sunita.id, t: now - 44 * DAY, who: 'Dr. K. S. Shekhar', role: 'Doctor', what: 'Opened record during consultation' }
  ];
  db.revHist = [];
  for (let i = 6; i >= 1; i--) db.revHist.push({ t: now - i * DAY, opd: ri(16, 29) * 1000, ipd: ri(88, 156) * 1000, ph: ri(38, 66) * 1000, lab: ri(20, 37) * 1000, visits: ri(48, 74), adm: ri(3, 7), dis: ri(2, 6) });
  db.todayBase = { ipd: 61500, ph: 14200, lab: 6800 }; // counter sales earlier today that are not itemised in the demo

  /* ----- opening notifications and audit trail ----- */
  const N = (to, title, body, mins, kind, go) => db.notifs.push({ id: nid('N'), to, title, body, t: now - mins * MIN, ch: ['App'], kind: kind || 'info', read: mins > 60, go: go || null });
  N('doc:D01', 'Critical result: potassium 2.7 mmol/L', P(admDka.pid).name + ', ICU-02. Verified by the lab.', 18, 'crit', { view: 'adm', id: admDka.id });
  N('doc:D01', 'NEWS2 score 6 in GWM-05', P(admSick.pid).name + ': pulse 114, BP 104/60, temperature 38.6 °C.', 31, 'warn', { view: 'adm', id: admSick.id });
  N('doc:D01', 'Report released', 'CBC and CRP for Ramesh Chauhan, GWM-02.', 23 * 60, 'info', { view: 'adm', id: admRamesh.id });
  N('role:nurse', 'Dose overdue: Tab Azithromycin 500 mg', 'Ramesh Chauhan, GWM-02. Due at ' + slotLabel(odT) + '.', 15, 'warn', { view: 'adm', id: admRamesh.id });
  N('role:nurse', 'NEWS2 score 6 in GWM-05', 'Hourly observations ordered by Dr. K. S. Shekhar.', 31, 'warn', { view: 'adm', id: admSick.id });
  N('role:nurse', 'Discharge started: GWM-03', 'Nursing clearance needed for ' + P(admAge.pid).name + '.', 22, 'info', { view: 'adm', id: admAge.id });
  N('role:desk', 'Admission request from OPD 2', reqP.name + ', general ward. Advised by Dr. Guru Dutt Tyagi.', 18, 'info', { view: 'f-adm' });
  N('role:desk', 'Admission request from Emergency', erP1.name + ', ICU bed. Chest pain under evaluation.', 6, 'warn', { view: 'f-adm' });
  N('role:desk', 'New app booking', 'Sunita Chauhan with Dr. K. S. Shekhar, ' + slotLabel(sunitaAppt.time) + '. Paid online.', 190, 'info', { view: 'appts' });
  N('role:pharmacy', 'Discharge medicines: GWM-03', P(admAge.pid).name + '. 2 items to dispense.', 22, 'info', { view: 'rx-queue' });
  N('role:pharmacy', 'Low stock: Cefixime 200 mg tablet', '72 left, reorder level 100.', 120, 'warn', { view: 'inventory' });
  N('role:pharmacy', 'Out of stock: Dextrose 5%, 500 ml', 'Purchase order PO-2292 is in draft.', 180, 'crit', { view: 'po' });
  N('role:lab', 'Urgent: Troponin I and ECG', erP1.name + ', Emergency.', 20, 'warn', { view: 'lab' });
  N('role:lab', 'Urgent: CBC, CRP, KFT', P(admSick.pid).name + ', GWM-05.', 70, 'info', { view: 'lab' });
  N('role:billing', 'Pre-authorisation waiting 26 min', P(admHtn.pid).name + ', ICICI Lombard. Decision due within 1 hour.', 2, 'warn', { view: 'claims' });
  N('role:billing', 'Final approval sent: GWF-01', P(admDm.pid).name + ', HDFC ERGO, ' + inr(dmFinal) + '.', 34, 'info', { view: 'claims' });
  N('role:billing', 'Discharge started: GWM-03', 'Final bill needed for ' + P(admAge.pid).name + ' (self-pay).', 22, 'info', { view: 'b-ipd' });
  N('role:admin', 'Bed occupancy 67%', '20 of 30 beds occupied. 1 ICU bed free.', 55, 'info', { view: 'beds' });
  N('pat:' + sunita.id, 'Appointment today at ' + slotLabel(sunitaAppt.time), 'Dr. K. S. Shekhar, ' + D('D01').room + '. Check in from the app when you reach.', 120, 'info');
  N('pat:' + ramesh.id, 'Doctor visited Ramesh Chauhan', 'Dr. K. S. Shekhar: fever settling, antibiotics to continue.', 95, 'info');
  N('pat:' + sunita.id, 'Report ready: Complete blood count', 'Haemoglobin 10.8 g/dL. Tap to view.', 14 * 24 * 60 - 180, 'info');
  const A = (mins, who, role, text) => db.audit.push({ t: now - mins * MIN, who, role, text });
  A(2, 'Neha Agarwal', 'Billing', 'Viewed pre-authorisation for ' + P(admHtn.pid).name);
  A(6, 'Dr. Anand Yadav', 'Doctor', 'Requested ICU bed for ' + erP1.name);
  A(9, 'Pooja Rawat', 'Front desk', 'Registered emergency patient ' + erP3.name);
  A(18, 'Deepak Negi', 'Laboratory', 'Verified and released KFT with a critical value');
  A(22, 'Dr. Guru Dutt Tyagi', 'Doctor', 'Started discharge for ' + P(admAge.pid).name);
  A(30, 'Sr. Reena Joseph', 'Nurse', 'Recorded vitals for GWM-05, NEWS2 score 6');
  A(34, 'Neha Agarwal', 'Billing', 'Sent final bill to HDFC ERGO for approval');
  A(41, 'Imran Sheikh', 'Pharmacy', 'Dispensed discharge medicines for GWF-01');
  A(48, 'Dr. K. S. Shekhar', 'Doctor', 'Started discharge for ' + P(admDm.pid).name);
  A(64, 'Pooja Rawat', 'Front desk', 'Checked in 6 patients for the morning OPD');
  A(180, 'Hospital Administrator', 'Super admin', 'Signed in');

  /* helper exposed for later files */
  seedDB.genResults = genResults; seedDB.rxLine = rxLine; seedDB.rxQty = rxQty; seedDB.fmtV = fmtV;
  return db;
}

/* ----- helpers that work on the live database ----- */
const rxQtyLive = r => { const it = ITEM(r.itemId); if (!it) return 1; return it.form === 'tab' ? Math.max(1, (FREQ_N[r.freq] || 1) * (r.freq === 'SOS' ? 5 : (+r.days || 1))) : it.form === 'unit' && r.freq === 'SOS' ? 5 : 1; };
function flagOf(par, v) {
  const n = parseFloat(v); if (isNaN(n)) return '';
  const crit = (par.clo != null && n <= par.clo) || (par.chi != null && n >= par.chi);
  return n < par.lo ? (crit ? 'CL' : 'L') : n > par.hi ? (crit ? 'CH' : 'H') : '';
}
const refTxt = par => par.lo === 0 ? 'up to ' + par.hi : par.lo + ' to ' + par.hi;
/* rows of a lab order, flattened: [{test, p, v, u, ref, flag}] */
function labRows(lo) {
  const rows = [];
  if (!lo.results) return rows;
  lo.tests.forEach(c => {
    const t = TEST(c), r = lo.results[c]; if (!r) return;
    if (t.report) rows.push({ test: t.name, report: true, findings: r.findings, impression: r.impression });
    else if (t.qual) rows.push({ test: t.name, p: t.name, v: r.q, u: '', ref: t.qual[0], flag: r.q === t.qual[0] ? '' : 'H' });
    else r.forEach(x => { const par = t.params.find(pp => pp.p === x.p); rows.push({ test: t.name, p: x.p, v: x.v, u: par.u, ref: refTxt(par), flag: flagOf(par, x.v) }); });
  });
  return rows;
}
const labAbn = lo => labRows(lo).filter(r => r.flag);
const labHasCrit = lo => labRows(lo).some(r => r.flag && r.flag[0] === 'C');
const labTestNames = lo => lo.tests.map(c => TEST(c).name).join(', ');
/* in-patient running bill */
function ipdBill(a) {
  const w = WARD(a.bed.split('-')[0]), end = a.dischargedAt || NOW(), days = Math.max(1, Math.ceil((end - a.t0) / DAY)), icu = w.id === 'ICU', d = D(a.did);
  const lines = [
    { d: w.name + ' bed charges', q: days, r: w.rate, k: 'Room' }, { d: 'Nursing charges', q: days, r: icu ? 1200 : 300, k: 'Room' },
    { d: 'Consultant visits, ' + d.name, q: days, r: icu ? 1000 : (d.fee || 500), k: 'Doctor' }
  ];
  const groups = {};
  a.charges.forEach(c => { groups[c.d] = groups[c.d] || { d: c.d, q: 0, r: 0, amt: 0, k: c.k }; groups[c.d].amt += c.amt; groups[c.d].q += 1; });
  Object.values(groups).forEach(g => lines.push({ d: g.d, q: 1, r: g.amt, k: g.k }));
  const total = lines.reduce((s, l) => s + l.q * l.r, 0), dep = a.deposits.reduce((s, x) => s + x.amt, 0);
  const cl = S.db.claims.filter(c => c.admId === a.id), approved = cl.filter(c => c.status === 'Approved' && c.stage !== 'Final').reduce((s, c) => s + (c.approved || 0), 0);
  const fin = cl.find(c => c.stage === 'Final' && c.status === 'Approved');
  const insurer = a.payer.type === 'Self' ? 0 : fin ? fin.approved : Math.min(total, approved);
  return { days, lines, total, dep, approved, insurer, balance: Math.max(0, total - dep - insurer), refund: Math.max(0, dep + insurer - total) };
}
/* doctor's booking slots (sample OPD sessions) */
const SESSIONS = [['10:00', '13:30'], ['17:00', '19:30']];
function slotsFor(did, date) {
  if (S.db.blocks.some(b => b.did === did && b.date === date)) return [];
  const out = [], taken = new Set(S.db.appts.filter(a => a.did === did && a.date === date && !['Cancelled', 'No-show'].includes(a.status)).map(a => a.time));
  SESSIONS.forEach(([s, e]) => { for (let ms = keyMs(date, s); ms < keyMs(date, e); ms += 10 * MIN) { const t = hm(ms); out.push({ time: t, ms, free: !taken.has(t) && ms > NOW() + 5 * MIN }); } });
  return out;
}
function nextToken(did) {
  const d = D(did), today = dkey(NOW());
  const n = S.db.appts.filter(a => a.did === did && a.date === today && a.token).length + 1;
  return d.tok + '-' + pad2(n);
}
const todaysAppts = (did) => S.db.appts.filter(a => a.date === dkey(NOW()) && (!did || a.did === did)).sort((a, b) => a.ms - b.ms);
const waitingFor = did => todaysAppts(did).filter(a => a.status === 'Checked in').sort((a, b) => a.checkedInAt - b.checkedInAt);
const allergyHit = (p, item) => p.allergies.find(al => ALLERGY_CLASS[al] && item && ALLERGY_CLASS[al] === item.cls);

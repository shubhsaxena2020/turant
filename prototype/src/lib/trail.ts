import handles from '../../shared/trail-handles.json';
import helplines from '../data/helplines.json';
import type { Fields, Report } from './report';
import type { MissionLedger } from './mission';
import { disputed } from './missionLedger';

export interface TrailLeads {
  city?: string;
  host?: string;
  apk?: boolean;
  userinfo?: boolean;
  receiptBank?: string;
}
export interface PublicChecks {
  checked: string;
  rdap?: { status: 'found' | 'unknown' | 'unsupported'; source?: string; domain?: string; date?: string; age?: number };
  mentions: { kind: 'phone' | 'upi' | 'domain'; status: 'checked' | 'unavailable';
    sources: { publisher: string; id: string; kyc: boolean }[] }[];
}
interface Finding { text: string; hi?: string; source?: string; checked?: string; archive?: string }
const NPCI_TABLE_COPY = 'https://raw.githubusercontent.com/nishal21/upi-Down/ef7f128e7ab31a0febd1a32a9416cab2414a34ff/data/npci-upi-members.json';
export interface TrailStep {
  kind: 'money_trail';
  owner: 'agent';
  leads: TrailLeads;
  handle?: string;
  routing?: Finding;
  beneficiary: Finding;
  link: Finding[];
  station: Finding;
  checks?: PublicChecks;
  payments?: (Finding & { rowId: string })[];
}

const stations = [
  { cities: ['hyderabad', 'hyderabad telangana'], text: 'Hyderabad Cyber Crime Police Station, Central Crime Station Building, Baseerbagh.', source: 'https://www.hyderabadpolice.gov.in/cyber_crimes_hyderabad_police_station.html' },
  { cities: ['mumbai', 'mumbai maharashtra', 'bandra kurla complex', 'bkc mumbai'], text: 'Mumbai Cyber Police Station, Bandra Kurla Complex.', source: 'https://mumbaipolice.gov.in/CrimeBranch' },
  { cities: ['cyberabad', 'gachibowli hyderabad', 'hyderabad gachibowli'], text: 'Cyberabad Cyber Crime Police Station, Police Commissioner Office, Gachibowli.', source: 'https://www.cyberabadpolice.gov.in/Preview?page_id=67' },
  { cities: ['pune', 'pune maharashtra', 'shivaji nagar pune'], text: 'Pune City Cyber Police Station, Police Headquarters, Shivaji Nagar (published police advisory).', source: 'https://punepolice.gov.in/images/files/CitizenAlert/13.pdf#page=20' },
  { cities: ['kolkata', 'kolkata west bengal'], text: 'Kolkata Cyber Crime Police Station, Lalbazar.', source: 'https://kolkatapolice.gov.in/unit_details/cyber-crime-police-station/' },
  { cities: ['kochi', 'kochi kerala', 'ernakulam city'], text: 'Kochi City Cyber Crime Police Station, Express Way Road, Infopark, Kakkanad.', source: 'https://ps.keralapolice.gov.in/ernakulamcitycyber-ps/contacts' },
  { cities: ['thiruvananthapuram', 'trivandrum'], text: 'Thiruvananthapuram City Police lists a cyber cell at the City Police Office.', source: 'https://tvmcity.keralapolice.gov.in/cyber-cell' },
  ...Object.entries({
    Dwarka: 'first floor, Dwarka North Police Station, Sector 17', Shahdara: 'second floor, Shahdara Police Station',
    East: 'Pandav Nagar, near Trilokpuri Sanjay Lake Metro', 'North East': 'Jyoti Nagar Police Station, first floor',
    South: 'Saket Police Station, second floor', 'South East': 'Badarpur Police Station, second floor',
    'South West': 'Safdarjung Enclave, opposite Rajendra Dhaba', West: 'Hari Nagar Police Station, second floor',
    Outer: 'Mangolpuri Police Post, Patthar Market, Pitampura', Central: 'Old Building, Kamla Market',
    North: 'ACP Operations Cell, Maurice Nagar', 'North West': 'Model Town Police Station, second floor',
    Rohini: 'Sector 17, Rohini', 'New Delhi district': 'Mandir Marg Police Station', 'Outer North': 'Bawana',
  }).map(([district, address]) => ({ cities: ['delhi', 'new delhi'].flatMap(c => [district.toLowerCase() + ' ' + c, c + ' ' + district.toLowerCase()]),
    text: district + ' cyber police station, ' + address + '.', source: 'https://cyber.delhipolice.gov.in/Districtcybercell.html' })),
  { cities: ['new delhi', 'delhi'], text: 'Delhi Police lists cyber cells by district. Enter your district and city to narrow the match.', source: 'https://cyber.delhipolice.gov.in/Districtcybercell.html' },
];

export function linkLead(value: string): Pick<TrailLeads, 'host' | 'apk' | 'userinfo'> {
  const raw = value.trim();
  if (!raw) return {};
  if (/^[\w -]+\.apk$/i.test(raw)) return { apk: true };
  try {
    const url = new URL(raw.includes('://') ? raw : 'https://' + raw);
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (!/^https?:$/.test(url.protocol) || !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(host)
      || /\.(?:local|localhost|internal|lan|home|onion)$/.test(host)) return {};
    const apk = /\.apk$/i.test(decodeURIComponent(url.pathname));
    return { host, ...(apk && { apk }), ...((url.username || url.password) && { userinfo: true }) };
  } catch { return {}; }
}

export function reportLeads(report: Report): TrailLeads {
  const urls = report.turns.flatMap(turn => turn.match(/https?:\/\/[^\s<>"']+/gi) ?? []);
  const unique = [...new Set(urls.map(s => s.replace(/[.,;)]+$/, '')))];
  return { ...(unique.length === 1 && linkLead(unique[0])), ...(report.reporter?.city && { city: report.reporter.city.slice(0, 80) }) };
}

export function lookupInputs(fields: Fields, leads: TrailLeads) {
  const phone = String(fields.suspectPhone?.value ?? '').replace(/[\s()-]/g, '');
  const upi = String(fields.suspectUpi?.value ?? '').trim().toLowerCase();
  return { ...(/^(?:\+91)?[6-9]\d{9}$/.test(phone) && { phone }),
    ...(/^[a-z0-9][a-z0-9._-]{1,63}@[a-z][a-z0-9]{1,31}$/.test(upi) && { upi }),
    ...(leads.host && { domain: leads.host }) };
}

const bankDomains = [
  ['sbi', 'sbi.bank.in', 'sbi.co.in', 'onlinesbi.sbi'], ['hdfc', 'hdfc.bank.in', 'hdfcbank.com'],
  ['icici', 'icici.bank.in', 'icicibank.com'], ['axis', 'axis.bank.in', 'axisbank.com'],
  ['kotak', 'kotak.bank.in', 'kotak.com'],
];
function oneEdit(a: string, b: string) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
function inspectLink({ host, apk, userinfo }: TrailLeads): Finding[] {
  const out: Finding[] = [];
  if (apk) out.push({ text: 'The supplied filename or URL path ends in .apk (Android installation package).', hi: 'दिए गए फ़ाइल नाम या लिंक के पथ के अंत में .apk है (Android ऐप की इंस्टॉलेशन फ़ाइल)।' });
  if (!host) return out;
  if (userinfo) out.push({ text: 'The supplied link contains text before an @ sign in its address. The actual host follows that sign.', hi: 'लिंक में @ चिह्न से पहले भी टेक्स्ट है। असली होस्ट उसके बाद आता है।' });
  const shown = host.replace(/\./g, '[.]');
  out.push({ text: 'Reported host: ' + shown + '. No visit or download was made.', hi: 'बताया गया होस्ट: ' + shown + '। लिंक खोले बिना पता जाँचा गया।' });
  if (host.split('.').some(l => l.startsWith('xn--'))) out.push({ text: 'An xn-- label encodes an internationalised domain name.', hi: 'पते में xn-- अंतरराष्ट्रीय डोमेन नाम की एन्कोडिंग दिखाता है।' });
  const belongs = (d: string) => host === d || host.endsWith('.' + d);
  const labels = host.split(/[.-]/).map(l => l.replace(/0/g, 'o').replace(/1/g, 'i').replace(/5/g, 's'));
  if (!bankDomains.some(([, ...domains]) => domains.some(belongs))) {
    for (const [brand, official] of bankDomains) {
      if (labels.some(l => l.includes(brand) || oneEdit(l, brand))) {
        const source = helplines.entries.find(e => e.url.includes('//' + official + '/') || e.url.includes('www.' + official + '/'));
        out.push({ text: 'Possible bank lookalike. The host resembles ' + brand.toUpperCase() + '. Its known domain is ' + official + '.',
          hi: 'डोमेन का नाम ' + brand.toUpperCase() + ' से मिलता-जुलता है। बैंक का आधिकारिक डोमेन ' + official + ' है।',
          source: source?.url, checked: helplines.checked });
      }
    }
  }
  if (!belongs('gov.in') && !belongs('nic.in') && /(?:gov[.-]?in|nic[.-]?in|uidai|cybercrime|incometax)/i.test(host))
    out.push({ text: 'Possible government lookalike. The host uses a government-style name outside gov.in and nic.in.',
      hi: 'पता सरकारी वेबसाइट जैसा दिखता है। इसका डोमेन gov.in या nic.in के अंतर्गत नहीं है।',
      source: 'https://guidelines.india.gov.in/guidelines/', checked: '2026-12-13' });
  return out;
}

export function paymentPayees(ledger?: MissionLedger) {
  if (!ledger) return [];
  return ledger.transactions.filter(disputed).map(row => {
    const sources = ledger.evidence.filter(s => row.sourceIds.includes(s.id));
    const upis = [...new Set(sources.flatMap(s => s.payeeUpi ? [s.payeeUpi] : []))];
    const banks = [...new Set(sources.flatMap(s => s.beneficiaryBank ? [s.beneficiaryBank] : []))];
    return { rowId: row.id, ordinal: ledger.transactions.indexOf(row) + 1, upis, banks,
      locations: sources.filter(s => s.payeeUpi || s.beneficiaryBank).map(s => s.location) };
  });
}
export function publicInputs(fields: Fields, leads: TrailLeads, ledger?: MissionLedger) {
  const input = lookupInputs(fields, leads);
  const upis = [...new Set(paymentPayees(ledger).flatMap(p => p.upis))];
  if (!fields.suspectUpi && upis.length === 1) input.upi = upis[0];
  return input;
}

const handleRow = (handle?: string) => handle && Object.prototype.hasOwnProperty.call(handles, handle) ? handles[handle as keyof typeof handles] : undefined;

export function inspectTrail(fields: Fields, leads: TrailLeads = {}, checks?: PublicChecks, ledger?: MissionLedger): TrailStep {
  const payees = paymentPayees(ledger);
  const observed = [...new Set(payees.flatMap(p => p.upis))];
  const handle = (lookupInputs(fields, leads).upi ?? (observed.length === 1 ? observed[0] : undefined))?.split('@')[1];
  const row = handleRow(handle);
  const payments = payees.filter(p => p.banks.length || p.upis.length).map(p => {
    const h = p.upis.length === 1 ? p.upis[0].split('@')[1] : undefined;
    const entry = handleRow(h);
    const bank = p.banks.length === 1 ? 'Beneficiary bank on the receipt: ' + p.banks[0] + '.' : 'Receiving bank unverified.';
    const route = entry ? ' @' + h + ' routes through ' + entry.psp + ' for ' + entry.app + '.' : '';
    return { rowId: p.rowId, text: 'Payment ' + p.ordinal + ' (' + p.locations.join(', ') + '). ' + bank + route,
      hi: 'भुगतान ' + p.ordinal + ' (' + p.locations.join(', ') + ')। ' + (p.banks.length === 1 ? 'रसीद पर लाभार्थी बैंक: ' + p.banks[0] + '।' : 'लाभार्थी बैंक की पुष्टि नहीं हुई।')
        + (entry ? ' @' + h + ' के लिए ऐप ' + entry.app + ' और भुगतान सेवा प्रदाता बैंक ' + entry.psp + ' है।' : ''),
      source: entry?.source, checked: entry?.checked, archive: entry ? NPCI_TABLE_COPY : undefined };
  });
  const city = (leads.city ?? '').toLowerCase().replace(/[,\s]+/g, ' ').trim();
  const station = stations.find(s => s.cities.includes(city));
  const hasReceiptBank = payees.some(p => p.banks.length > 0);
  const statedBank = !hasReceiptBank && payees.length <= 1 ? leads.receiptBank : undefined;
  return { kind: 'money_trail', owner: 'agent', leads, handle,
    routing: row ? { text: '@' + handle + ' is listed for ' + row.app + ' through ' + row.psp + ' (payment service provider).',
      hi: '@' + handle + ' के लिए ऐप ' + row.app + ' और भुगतान सेवा प्रदाता बैंक ' + row.psp + ' सूचीबद्ध हैं।', source: row.source, checked: row.checked, archive: NPCI_TABLE_COPY }
      : { text: handle ? 'This UPI handle has no verified routing entry.' : 'No confirmed payee UPI ID is available.',
        hi: 'पुष्ट UPI रूटिंग विवरण उपलब्ध नहीं है।' },
    payments, beneficiary: { text: statedBank ? 'Beneficiary bank: ' + statedBank + ' (as read by the complainant from the payment receipt).'
      : payments.length && payees.some(p => p.banks.length === 1) ? 'Receiving-bank evidence is listed by payment below. Please trace the funds with the corresponding bank.'
      : 'Beneficiary account bank unverified. Please trace the receiving account from the transaction reference and contact its bank about a hold.',
      hi: statedBank ? 'शिकायतकर्ता ने रसीद पर लाभार्थी बैंक ' + statedBank + ' पढ़ा है।'
        : 'कृपया हर भुगतान का संदर्भ और उपलब्ध रसीद देखकर प्राप्तकर्ता खाता पहचानें और संबंधित बैंक से रकम रोकने के बारे में संपर्क करें।' },
    link: inspectLink(leads),
    station: station ? { text: station.text + ' The nearest station and jurisdiction are unverified.',
      hi: 'पुलिस की सूची में दर्ज विवरण: ' + station.text + ' निकटतम थाने और अधिकार क्षेत्र की पुष्टि शेष है।', source: station.source, checked: '2026-12-13' }
      : { text: city ? 'No cyber police station verified for the supplied city or district.' : 'City missing. Nearest cyber police station unverified.',
        hi: 'निकटतम साइबर पुलिस थाने की पुष्टि नहीं हुई है।' },
    ...(checks && { checks }) };
}

export function trailFindings(step: TrailStep): Finding[] {
  const findings = [step.beneficiary, ...(step.payments ?? []), ...(step.routing ? [step.routing] : []), ...step.link, step.station];
  const checks = step.checks;
  if (!checks) return findings;
  if (checks.rdap) {
    const r = checks.rdap;
    findings.push({ text: r.status === 'found' ? 'Registry creation date: ' + r.date + ' for ' + r.domain?.replace(/\./g, '[.]') + ' (' + r.age + ' days before lookup).'
      + (r.age! <= 30 ? ' Recently registered (30-day threshold).' : '') : 'Domain registration date unverified.',
      hi: r.status === 'found' ? r.domain?.replace(/\./g, '[.]') + ' के पंजीकरण की तारीख: ' + r.date + ' (जाँच से ' + r.age + ' दिन पहले)।' + (r.age! <= 30 ? ' पिछले 30 दिनों में पंजीकृत।' : '') : 'डोमेन के पंजीकरण की तारीख की पुष्टि नहीं हुई।',
      source: r.source, checked: checks.checked });
  }
  for (const m of checks.mentions) {
    const subject = { phone: 'phone number', upi: 'UPI ID', domain: 'domain' }[m.kind];
    const hindiSubject = { phone: 'फ़ोन नंबर', upi: 'UPI आईडी', domain: 'डोमेन' }[m.kind];
    if (!m.sources.length) {
      findings.push({ text: m.status === 'checked' ? 'No exact fraud mention of this ' + subject + ' in the checked results.'
        : 'Public reports for this ' + subject + ' could not be verified.',
        hi: m.status === 'checked' ? 'देखे गए परिणामों में इस ' + hindiSubject + ' से जुड़ी धोखाधड़ी का सटीक उल्लेख नहीं मिला।' : 'इस ' + hindiSubject + ' से जुड़ी सार्वजनिक रिपोर्ट की जाँच नहीं हो सकी।', checked: checks.checked });
      continue;
    }
    for (const kyc of [true, false]) {
      const refs = m.sources.filter(s => s.kyc === kyc);
      if (refs.length) findings.push({ text: refs.length + ' unverified public report' + (refs.length === 1 ? ' mentions' : 's mention')
        + ' this ' + subject + ' in connection with ' + (kyc ? 'a KYC scam' : 'suspected fraud') + '. '
        + refs.map(r => r.publisher + ' [' + r.id + ']').join(', '),
        hi: refs.length + ' अपुष्ट सार्वजनिक रिपोर्ट में इस ' + hindiSubject + ' का उल्लेख ' + (kyc ? 'KYC धोखाधड़ी' : 'संदिग्ध धोखाधड़ी') + ' के संबंध में है। ' + refs.map(r => r.publisher + ' [' + r.id + ']').join(', '), checked: checks.checked });
    }
  }
  return findings;
}

export function trailText(step?: TrailStep, language: 'hi' | 'en' = 'en', rows?: string[]) {
  if (!step) return '';
  const findings = rows ? step.payments?.filter(p => rows.includes(p.rowId)) ?? [] : trailFindings(step);
  if (!findings.length) return '';
  const hi = language === 'hi';
  return [hi ? 'रकम कहाँ गई' : 'Where your money went', ...findings.map(f => [hi ? f.hi ?? f.text : f.text, f.source,
    f.checked && (hi ? 'जाँच की तारीख ' : 'Checked ') + f.checked].filter(Boolean).join(' '))].join('\n');
}

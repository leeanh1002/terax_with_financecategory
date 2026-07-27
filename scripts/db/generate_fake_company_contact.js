const fs = require('fs');
const path = require('path');

const companies = [
  ['COMP-001', 'Alpha Tech', 'Alpha Technologies Joint Stock Company', 'Customer', 'https://www.alphatech.vn', '123 Nguyen Hue, District 1', 'Vietnam', 'Ho Chi Minh City'],
  ['COMP-002', 'Beta Logistics', 'Beta Logistics & Transport Co., Ltd.', 'Supplier', 'https://www.betalogistics.sg', '45 Marina Boulevard', 'Singapore', 'Singapore'],
  ['COMP-003', 'Gamma Retail', 'Gamma Retail Corporation', 'Customer', 'https://www.gammaretail.co.th', '88 Sukhumvit Road', 'Thailand', 'Bangkok'],
  ['COMP-004', 'Delta Solutions', 'Delta Global Solutions Co., Ltd.', 'Partner', 'https://www.deltasolutions.com', '12 Le Loi, District 1', 'Vietnam', 'Ho Chi Minh City'],
  ['COMP-005', 'Epsilon Foods', 'Epsilon Food & Beverage Ltd.', 'Supplier', 'https://www.epsilonfoods.mm', '56 Sule Pagoda Road', 'Myanmar', 'Yangon'],
  ['COMP-006', 'Zeta Energy', 'Zeta Green Energy JSC', 'Customer', 'https://www.zetaenergy.vn', '78 Ba Trieu, Hoan Kiem', 'Vietnam', 'Hanoi'],
  ['COMP-007', 'Eta Pharma', 'Eta Pharmaceuticals Ltd.', 'Supplier', 'https://www.etapharma.kh', '90 Monivong Boulevard', 'Cambodia', 'Phnom Penh'],
  ['COMP-008', 'Theta Systems', 'Theta IT Systems Pte Ltd', 'Partner', 'https://www.thetasystems.sg', '12 Science Park Drive', 'Singapore', 'Singapore'],
  ['COMP-009', 'Iota Construction', 'Iota Construction & Engineering', 'Customer', 'https://www.iotaconstruction.vn', '234 Lang Ha, Dong Da', 'Vietnam', 'Hanoi'],
  ['COMP-010', 'Kappa Materials', 'Kappa Raw Materials Co., Ltd.', 'Supplier', 'https://www.kappamaterials.co.th', '155 Rama IV Road', 'Thailand', 'Bangkok'],
  ['COMP-011', 'Lambda Media', 'Lambda Digital Media Group', 'Customer', 'https://www.lambdamedia.vn', '45 Dien Bien Phu, District 1', 'Vietnam', 'Ho Chi Minh City'],
  ['COMP-012', 'Mu Electronics', 'Mu Electronics Manufacturing', 'Supplier', 'https://www.muelectronics.sg', '8 Changi Business Park', 'Singapore', 'Singapore'],
  ['COMP-013', 'Nu Services', 'Nu Consulting & Services JSC', 'Partner', 'https://www.nuservices.vn', '67 Tran Hung Dao, Hoan Kiem', 'Vietnam', 'Hanoi'],
  ['COMP-014', 'Xi Textiles', 'Xi Garment & Textiles Ltd.', 'Supplier', 'https://www.xitextiles.mm', '34 Bogyoke Aung San Road', 'Myanmar', 'Yangon'],
  ['COMP-015', 'Omicron Trading', 'Omicron International Trading Co.', 'Customer', 'https://www.omicrontrading.kh', '12 Norodom Boulevard', 'Cambodia', 'Phnom Penh'],
  ['COMP-016', 'Pi Financial', 'Pi Financial & Advisory Services', 'Partner', 'https://www.pifinancial.sg', '1 Raffles Place', 'Singapore', 'Singapore'],
  ['COMP-017', 'Rho Chemicals', 'Rho Chemical Industries JSC', 'Supplier', 'https://www.rhochemicals.vn', '89 Nguyen Chi Thanh, Dong Da', 'Vietnam', 'Hanoi'],
  ['COMP-018', 'Sigma Auto', 'Sigma Automotive Parts Ltd.', 'Customer', 'https://www.sigmaauto.co.th', '320 Vibhavadi Rangsit', 'Thailand', 'Bangkok'],
  ['COMP-019', 'Tau Marine', 'Tau Marine & Shipping Lines', 'Supplier', 'https://www.taumarine.sg', '15 Jurong Port Road', 'Singapore', 'Singapore'],
  ['COMP-020', 'Upsilon Soft', 'Upsilon Software Development Co.', 'Customer', 'https://www.upsilonsoft.vn', '100 Nguyen Thi Minh Khai', 'Vietnam', 'Ho Chi Minh City'],
  ['COMP-021', 'Phi Agro', 'Phi Agriculture & Forestry JSC', 'Supplier', 'https://www.phiagro.vn', '150 Hai Ba Trung, District 1', 'Vietnam', 'Ho Chi Minh City'],
  ['COMP-022', 'Chi Packaging', 'Chi Industrial Packaging Co.', 'Supplier', 'https://www.chipackaging.co.th', '77 Silom Road', 'Thailand', 'Bangkok'],
  ['COMP-023', 'Psi Healthcare', 'Psi Healthcare Services Ltd.', 'Customer', 'https://www.psihealth.sg', '20 Orchard Road', 'Singapore', 'Singapore'],
  ['COMP-024', 'Omega Mining', 'Omega Minerals & Mining Co.', 'Supplier', 'https://www.omegamining.mm', '99 Pyay Road', 'Myanmar', 'Yangon'],
  ['COMP-025', 'Apex Global', 'Apex Global Logistics JSC', 'Partner', 'https://www.apexglobal.vn', '12 Kim Ma, Ba Dinh', 'Vietnam', 'Hanoi'],
  ['COMP-026', 'Zenith Trade', 'Zenith International Trade Co.', 'Customer', 'https://www.zenithtrade.kh', '65 Sihanouk Boulevard', 'Cambodia', 'Phnom Penh'],
  ['COMP-027', 'Vanguard Tech', 'Vanguard Innovative Technologies', 'Partner', 'https://www.vanguardtech.sg', '88 Market Street', 'Singapore', 'Singapore'],
  ['COMP-028', 'Pinnacle Foods', 'Pinnacle Food Processing JSC', 'Customer', 'https://www.pinnaclefoods.vn', '200 Pasteur, District 3', 'Vietnam', 'Ho Chi Minh City'],
  ['COMP-029', 'Horizon Steel', 'Horizon Steel & Iron Works', 'Supplier', 'https://www.horizonsteel.co.th', '450 Phetchaburi Road', 'Thailand', 'Bangkok'],
  ['COMP-030', 'Vertex Cloud', 'Vertex Cloud Computing Ltd.', 'Customer', 'https://www.vertexcloud.sg', '3 Fusionopolis Way', 'Singapore', 'Singapore'],
  ['COMP-031', 'Paragon Wear', 'Paragon Apparel & Fashion JSC', 'Customer', 'https://www.paragonwear.vn', '80 Hang Bai, Hoan Kiem', 'Vietnam', 'Hanoi'],
  ['COMP-032', 'Nexus Express', 'Nexus Express Delivery Co.', 'Supplier', 'https://www.nexusexpress.mm', '21 Strand Road', 'Myanmar', 'Yangon'],
  ['COMP-033', 'Stellar Bio', 'Stellar Biochemicals Ltd.', 'Supplier', 'https://www.stellarbio.sg', '10 Biopolis Way', 'Singapore', 'Singapore'],
  ['COMP-034', 'Quantum AI', 'Quantum Artificial Intelligence JSC', 'Partner', 'https://www.quantumai.vn', '15 Le Duan, District 1', 'Vietnam', 'Ho Chi Minh City'],
  ['COMP-035', 'Meridian Hotel', 'Meridian Hospitality & Resorts', 'Customer', 'https://www.meridianhotel.co.th', '500 Phloen Chit Road', 'Thailand', 'Bangkok'],
  ['COMP-036', 'Catalyst Eng', 'Catalyst Engineering JSC', 'Supplier', 'https://www.catalysteng.vn', '60 Tran Phu, Ba Dinh', 'Vietnam', 'Hanoi'],
  ['COMP-037', 'Synergy Trade', 'Synergy Import Export Co.', 'Customer', 'https://www.synergytrade.kh', '80 Russian Federation Boulevard', 'Cambodia', 'Phnom Penh'],
  ['COMP-038', 'Dynamic Motors', 'Dynamic Electric Motors Ltd.', 'Supplier', 'https://www.dynamicmotors.sg', '22 Tuas Ave', 'Singapore', 'Singapore'],
  ['COMP-039', 'Eco Solar', 'Eco Solar Power JSC', 'Customer', 'https://www.ecosolar.vn', '110 Vo Van Tan, District 3', 'Vietnam', 'Ho Chi Minh City'],
  ['COMP-040', 'Prime Capital', 'Prime Capital Investments', 'Partner', 'https://www.primecapital.co.th', '120 Sathorn Road', 'Thailand', 'Bangkok'],
  ['COMP-041', 'Global Med', 'Global Medical Equipments', 'Supplier', 'https://www.globalmed.mm', '45 Inya Road', 'Myanmar', 'Yangon'],
  ['COMP-042', 'Pacific Freight', 'Pacific Ocean Freight JSC', 'Supplier', 'https://www.pacificfreight.vn', '70 Nguyen Tat Thanh, District 4', 'Vietnam', 'Ho Chi Minh City'],
  ['COMP-043', 'Orient Craft', 'Orient Handicrafts & Arts Ltd.', 'Customer', 'https://www.orientcraft.vn', '30 Hang Gai, Hoan Kiem', 'Vietnam', 'Hanoi'],
  ['COMP-044', 'Sunrise Dairy', 'Sunrise Dairy Products Co.', 'Customer', 'https://www.sunrisedairy.co.th', '90 Ratchadaphisek Road', 'Thailand', 'Bangkok'],
  ['COMP-045', 'Titan Build', 'Titan Heavy Construction JSC', 'Supplier', 'https://www.titanbuild.vn', '55 Giap Bat, Hoang Mai', 'Vietnam', 'Hanoi'],
  ['COMP-046', 'Elite Security', 'Elite Security & Guard Services', 'Partner', 'https://www.elitesecurity.sg', '14 Robinson Road', 'Singapore', 'Singapore'],
  ['COMP-047', 'Noble Gems', 'Noble Jewelry & Gems Co.', 'Customer', 'https://www.noblegems.mm', '88 Kabar Aye Pagoda Road', 'Myanmar', 'Yangon'],
  ['COMP-048', 'Crest Pharma', 'Crest Pharmacare JSC', 'Customer', 'https://www.crestpharma.vn', '400 Nguyen Trai, Thanh Xuan', 'Vietnam', 'Hanoi'],
  ['COMP-049', 'Venture Capital', 'Venture Capital Partners', 'Partner', 'https://www.venturecapital.kh', '33 Mao Tse Toung Boulevard', 'Cambodia', 'Phnom Penh'],
  ['COMP-050', 'Infinity Tech', 'Infinity Software Solutions', 'Customer', 'https://www.infinitytech.vn', '180 Cong Hoa, Tan Binh', 'Vietnam', 'Ho Chi Minh City']
];

const firstNamesMale = ['An', 'Binh', 'Cuong', 'Dung', 'Em', 'Phong', 'Hieu', 'Hung', 'Kien', 'Long', 'Minh', 'Nam', 'Nghia', 'Phuc', 'Quang', 'Son', 'Thanh', 'Tuan', 'Viet', 'Vinh', 'John', 'David', 'Michael', 'Robert', 'William'];
const firstNamesFemale = ['Anh', 'Chi', 'Dung', 'Ha', 'Hang', 'Hien', 'Hoa', 'Huong', 'Khanh', 'Lan', 'Linh', 'Mai', 'Nga', 'Nhi', 'Nhung', 'Oanh', 'Phuong', 'Quyen', 'Thao', 'Trang', 'Sarah', 'Emily', 'Jessica', 'Jennifer', 'Lisa'];
const lastNames = ['Nguyen', 'Tran', 'Le', 'Pham', 'Hoang', 'Huynh', 'Phan', 'Vu', 'Vo', 'Dang', 'Bui', 'Do', 'Ho', 'Ngo', 'Duong', 'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Tan', 'Lim', 'Lee', 'Wong', 'Chen'];
const titles = ['Sales Manager', 'Account Executive', 'CEO', 'Procurement Director', 'Technical Lead', 'HR Manager', 'Finance Director', 'Operations Manager', 'Marketing Head', 'Chief Technology Officer', 'Business Development Manager', 'Supply Chain Coordinator', 'Legal Counsel', 'Product Manager', 'Customer Success Lead'];

let contactId = 1;
let sql = `-- =========================================================================\n`;
sql += `-- FAKE DATA SCRIPT: 50 Companies (Customer/Supplier) & 100 Contacts\n`;
sql += `-- Note: Bảng trong DB chuẩn của hệ thống có tên là "company" và "contact".\n`;
sql += `-- Nếu bạn muốn nạp vào bảng khác (vd: "companny" nếu viết sai chính tả), \n`;
sql += `-- vui lòng thay thế chữ "public.company" thành "public.companny" bên dưới.\n`;
sql += `-- =========================================================================\n\n`;

sql += `-- 1. INSERT 50 COMPANIES\n`;
sql += `INSERT INTO public.company (company_id, company_shortname, company_fullname, type, website, address, country, city, created_by, created_date) VALUES\n`;

const companyVals = companies.map((c, idx) => {
  const id = c[0];
  const shortname = c[1].replace(/'/g, "''");
  const fullname = c[2].replace(/'/g, "''");
  const type = c[3];
  const website = c[4];
  const address = c[5].replace(/'/g, "''");
  const country = c[6];
  const city = c[7];
  return `  ('${id}', '${shortname}', '${fullname}', '${type}', '${website}', '${address}', '${country}', '${city}', 'admin@terax.com', NOW())`;
});
sql += companyVals.join(',\n') + `\nON CONFLICT (company_id) DO UPDATE SET\n  company_shortname = EXCLUDED.company_shortname,\n  company_fullname = EXCLUDED.company_fullname,\n  type = EXCLUDED.type,\n  website = EXCLUDED.website,\n  address = EXCLUDED.address,\n  country = EXCLUDED.country,\n  city = EXCLUDED.city;\n\n`;

sql += `-- 2. INSERT 100 CONTACTS (2 contacts per company)\n`;
sql += `INSERT INTO public.contact (contact_id, name, title, email, mobile_no, gen, birthday, company_id, created_by, created_date) VALUES\n`;

const contactVals = [];
for (let i = 0; i < companies.length; i++) {
  const comp = companies[i];
  const compId = comp[0];
  const compDomain = comp[4].replace('https://www.', '').split('/')[0];
  
  for (let j = 1; j <= 2; j++) {
    const cid = `CONT-${String(contactId).padStart(3, '0')}`;
    const isMale = (contactId % 2 !== 0);
    const gen = isMale ? 'Male' : 'Female';
    const fname = isMale ? firstNamesMale[contactId % firstNamesMale.length] : firstNamesFemale[contactId % firstNamesFemale.length];
    const lname = lastNames[(contactId * 3) % lastNames.length];
    const name = `${lname} ${fname}`;
    const title = titles[contactId % titles.length];
    const email = `${fname.toLowerCase()}.${lname.toLowerCase()}.${j}@${compDomain}`;
    const mobile = `+849${String(10000000 + contactId * 88888).slice(0, 8)}`;
    const year = 1975 + (contactId % 25);
    const month = String(1 + (contactId % 12)).padStart(2, '0');
    const day = String(1 + (contactId % 28)).padStart(2, '0');
    const birthday = `${year}-${month}-${day}`;
    
    contactVals.push(`  ('${cid}', '${name}', '${title}', '${email}', '${mobile}', '${gen}', '${birthday}', '${compId}', 'admin@terax.com', NOW())`);
    contactId++;
  }
}

sql += contactVals.join(',\n') + `\nON CONFLICT (contact_id) DO UPDATE SET\n  name = EXCLUDED.name,\n  title = EXCLUDED.title,\n  email = EXCLUDED.email,\n  mobile_no = EXCLUDED.mobile_no,\n  gen = EXCLUDED.gen,\n  birthday = EXCLUDED.birthday,\n  company_id = EXCLUDED.company_id;\n`;

const outPath = path.join(__dirname, '..', '..', 'fake_data_company_contact.sql');
fs.writeFileSync(outPath, sql, 'utf8');
console.log('Successfully generated:', outPath);

export type CyprusInstitution = {
  name: string;
  region: 'Republic of Cyprus' | 'Northern Cyprus';
  type: 'Public university' | 'Private university' | 'University campus' | 'Private college' | 'Tertiary institution';
  city: string;
  website: string;
  representative?: boolean;
  note?: string;
};

export const northernCyprusInstitutions: CyprusInstitution[] = [
  { name: 'Final International University', region: 'Northern Cyprus', type: 'Private university', city: 'Kyrenia', website: 'https://www.final.edu.tr/en/home', representative: true, note: 'Official SIGNUP Representative' },
  { name: 'Cyprus West University', region: 'Northern Cyprus', type: 'Private university', city: 'Famagusta', website: 'https://www.cwu.edu.tr/', representative: true, note: 'Official SIGNUP Representative' },
  { name: 'Onbeş Kasım Kıbrıs University', region: 'Northern Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://onbeskku.edu.tr/', representative: true, note: 'Official SIGNUP Representative' },
  { name: 'Ada Kent University', region: 'Northern Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://www.adakent.edu.tr/' },
  { name: 'Akdeniz Karpaz University', region: 'Northern Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://www.akun.edu.tr/' },
  { name: 'Altınbaş Cyprus University', region: 'Northern Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://www.altinbas.edu.tr/' },
  { name: 'Ankara Social Sciences University – Northern Cyprus Campus', region: 'Northern Cyprus', type: 'University campus', city: 'Nicosia', website: 'https://www.asbu.edu.tr/' },
  { name: 'Arkın University of Creative Arts and Design', region: 'Northern Cyprus', type: 'Private university', city: 'Kyrenia', website: 'https://www.arucad.edu.tr/' },
  { name: 'Bahçeşehir Cyprus University', region: 'Northern Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://baucyprus.edu.tr/' },
  { name: 'Cyprus American University', region: 'Northern Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://www.au.edu.tr/' },
  { name: 'Cyprus Aydın University', region: 'Northern Cyprus', type: 'Private university', city: 'Famagusta', website: 'https://www.cau.edu.tr/' },
  { name: 'Cyprus Health and Social Sciences University', region: 'Northern Cyprus', type: 'Private university', city: 'Güzelyurt', website: 'https://kstu.edu.tr/' },
  { name: 'Cyprus International University', region: 'Northern Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://www.ciu.edu.tr/' },
  { name: 'Eastern Mediterranean University', region: 'Northern Cyprus', type: 'Public university', city: 'Famagusta', website: 'https://www.emu.edu.tr/' },
  { name: 'European Leadership University', region: 'Northern Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://elu.edu.tr/' },
  { name: 'European University of Lefke', region: 'Northern Cyprus', type: 'Private university', city: 'Lefke', website: 'https://www.eul.edu.tr/' },
  { name: 'Girne American University', region: 'Northern Cyprus', type: 'Private university', city: 'Kyrenia', website: 'https://www.gau.edu.tr/' },
  { name: 'International Alasia University', region: 'Northern Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://www.iau.edu.tr/' },
  { name: 'İstanbul Technical University – TRNC Campus', region: 'Northern Cyprus', type: 'University campus', city: 'Famagusta', website: 'https://www.itu.edu.tr/' },
  { name: 'Middle East Technical University – Northern Cyprus Campus', region: 'Northern Cyprus', type: 'University campus', city: 'Güzelyurt', website: 'https://ncc.metu.edu.tr/' },
  { name: 'Near East University', region: 'Northern Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://neu.edu.tr/' },
  { name: 'Rauf Denktaş University', region: 'Northern Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://rdu.edu.tr/' },
  { name: 'University of Kyrenia', region: 'Northern Cyprus', type: 'Private university', city: 'Kyrenia', website: 'https://kyrenia.edu.tr/' },
];

export const republicUniversities: CyprusInstitution[] = [
  { name: 'University of Cyprus', region: 'Republic of Cyprus', type: 'Public university', city: 'Nicosia', website: 'https://www.ucy.ac.cy/' },
  { name: 'Cyprus University of Technology', region: 'Republic of Cyprus', type: 'Public university', city: 'Limassol', website: 'https://www.cut.ac.cy/' },
  { name: 'Open University of Cyprus', region: 'Republic of Cyprus', type: 'Public university', city: 'Nicosia', website: 'https://www.ouc.ac.cy/' },
  { name: 'Frederick University', region: 'Republic of Cyprus', type: 'Private university', city: 'Nicosia / Limassol', website: 'https://www.frederick.ac.cy/' },
  { name: 'European University Cyprus', region: 'Republic of Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://euc.ac.cy/' },
  { name: 'University of Nicosia', region: 'Republic of Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://www.unic.ac.cy/' },
  { name: 'Neapolis University Pafos', region: 'Republic of Cyprus', type: 'Private university', city: 'Paphos', website: 'https://www.nup.ac.cy/' },
  { name: 'UCLan Cyprus', region: 'Republic of Cyprus', type: 'Private university', city: 'Pyla', website: 'https://www.uclancyprus.ac.cy/' },
  { name: 'Philips University', region: 'Republic of Cyprus', type: 'Private university', city: 'Nicosia', website: 'https://www.philipsuni.ac.cy/' },
  { name: 'American University of Cyprus', region: 'Republic of Cyprus', type: 'Private university', city: 'Larnaca', website: 'https://www.aucy.ac.cy/' },
  { name: 'University of Limassol', region: 'Republic of Cyprus', type: 'Private university', city: 'Limassol', website: 'https://www.uol.ac.cy/' },
  { name: 'American University of Beirut – Mediterraneo', region: 'Republic of Cyprus', type: 'Private university', city: 'Paphos', website: 'https://www.aubmed.ac.cy/' },
];

export const republicColleges: CyprusInstitution[] = [
  { name: 'A. C. American College', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.ac.ac.cy/' },
  { name: 'ACC Akademia College', region: 'Republic of Cyprus', type: 'Private college', city: 'Deryneia', website: 'https://www.akc.ac.cy/' },
  { name: 'Aigaia School of Art and Design', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.aigaia.com.cy/' },
  { name: 'Alexander College', region: 'Republic of Cyprus', type: 'Private college', city: 'Larnaca / Paphos', website: 'https://alexander.ac.cy/' },
  { name: 'ARTE Music Academy', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.artemusic.org/' },
  { name: 'Atlantis College', region: 'Republic of Cyprus', type: 'Private college', city: 'Liopetri', website: 'https://www.atlantiscollege.com/' },
  { name: 'C.D.A. College', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia / Limassol / Larnaca / Paphos', website: 'https://www.cdacollege.ac.cy/' },
  { name: 'Casa College', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.casacollege.com/' },
  { name: 'CBS – College of Business Studies', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.cbscy.ac.cy/' },
  { name: 'Church of Cyprus – School of Theology', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.theo.ac.cy/' },
  { name: 'CIM – Cyprus Business School', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia / Limassol', website: 'https://cim.ac.cy/', representative: true, note: 'Official SIGNUP Representative' },
  { name: 'City Unity College', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://cityu.ac.cy/' },
  { name: 'College of Tourism and Hotel Management', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.cothm.ac.cy/' },
  { name: 'CTL Eurocollege', region: 'Republic of Cyprus', type: 'Private college', city: 'Limassol', website: 'https://www.eurocollege.ac.cy/' },
  { name: 'Cyprus College', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia / Limassol', website: 'https://www.cycollege.ac.cy/' },
  { name: 'European Institute of Management and Finance', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.eimf.eu/' },
  { name: 'Frederick Institute of Technology', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia / Limassol', website: 'https://www.fit.ac.cy/' },
  { name: 'Freshart College', region: 'Republic of Cyprus', type: 'Private college', city: 'Paphos', website: 'https://www.freshart.ac.cy/' },
  { name: 'Global College', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://courses.globalcollege.ac.cy/' },
  { name: 'Institute of Professional Studies at UCLan Cyprus', region: 'Republic of Cyprus', type: 'Private college', city: 'Pyla', website: 'https://www.uclancyprusips.ac.cy/' },
  { name: 'Intercollege', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.intercollege.ac.cy/' },
  { name: 'InterNapa College', region: 'Republic of Cyprus', type: 'Private college', city: 'Sotira', website: 'https://www.internapa.ac.cy/' },
  { name: 'KES College', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.kescollege.ac.cy/' },
  { name: 'Larnaca College', region: 'Republic of Cyprus', type: 'Private college', city: 'Larnaca', website: 'https://www.larnacacollege.ac.cy/' },
  { name: 'Ledra College', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.ledra.ac.cy/' },
  { name: 'Mesoyios College', region: 'Republic of Cyprus', type: 'Private college', city: 'Limassol', website: 'https://www.mesoyios.ac.cy/' },
  { name: 'P.A. College', region: 'Republic of Cyprus', type: 'Private college', city: 'Larnaca', website: 'https://www.pacollege.ac.cy/' },
  { name: 'Susini College', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.susini.ac.cy/' },
  { name: 'The Cyprus Academy of Art', region: 'Republic of Cyprus', type: 'Private college', city: 'Limassol', website: 'https://www.caa.ac.cy/' },
  { name: 'The Cyprus Institute', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.cyi.ac.cy/' },
  { name: 'The Cyprus Institute of Neurology and Genetics', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.cing.ac.cy/education' },
  { name: 'The Limassol College', region: 'Republic of Cyprus', type: 'Private college', city: 'Limassol', website: 'https://www.tlc.ac.cy/' },
  { name: 'The Philips College', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://philips.ac.cy/' },
  { name: 'Vladimiros Kafkaridis School of Drama', region: 'Republic of Cyprus', type: 'Private college', city: 'Nicosia', website: 'https://www.satirikotheatro.com/' },
];

export const bookingUrl = 'https://calendar.app.google/F7hTV4pDoSTQc7HAA';
export const assessmentUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSdztqVePZbaawroXkcdmenkhKTgHBF3rCSoECSdcf24Y7i_fQ/viewform';
// Contact locations do not imply a physical office. Add verified addresses and hours before publishing office claims.
const districts = ['Dhaka', 'Chattogram', 'Sylhet', 'Moulvibazar', 'Mymensingh', 'Kishoreganj', 'Rajshahi', 'Cumilla', 'Rangpur'];
const locationContacts = [
  { name: 'Cyprus', slug: 'cyprus', group: 'International', phone: '+8801604194086', intro: 'Planning your next step towards studying in Cyprus? Contact SIGNUP to discuss your academic background, course options and application preparation.', focus: 'Begin with your intended course and intake. Our team can help you identify which admission, English-language and document requirements need confirmation with your chosen institution.', guide: '/destinations/cyprus/', guideLabel: 'Explore studying in Cyprus' },
  { name: 'Australia', slug: 'australia', group: 'International', phone: '+61414310417', intro: 'Connect with SIGNUP through our Australia contact for an initial conversation about your study plans and the support you need.', focus: 'Share whether you are exploring a new course or contacting us about an existing application. We will clarify the scope of our education support and the appropriate next steps for your enquiry.', guide: '/destinations/australia/', guideLabel: 'Explore studying in Australia' },
  ...districts.map(name => ({ name, slug: name.toLowerCase(), group: 'Bangladesh', phone: '+8801604194086', intro: `Students in ${name} can connect with SIGNUP for study-abroad planning, admission guidance and student visa document preparation. Start online or by phone.`, focus: `You can start your enquiry from ${name} without travelling for the first discussion. Share your qualifications, preferred destination and budget so our team can understand your plans before recommending next steps.`, guide: '/destinations/', guideLabel: 'Compare study destinations' })),
].map(location => ({ ...location, email: `${location.slug}@signupvisa.com` }));

// Only publish physical-office details already confirmed on the Contact page.
const moulvibazarOffice = {
  streetAddress: '2nd Floor, TC Market, Chandnighat Road',
  locality: 'Moulvibazar',
  postalCode: '3200',
  country: 'BD',
  directionsUrl: 'https://share.google/BfsUTuEqD5sWlLu8J',
};
const descriptions: Record<string, string> = {
  dhaka: 'Explore study options from Dhaka with SIGNUP. Discuss course choices, admission documents and student visa preparation through an online consultation.',
  chattogram: 'Planning to study abroad from Chattogram? Contact SIGNUP online for academic profile guidance, admission preparation and a discussion of your study budget.',
  sylhet: 'Connect with SIGNUP from Sylhet to compare study destinations, discuss your qualifications and prepare your admission application. Book an online consultation.',
  moulvibazar: 'Visit SIGNUP in Moulvibazar for study-abroad planning, admission guidance and student visa preparation. Contact our team or book a consultation.',
  mymensingh: 'Students in Mymensingh can discuss study-abroad plans with SIGNUP online. Get guidance on course selection, academic documents and application next steps.',
  kishoreganj: 'Start your study-abroad enquiry from Kishoreganj with SIGNUP. Share your student profile online and discuss admission requirements and preparation.',
  rajshahi: 'Discuss your study-abroad goals from Rajshahi with SIGNUP. Explore suitable courses, plan your budget and understand admission preparation through online support.',
  cumilla: 'Contact SIGNUP from Cumilla for study-abroad guidance. Review your qualifications, preferred intake and application documents in an online consultation.',
  rangpur: 'Plan your study-abroad next step from Rangpur with SIGNUP. Submit your profile online and discuss destination choices, admission and student visa preparation.',
  cyprus: 'Reach SIGNUP’s Cyprus contact for study and admission enquiries. Discuss your intended programme and intake, or explore our Cyprus guide for Bangladeshi students.',
  australia: 'Reach SIGNUP’s Australia contact by phone, WhatsApp or email for education enquiries. Discuss your study plans or book a meeting with our team.',
};
export const locations = locationContacts.map(location => {
  const office = location.slug === 'moulvibazar' ? moulvibazarOffice : null;
  const international = location.group === 'International';
  return {
    ...location,
    office,
    seoTitle: international ? `${location.name} Contact` : office ? 'Study Abroad Consultancy in Moulvibazar' : `Study Abroad Guidance for ${location.name}`,
    seoDescription: descriptions[location.slug],
    heading: international ? 'Connect with SIGNUP' : office ? 'Study abroad consultancy' : 'Study abroad guidance',
    headingLocation: international ? (location.slug === 'cyprus' ? 'Cyprus study & admission enquiries' : 'Australia education enquiries') : office ? 'in Moulvibazar' : `for students in ${location.name}`,
    intro: office
      ? 'Meet SIGNUP Visa & Migration in Moulvibazar to discuss study destinations, admission preparation and your student visa documents. Our office is at 2nd Floor, TC Market, Chandnighat Road.'
      : international ? location.intro : `Planning to study abroad from ${location.name}? Speak with SIGNUP online about your qualifications, preferred course, budget and application preparation. Start with a profile assessment or book a meeting.`,
    supportHeading: office ? 'Visit our Moulvibazar office' : international ? `Your ${location.name} enquiry` : `Online support for ${location.name} students`,
    supportText: office
      ? 'Bring your academic certificates and transcripts, English test results if available, and a shortlist of courses or destinations. Contact us before visiting to arrange your consultation; office hours are confirmed when you book.'
      : international ? location.focus : `Your first discussion can take place online while you are in ${location.name}. Send your profile through the assessment form, use the calendar to select an available meeting, or contact ${location.email}. There is no confirmed walk-in office listed for this district.`,
    visitAnswer: office
      ? 'Yes. Our published office address is 2nd Floor, TC Market, Chandnighat Road, Moulvibazar 3200. Contact the team before travelling to arrange your consultation and confirm availability.'
      : 'This page provides a contact route, not a confirmed walk-in office. Start online or by phone. If you need an in-person discussion, contact the team to confirm the available meeting arrangements before travelling.',
  };
});
export type Location = typeof locations[number];

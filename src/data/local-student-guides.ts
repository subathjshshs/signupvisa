// Tailored content only for these three locations. Office details remain in locations.ts.
export interface LocalStudentGuide {
  title: string; description: string; intro: string; bangla: string;
  supportHeading: string; supportText: string; planHeading: string;
  steps: { title: string; text: string }[];
  prepare: string[]; question: string; answer: string;
  faqs: { q: string; a: string }[];
}
export const localStudentGuides: Partial<Record<string, LocalStudentGuide>> = {
  kishoreganj: {
    title: 'Study Abroad Consultancy for Kishoreganj Students',
    description: 'Study abroad from Kishoreganj with SIGNUP’s online guidance. Discuss qualifications, IELTS plans, costs and admissions. Start with a free profile assessment.',
    intro: 'Your study-abroad plan can start from Kishoreganj. SIGNUP helps you discuss course choices, English requirements and a realistic budget online, before you decide where to apply.',
    bangla: 'কিশোরগঞ্জ থেকেই শুরু করুন। আপনার পড়াশোনা, পছন্দের বিষয় ও বাজেট জানিয়ে প্রথমে নিজের জন্য উপযুক্ত পথটি বুঝে নিন।',
    supportHeading: 'Start from home. Know what comes next.',
    supportText: 'Use our Kishoreganj contact for an online first discussion. You do not need to travel for your initial profile assessment. If you later need an in-person appointment, ask us to confirm the location before travelling; this page does not list a walk-in Kishoreganj branch.',
    planHeading: 'A practical first plan from Kishoreganj',
    steps: [
      { title: 'Start with the results you have', text: 'Share your latest qualification, grades and completion year. If you have only completed SSC, ask which further qualification or pathway is needed before choosing an overseas course.' },
      { title: 'Plan English preparation around a course', text: 'Tell us whether you are preparing for IELTS or PTE, have a result, or have not booked a test. Check the chosen programme’s accepted tests and scores before paying for a test or application.' },
      { title: 'Check the cost before planning travel', text: 'Discuss tuition, living expenses, document costs and application charges together. Use the first online conversation to decide what information you still need.' },
    ],
    prepare: ['Latest academic result and completion year', 'English test result or preparation stage', 'Preferred subject, destination and approximate budget'],
    question: 'Do I need to travel to Dhaka to start?',
    answer: 'No. Your initial SIGNUP profile assessment and consultation can start online from Kishoreganj. Later institution, document or visa procedures may require attendance elsewhere; confirm these for your chosen route.',
    faqs: [
      { q: 'Can I contact SIGNUP before taking IELTS or PTE?', a: 'Yes, you can discuss your study plans before a test. Tell us your current preparation stage. A consultation does not replace the English evidence required by an institution or visa authority.' },
      { q: 'Can I explore overseas study after SSC?', a: 'Share your SSC results and intended subject first. Entry depends on the country, institution and qualification. Further study or a recognised pathway may be needed; do not assume SSC alone provides direct bachelor’s entry.' },
      { q: 'What should I send for the first assessment?', a: 'Start with your education level, grades, completion year, English preparation, preferred course and budget through our profile form. Wait for specific instructions before sending original documents or sensitive financial records.' },
    ],
  },
  mymensingh: {
    title: 'Study Abroad Consultancy for Mymensingh Students',
    description: 'Plan study abroad from Mymensingh with SIGNUP. Compare courses against your results, English level and budget, with online admission and document guidance.',
    intro: 'Choose your next course with a clearer understanding of your options. SIGNUP supports students in Mymensingh online with study planning, admission preparation and student visa document guidance.',
    bangla: 'ময়মনসিংহের শিক্ষার্থীদের জন্য অনলাইনে উচ্চশিক্ষার দিকনির্দেশনা। ফলাফল, বিষয় ও বাজেট মিলিয়ে পরবর্তী সিদ্ধান্ত নিন।',
    supportHeading: 'Choose a course that fits your education.',
    supportText: 'Whether you have finished HSC or are planning after a degree, start with your academic background and subject interests. Our Mymensingh contact connects you with SIGNUP online. Confirm any in-person meeting separately; no walk-in Mymensingh office is listed here.',
    planHeading: 'Build your shortlist from Mymensingh',
    steps: [
      { title: 'Match your qualification to the next level', text: 'After HSC, discuss undergraduate entry and subject prerequisites. For a master’s, bring your degree subject, transcript and career direction to the conversation.' },
      { title: 'Compare the course, not just the country', text: 'Look at modules, entry requirements, duration and the total cost. Ask why a course is suitable for your previous studies and what preparation you still need.' },
      { title: 'Choose an intake you can prepare for', text: 'Work backwards from the institution’s application deadline. Allow for English testing, documents and the relevant visa process before choosing your target intake.' },
    ],
    prepare: ['SSC/HSC results or degree transcript details', 'Preferred course and reason for choosing it', 'English result, intended intake and funding plan'],
    question: 'Can I discuss both bachelor’s and master’s options?',
    answer: 'Yes. SIGNUP can help you explore the appropriate level based on your completed qualifications. The institution decides academic eligibility, including subject requirements and qualification recognition.',
    faqs: [
      { q: 'Can I apply to a different subject after my degree?', a: 'Some programmes accept applicants from different academic backgrounds; others require specific subjects or experience. Share the course name and your transcript so the institution’s published entry requirements can be checked.' },
      { q: 'Will a study gap stop me from applying?', a: 'A gap needs to be assessed in context. Prepare a truthful timeline of education, work or other activities. Acceptance varies by institution and route; no general gap rule guarantees admission or a visa.' },
      { q: 'Can I start while my final result is pending?', a: 'You can begin planning with your available results and expected completion date. Whether an application or conditional offer is possible depends on the institution, course and intake.' },
    ],
  },
  moulvibazar: {
    title: 'Study Abroad Consultancy in Moulvibazar',
    description: 'Meet SIGNUP at TC Market, Chandnighat Road, Moulvibazar. Discuss courses, study costs and admission documents, or start with a free online profile assessment.',
    intro: 'Discuss your study-abroad plans with SIGNUP in Moulvibazar. Visit our TC Market office by appointment or start online to explore course choices, costs and the preparation your application needs.',
    bangla: 'মৌলভীবাজারে সরাসরি বা অনলাইনে আপনার উচ্চশিক্ষার পরিকল্পনা নিয়ে আলোচনা করুন। সিদ্ধান্তের আগে কোর্স, খরচ ও প্রয়োজনীয় কাগজপত্র বুঝে নিন।',
    supportHeading: 'A local place to ask the important questions.',
    supportText: 'Our office is at 2nd Floor, TC Market, Chandnighat Road, Moulvibazar 3200. Contact us to arrange a visit and confirm availability. If you want a parent or guardian involved, mention this when booking so you can discuss the study plan together.',
    planHeading: 'Make your Moulvibazar consultation useful',
    steps: [
      { title: 'Bring your goals and academic results', text: 'Take copies of your results, any English test score and the courses you are considering. Keep your originals with you unless there is a clear, agreed reason to provide them.' },
      { title: 'Compare the full financial commitment', text: 'Ask about tuition deposits, living costs, document expenses and any service fees. Check who receives each payment, what is due before a decision, and which written refund conditions apply.' },
      { title: 'Leave with your next questions answered', text: 'Clarify course suitability, remaining documents and the institution’s deadlines. Request written confirmation of the services and charges before choosing to proceed.' },
    ],
    prepare: ['Copies of academic certificates and transcripts', 'English test results, if available', 'Course interests, budget and questions from your family'],
    question: 'Where is SIGNUP’s Moulvibazar office?',
    answer: 'SIGNUP Visa & Migration is at 2nd Floor, TC Market, Chandnighat Road, Moulvibazar 3200, Bangladesh. Call +8801604194086 before travelling to arrange your consultation and confirm availability.',
    faqs: [
      { q: 'Can I discuss costs with a parent or guardian?', a: 'Tell us when booking if you would like a parent or guardian involved. Prepare your budget questions together, including tuition, living costs, payment stages and any service charges.' },
      { q: 'Can I start online instead of visiting the office?', a: 'Yes. Use the free profile assessment form or book an online meeting. You can discuss your academic background and goals first, then arrange a visit if needed.' },
      { q: 'Does a free assessment mean the full application is free?', a: 'No. The initial profile assessment is free. Ask for a written breakdown of any later SIGNUP service fees, institution charges and other application costs before proceeding.' },
    ],
  },
};

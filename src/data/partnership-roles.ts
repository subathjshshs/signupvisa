/**
 * Single source of truth for the seven existing partnership form values.
 * Values MUST match the current /api/partnership payload / downstream reporting.
 * Labels and helper copy may be refined without changing the stored category values.
 */
export const partnershipRoles = [
  {
    value: 'University / College',
    audience: 'UNIVERSITIES & COLLEGES',
    title: 'University / College',
    summary: 'Build institutional recruitment and admissions relationships.',
    role: 'Discuss student recruitment, admission coordination, student referrals, events, or authorised representation through SIGNUP.',
    benefit: 'Reach suitable prospective students and coordinate applications through an agreed institutional partnership.',
    example: 'A college or authorised representative seeking student recruitment support in Bangladesh.',
    note: 'Institutional representation and commercial terms require verification and written approval.'
  },
  {
    value: 'Education Agency',
    audience: 'EDUCATION CONSULTANCIES',
    title: 'Education Agency',
    summary: 'Refer students or collaborate on supported study destinations.',
    role: 'Introduce eligible student applicants, coordinate applications, or explore sub-agent cooperation where the relevant institution permits it.',
    benefit: 'A defined contact point for admission coordination and referral or recruitment terms where agreed.',
    example: 'An agency with students interested in programmes outside its existing institutional network.',
    note: 'Sub-agent relationships are not automatic and depend on institutional authorisation and agreement.'
  },
  {
    value: 'Referral / Marketing Partner',
    audience: 'UNIVERSITY STUDENTS & INDIVIDUALS',
    title: 'Referral / Marketing Partner',
    summary: 'University students, campus contacts and individuals can refer applicants.',
    role: 'Introduce classmates, friends, alumni or other interested prospective students to SIGNUP through an agreed referral process.',
    benefit: 'Discuss commission for qualifying successful referrals. Students planning their own overseas education may also request standard SIGNUP profile guidance.',
    example: 'A university student referring classmates who are considering studying abroad.',
    note: 'Referrals must be genuine and consent-based. Commission is subject to written terms and qualifying outcomes.'
  },
  {
    value: 'Language Centre',
    audience: 'IELTS, PTE & ENGLISH CENTRES',
    title: 'Language Centre',
    summary: 'Connect language learners with suitable study pathways.',
    role: 'Refer IELTS, PTE or English-language learners interested in studying overseas; explore information sessions and student guidance collaboration.',
    benefit: 'Offer learners a clearer path from English preparation to admissions assessment, with referral terms where agreed.',
    example: 'A coaching centre whose students are preparing for international university applications.',
    note: 'Academic advice, referrals and commission terms must be agreed before partnership activities.'
  },
  {
    value: 'Teacher / IELTS / PTE Instructor',
    audience: 'EDUCATORS & INSTRUCTORS',
    title: 'Teacher / IELTS / PTE Instructor',
    summary: 'Help interested students progress from preparation to applications.',
    role: 'Refer eligible learners from your classes or professional network who want to explore international education.',
    benefit: 'Discuss commission for qualifying enrolled students and access to a dedicated referral communication process.',
    example: 'An IELTS instructor referring a learner who is ready for university admission guidance.',
    note: 'You do not need to represent an institution to enquire. Commission follows the agreed partner terms.'
  },
  {
    value: 'Corporate / Institutional',
    audience: 'ORGANISATIONS & INSTITUTIONS',
    title: 'Corporate / Institutional',
    summary: 'Collaborate on education programmes, events and outreach.',
    role: 'Explore seminars, student information events, education initiatives and other professional collaborations relevant to study abroad.',
    benefit: 'Develop a structured collaboration with clear responsibilities, communication and approved activities.',
    example: 'An educational organisation seeking to co-host a student information session.',
    note: 'The scope, representation and any commercial arrangements are agreed case by case.'
  },
  {
    value: 'Other',
    audience: 'REGIONAL, VISA & OTHER PARTNERS',
    title: 'Other',
    summary: 'Have another relevant way to work together? Tell us.',
    role: 'Regional community partners, visa professionals and other legitimate education-linked collaborators can explain their proposed role.',
    benefit: 'Our partnership team can review the idea and discuss whether an appropriate arrangement is possible.',
    example: 'A regional coordinator or immigration professional proposing a relevant student-support collaboration.',
    note: 'Please describe your role in the form; not every proposal will be suitable.'
  }
] as const;

export type PartnershipRoleValue = (typeof partnershipRoles)[number]['value'];

import { DESTINATION_IMAGES } from '../lib/images';

export interface Destination {
  slug: string;
  name: string;
  flag: string;
  summary: string;
  description: string;
  imageUrl: string;
}

export const destinations: Destination[] = [
  {
    slug: 'australia',
    name: 'Australia',
    flag: '🇦🇺',
    summary: 'A study-abroad destination with university, vocational and English-language study options.',
    description:
      'Plan your Australian study journey around your academic background, preferred course and institution, then prepare for admission and the Student visa pathway with clear, organised guidance.',
    imageUrl: DESTINATION_IMAGES.australia,
  },
  {
    slug: 'malaysia',
    name: 'Malaysia',
    flag: '🇲🇾',
    summary: 'A Southeast Asian study destination with public and private higher-education institutions and a structured international student process.',
    description:
      'Plan your Malaysia study journey around your academic background, chosen programme and institution, then prepare the Student Pass process through the institution and Education Malaysia Global Services (EMGS).',
    imageUrl: DESTINATION_IMAGES.malaysia,
  },
  {
    slug: 'japan',
    name: 'Japan',
    flag: '🇯🇵',
    summary: 'A structured study destination with universities, graduate schools, Japanese-language institutes and English-taught degree options.',
    description:
      'Plan your Japan study journey around your academic background, programme language, institution and intake, then prepare the applicable admission, Certificate of Eligibility and student visa steps.',
    imageUrl: DESTINATION_IMAGES.japan,
  },
  {
    slug: 'cyprus',
    name: 'Cyprus',
    flag: '🇨🇾',
    summary: 'A Mediterranean study destination with public and private universities and other higher-education pathways.',
    description:
      'Plan your Cyprus study journey around your academic background, chosen programme and institution, then prepare for the applicable entry permit and residence process for third-country students.',
    imageUrl: DESTINATION_IMAGES.cyprus,
  },
  {
    slug: 'south-korea',
    name: 'South Korea',
    flag: '🇰🇷',
    summary: 'A study destination with universities, graduate schools, Korean-language routes and English-taught programmes for international students.',
    description:
      'Plan your South Korea study journey around your academic background, programme language and institution, then prepare for admission and the applicable D-2 or D-4 visa pathway.',
    imageUrl: DESTINATION_IMAGES['south-korea'],
  },
  {
    slug: 'uk',
    name: 'United Kingdom',
    flag: '🇬🇧',
    summary: 'A major study-abroad destination with degree-level and other eligible study routes across the UK.',
    description:
      'Plan your UK study journey around your academic background, chosen course and licensed student sponsor, then prepare for admission, your CAS and the Student visa application with clear, organised guidance.',
    imageUrl: DESTINATION_IMAGES.uk,
  },
  {
    slug: 'united-states',
    name: 'United States',
    flag: '🇺🇸',
    summary: 'A study-abroad destination with academic and vocational study options for international students.',
    description:
      'Plan your U.S. study journey around your academic background and chosen program, then prepare for admission to a SEVP-approved school, SEVIS and Form I-20 requirements, and the F or M student visa application with clear, organised guidance.',
    imageUrl: DESTINATION_IMAGES['united-states'],
  },
  {
    slug: 'canada',
    name: 'Canada',
    flag: '🇨🇦',
    summary: 'A study-abroad destination with universities, colleges and other designated learning institutions for international students.',
    description:
      'Plan your Canadian study journey around your academic background, chosen program and designated learning institution, then prepare for admission and the study permit process, including the applicable attestation and financial requirements.',
    imageUrl: DESTINATION_IMAGES.canada,
  },
  {
    slug: 'europe',
    name: 'Europe',
    flag: '🇪🇺',
    summary: 'A broad study-abroad region with different higher-education systems and study routes across European countries.',
    description:
      'Plan your European study journey by first choosing the country, programme and institution that fit your goals, then prepare for admission and the applicable national student visa or residence-permit process. Requirements vary by country, so official national guidance should be checked for your chosen destination.',
    imageUrl: DESTINATION_IMAGES.europe,
  },
];

export function getDestination(slug: string): Destination | undefined {
  return destinations.find((destination) => destination.slug === slug);
}

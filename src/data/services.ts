import { SERVICE_IMAGES } from '../lib/images';

export interface Service {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  imageUrl: string;
  icon: string;
}

export const services: Service[] = [
  {
    slug: 'academic-profile-guidance',
    name: 'Academic & Profile Guidance',
    tagline: 'Start with a study plan that fits your profile.',
    description:
      'Guidance to understand your academic background, study goals, course direction and destination options before you begin an application.',
    imageUrl: '/images/services/academic-profile-guidance/academic-profile-guidance.webp',
    icon: '🎯',
  },
  {
    slug: 'university-admission',
    name: 'University Admission',
    tagline: 'Prepare your application with a clearer direction.',
    description:
      'Support with course and institution selection, application preparation, supporting documents, offer-letter steps and scholarship or SOP guidance.',
    imageUrl: '/images/services/university-admission/university-admission.webp',
    icon: '🎓',
  },
  {
    slug: 'student-visa',
    name: 'Student Visa',
    tagline: 'Plan your study journey with structured guidance.',
    description:
      'Guidance across course and institution selection, application preparation, documentation and student visa processing.',
    imageUrl: SERVICE_IMAGES['student-visa'],
    icon: '🛂',
  },
  {
    slug: 'pre-departure-student-support',
    name: 'Pre-Departure & Student Support',
    tagline: 'Prepare for the move beyond your application.',
    description:
      'Practical guidance for pre-departure preparation, accommodation, insurance, flight planning and getting ready for your new study destination.',
    imageUrl: '/images/services/pre-departure-student-support/pre-departure-student-support.webp',
    icon: '✈️',
  },
];

export function getService(slug: string): Service | undefined {
  return services.find((service) => service.slug === slug);
}

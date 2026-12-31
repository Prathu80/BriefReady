import type { ProjectType } from './types.ts';

export const SAMPLES: { title: string; type: ProjectType; request: string }[] = [
  { title: 'Modern website', type: 'website', request: 'Build a modern website quickly.' },
  { title: 'Bakery website', type: 'website', request: 'Need a 5-page site for our bakery by 15 January. Maybe online ordering later. Keep it to one page if that’s cheaper. We will send the logo and photos next week.' },
  { title: 'Coaching class app', type: 'mobile', request: 'We want an Android app for our coaching class. Students should see attendance and teachers must log in. No payments. Budget is ₹40,000 and we need it in 6 weeks. It should work offline if possible.' },
  { title: 'Clothing store', type: 'ecommerce', request: 'We want to sell kurtis online with a cart and UPI payments. Maybe cash on delivery later. Product photos are ready. Launch before Diwali if possible.' },
  { title: 'Inventory software', type: 'general', request: 'Need software to track stock in our warehouse. Staff should add items and the manager gets a weekly report. It must run on our old Windows computers.' },
];

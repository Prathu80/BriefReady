import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approve } from '../src/lib/brief.ts';
import { compare, createBaseline } from '../src/lib/scope.ts';

const run = (approved: string, updated: string) => compare(createBaseline(approve({ id: 'p', name: 'P', type: 'website', createdAt: '', request: '',
  items: [{ id: '1', category: 'features', slot: null, status: 'confirmed', text: approved, quote: approved }] }, 'C')), updated, [], 'demo')[0];
const SIGN = 'Users should be able to sign in', PAY = 'Customers can pay online', METHODS = 'Customers can pay by card and UPI';
const CASES: [string, string, string][] = [
  [SIGN, 'Customers must be able to log into their accounts', 'reworded'], [SIGN, 'Members can login', 'reworded'], [SIGN, 'Visitors need to authenticate', 'reworded'],
  [SIGN, 'Users should be able to sign in', 'repeated'], [SIGN, 'Users can sign in with Google', 'expanded'], [SIGN, 'Guests can order without login', 'contradiction'],
  [SIGN, 'Remove the login', 'removed'], [SIGN, 'Add a search bar', 'new'],
  [PAY, 'Customers can pay using credit cards and UPI', 'expanded'], [PAY, 'Online payment is needed', 'reworded'], [PAY, 'Shoppers need a checkout', 'modified|expanded|reworded'],
  [PAY, 'We no longer need online payment', 'removed'],
  [METHODS, 'Customers can pay by UPI only', 'reduced'], [METHODS, 'Remove UPI payment', 'reduced'], [METHODS, 'Customers can pay by wallet instead of card', 'modified'],
  ['Photo gallery', 'We want image galleries', 'reworded'], ['Photo gallery', 'A picture gallery please', 'repeated|reworded'], ['Photo gallery', 'The gallery should show videos', 'expanded'],
  ['Contact form', 'An enquiry form is needed', 'reworded'], ['Contact form', 'Contact forms', 'repeated'],
  ['Show our favourite colours', 'Show our favorite colors', 'repeated|reworded'], ['Organise the product catalogue', 'Organize the product catalogue', 'repeated|reworded'],
  ['Customer testimonials', 'Customer testimonals', 'repeated|reworded'], ['Appointment booking', 'Bookings for appointments', 'repeated|reworded'],
  ['Product catalogue', 'Product catalogue with filters', 'expanded'], ['Product catalogue', 'Add delivery tracking', 'new'], ['Student list', 'Add a student login', 'new'],
  ['Email notifications', 'Email alerts', 'reworded'], ['Email notifications', 'Email and SMS alerts', 'expanded'], ['Admin panel', 'An admin dashboard', 'reworded'],
  ['The gallery is public', 'The gallery must be private', 'contradiction'], ['The course is free', 'The course is paid', 'contradiction'],
  ['Sign up is optional', 'Sign up is mandatory', 'contradiction'], ['No blog', 'Add a news section', 'contradiction'], ['Android app', 'A mobile application', 'reworded'],
];
for (const [a, b, want] of CASES) test(`${a} -> ${b}`, () => {
  const c = run(a, b);
  assert.ok(c && want.split('|').includes(c.type), `${c?.type}: ${c?.reason} ${c?.difference}`);
});

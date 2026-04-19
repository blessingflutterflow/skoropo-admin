/**
 * Run this ONCE from the admin folder to seed the 4 service documents.
 * Usage: node scripts/seed-services.mjs
 *
 * Requires: npm install firebase-admin (run in admin/ folder)
 * Also needs a Firebase service account key at admin/scripts/service-account.json
 */

import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const sa = JSON.parse(readFileSync(join(__dirname, 'service-account.json'), 'utf8'));

initializeApp({ credential: cert(sa) });
const db = getFirestore();

const SERVICES = [
  {
    id:   'laundry',
    name: 'Laundry',
    slug: 'laundry',
    icon: 'tshirt',
    isActive:        true,
    commissionRate:  0.20,
    callOutFee:      30,
    steps: [
      {
        id: 'bag_size', title: 'How much laundry?',
        type: 'single_select', required: true,
        options: [
          { id: 'small',  label: '1–2 bags',  description: 'A few items, quick wash',       price: 80  },
          { id: 'medium', label: '3–4 bags',  description: 'Regular weekly laundry',        price: 130 },
          { id: 'large',  label: '5+ bags',   description: 'Big load, family wash or more', price: 180 },
        ],
      },
      {
        id: 'specials', title: 'Any special items?',
        type: 'multi_select', required: false,
        options: [
          { id: 'delicates', label: 'Delicates',       description: 'Gentle cycle',     price: 20 },
          { id: 'whites',    label: 'Whites',           description: 'Separate whites',  price: 15 },
          { id: 'duvets',    label: 'Duvets/Blankets',  description: 'Large items',      price: 35 },
          { id: 'baby',      label: 'Baby clothes',     description: 'Gentle wash',      price: 20 },
          { id: 'uniform',   label: 'Work uniform',     description: 'Professional care',price: 25 },
        ],
      },
      {
        id: 'ironing', title: 'Add ironing?',
        type: 'toggle', required: false,
        price: 30,
        appliesTo: ['medium', 'large'],
      },
      {
        id: 'schedule', title: 'When do you want it collected?',
        type: 'schedule', required: true,
        options: [
          { id: 'today',    label: 'Today',    price: 0 },
          { id: 'tomorrow', label: 'Tomorrow', price: 0 },
          { id: 'pick_date',label: 'Pick date',price: 0 },
        ],
      },
    ],
  },
  {
    id:   'barber',
    name: 'Barber',
    slug: 'barber',
    icon: 'scissors',
    isActive:        true,
    commissionRate:  0.20,
    callOutFee:      30,
    steps: [
      {
        id: 'cut_type', title: 'What cut do you want?',
        type: 'single_select', required: true,
        options: [
          { id: 'shape_up', label: 'Shape-Up',   description: 'Clean edges & lines',      price: 80  },
          { id: 'taper',    label: 'Taper/Fade', description: 'Gradual fade, any length', price: 100 },
          { id: 'full_cut', label: 'Full Cut',   description: 'Full style & shape',       price: 120 },
        ],
      },
      {
        id: 'beard', title: 'Beard work?',
        type: 'single_select', required: false,
        options: [
          { id: 'trim',        label: 'Beard Trim',  description: '',price: 30 },
          { id: 'shape',       label: 'Beard Shape', description: '',price: 40 },
          { id: 'clean_shave', label: 'Clean Shave', description: '',price: 50 },
        ],
      },
      {
        id: 'schedule', title: 'When?',
        type: 'schedule', required: true,
        options: [
          { id: 'today',    label: 'Today',    price: 0 },
          { id: 'tomorrow', label: 'Tomorrow', price: 0 },
        ],
      },
    ],
  },
  {
    id:   'car_wash',
    name: 'Car Wash',
    slug: 'car_wash',
    icon: 'car',
    isActive:        false,   // off until admin adds pricing
    commissionRate:  null,
    callOutFee:      null,
    steps: [],
  },
  {
    id:   'cleaning',
    name: 'Cleaning',
    slug: 'cleaning',
    icon: 'broom',
    isActive:        false,   // off until admin adds pricing
    commissionRate:  null,
    callOutFee:      null,
    steps: [],
  },
];

async function seed() {
  for (const svc of SERVICES) {
    const { id, ...data } = svc;
    await db.collection('services').doc(id).set({
      ...data,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    console.log(`✓ Seeded: ${svc.name}`);
  }
  console.log('\n✅ All services seeded successfully.');
}

seed().catch(console.error);

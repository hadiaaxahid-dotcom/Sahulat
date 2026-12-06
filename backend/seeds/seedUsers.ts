import 'dotenv/config';
import { connectMongo } from '../lib/mongodb';
import User from '../models/User';
import Wallet from '../models/Wallet';
import Provider from '../models/Provider';
import Category from '../models/Category';
import Service from '../models/Service';
import Availability from '../models/Availability';
import mongoose from 'mongoose';

async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Seed refuses to run in production');
  await connectMongo();
  const accounts = [
    { name: 'Sahulat Demo Customer', email: 'customer@sahulat.local', password: 'Customer123!', role: 'Customer' as const },
    { name: 'Sahulat Demo Provider', email: 'provider@sahulat.local', password: 'Provider123!', role: 'Provider' as const },
    { name: 'Sahulat Demo Admin', email: 'admin@sahulat.local', password: 'Admin123!', role: 'Admin' as const }
  ];
  for (const account of accounts) {
    let user = await User.findOne({ email: account.email });
    if (!user) user = new User(account);
    user.name = account.name;
    user.email = account.email;
    user.password = account.password;
    user.role = account.role;
    user.emailVerified = true;
    user.isActive = true;
    user.emailVerificationTokenHash = '';
    user.emailVerificationExpires = undefined;
    await user.save();
    await Wallet.updateOne(
      { user: user._id },
      { $setOnInsert: { user: user._id, balance: account.role === 'Customer' ? 10000 : 0 } },
      { upsert: true }
    );
  }
  const providerUser = await User.findOne({ email: 'provider@sahulat.local' });
  if (!providerUser) throw new Error('Seed provider account was not created');
  const categorySpecs = [
    { name: 'Home Cleaning', nameUrdu: 'گھر کی صفائی', icon: 'cleaning' },
    { name: 'Plumbing', nameUrdu: 'پلمبنگ', icon: 'plumbing' },
    { name: 'Electrical Repair', nameUrdu: 'بجلی کی مرمت', icon: 'electrical' },
    { name: 'Appliance Repair', nameUrdu: 'آلات کی مرمت', icon: 'repair' },
    { name: 'Tutoring', nameUrdu: 'ٹیوشن', icon: 'tutoring' },
    { name: 'Bill Assistance', nameUrdu: 'بل کی سہولت', icon: 'bills' },
    { name: 'Health Appointments', nameUrdu: 'صحت کی اپائنٹمنٹس', icon: 'health' }
  ];
  const categories = await Promise.all(categorySpecs.map((item) => Category.findOneAndUpdate(
    { name: item.name },
    { ...item, active: true },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  )));
  const provider = await Provider.findOneAndUpdate(
    { user: providerUser._id },
    {
      user: providerUser._id,
      displayName: providerUser.name,
      bio: 'Synthetic local development provider',
      experience: 2,
      skills: ['Home cleaning', 'Plumbing', 'Electrical repair', 'Appliance repair', 'Tutoring', 'Bill assistance', 'Appointment coordination'],
      serviceCategories: categories.map((item) => item._id),
      startingPrice: 1000,
      location: { area: 'Karachi' },
      verificationStatus: 'Approved'
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const services = [
    { name: 'Standard home cleaning', nameUrdu: 'گھر کی صفائی', description: 'Synthetic demo service for local booking tests.', descriptionUrdu: 'گھر کی صفائی کے لیے مقامی ڈیمو سروس۔', price: 2500, estimatedDurationMinutes: 60, category: categories[0] },
    { name: 'Plumbing repair visit', nameUrdu: 'پلمبنگ کی مرمت', description: 'Synthetic demo plumbing service for local testing.', descriptionUrdu: 'پلمبنگ کی عام مرمت کے لیے مقامی ڈیمو سروس۔', price: 1800, estimatedDurationMinutes: 60, category: categories[1] },
    { name: 'Electrical repair visit', nameUrdu: 'بجلی کی مرمت', description: 'Synthetic demo electrical service for local testing.', descriptionUrdu: 'بجلی کے کام اور مرمت کے لیے مقامی ڈیمو سروس۔', price: 2000, estimatedDurationMinutes: 60, category: categories[2] },
    { name: 'Appliance repair check', nameUrdu: 'آلات کی مرمت', description: 'Synthetic demo appliance check for local testing.', descriptionUrdu: 'گھریلو آلات کی جانچ کے لیے مقامی ڈیمو سروس۔', price: 2300, estimatedDurationMinutes: 60, category: categories[3] },
    { name: 'One-to-one tutoring', nameUrdu: 'انفرادی ٹیوشن', description: 'Synthetic demo tutoring service for local testing.', descriptionUrdu: 'طلبہ کے لیے انفرادی پڑھائی کی مقامی ڈیمو سروس۔', price: 1500, estimatedDurationMinutes: 60, category: categories[4] },
    { name: 'Bill payment guidance', nameUrdu: 'بل کی ادائیگی میں رہنمائی', description: 'Synthetic demo guidance service; no bill payment is processed.', descriptionUrdu: 'بلوں کے بارے میں رہنمائی کی ڈیمو سروس؛ ادائیگی نہیں کی جاتی۔', price: 500, estimatedDurationMinutes: 30, category: categories[5] },
    { name: 'Health appointment coordination', nameUrdu: 'صحت کی اپائنٹمنٹ', description: 'Synthetic demo appointment-coordination service; not medical care.', descriptionUrdu: 'صحت کی اپائنٹمنٹ لینے میں مدد؛ یہ طبی علاج نہیں ہے۔', price: 1000, estimatedDurationMinutes: 30, category: categories[6] }
  ];
  for (const service of services) {
    await Service.findOneAndUpdate(
      { name: service.name, provider: provider._id },
      { ...service, provider: provider._id, location: 'Karachi', active: true },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
  for (let offset = 1; offset <= 14; offset += 1) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + offset);
    date.setUTCHours(0, 0, 0, 0);
    await Availability.findOneAndUpdate(
      { provider: provider._id, date },
      {
        provider: provider._id,
        date,
        slots: [{ start: '10:00', end: '12:00' }, { start: '14:00', end: '16:00' }]
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
  console.log(`Synthetic Sahulat accounts and ${services.length} service listings are ready.`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});

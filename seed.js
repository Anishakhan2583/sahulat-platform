require('dotenv').config();
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('./models/User');
const Service = require('./models/Service');
const Booking = require('./models/Booking');
const Transaction = require('./models/Transaction');
const Notification = require('./models/Notification');

const readCSV = (filePath) => {
  return new Promise((resolve) => {
    if (!fs.existsSync(filePath)) return resolve([]);
    const results = [];
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (data) => results.push(data))
      .on('end', () => resolve(results))
      .on('error', () => resolve([]));
  });
};

const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB for seeding...');

    await Promise.all([
      User.deleteMany(),
      Service.deleteMany(),
      Booking.deleteMany(),
      Transaction.deleteMany(),
      Notification.deleteMany()
    ]);

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('Password@123', salt);

    // 1. Core Demo Accounts
    const admin = await User.create({
      name: 'Sahulat Super Admin',
      email: 'admin@sahulat.pk',
      password: hashedPassword,
      role: 'admin',
      area: 'PECHS'
    });

    const demoProvider = await User.create({
      name: 'Usman Tariq (Verified Tech)',
      email: 'provider@sahulat.pk',
      password: hashedPassword,
      role: 'provider',
      area: 'Gulshan-e-Iqbal',
      walletBalance: 2500,
      providerProfile: {
        category: 'Home Services',
        bio: 'Certified AC, Plumbing & Electrical Specialist.',
        documentUrl: 'https://cloudinary.com',
        verificationStatus: 'verified'
      }
    });

    const pendingProvider = await User.create({
      name: 'Dr. Sana Mir (Pending)',
      email: 'sana@sahulat.pk',
      password: hashedPassword,
      role: 'provider',
      area: 'DHA',
      walletBalance: 0,
      providerProfile: {
        category: 'Health',
        bio: 'Home Nursing & Physiotherapy Care.',
        documentUrl: 'https://cloudinary.com',
        verificationStatus: 'pending'
      }
    });

    const demoCustomer = await User.create({
      name: 'Ayesha Siddiqui',
      email: 'customer@sahulat.pk',
      password: hashedPassword,
      role: 'customer',
      area: 'Gulshan-e-Iqbal',
      walletBalance: 15000
    });

    // 2. Import Starter Pack CSV Data
    const packDir = fs.existsSync(path.join(__dirname, 'Sahulat_Data_Pack/clean'))
      ? path.join(__dirname, 'Sahulat_Data_Pack/clean')
      : path.join(__dirname, '../Sahulat_Data_Pack/clean');

    const rawCustomers = await readCSV(path.join(packDir, 'customers.csv'));
    const rawProviders = await readCSV(path.join(packDir, 'providers.csv'));
    const rawServices = await readCSV(path.join(packDir, 'services.csv'));

    const createdProviders = [demoProvider];
    for (let i = 0; i < Math.min(rawProviders.length, 10); i++) {
      const p = rawProviders[i];
      const email = p.email || `provider${i + 1}@sahulat.pk`;
      if (email === 'provider@sahulat.pk') continue;
      const doc = await User.create({
        externalId: p.provider_id || p.id || `PRV-${i + 1}`,
        name: p.name || p.full_name || `Provider ${i + 1}`,
        email,
        password: hashedPassword,
        role: 'provider',
        area: p.area || p.city_area || 'Nazimabad',
        walletBalance: 1000,
        providerProfile: {
          category: i % 2 === 0 ? 'Home Services' : 'Health',
          bio: p.specialty || p.bio || 'Verified Sahulat Partner',
          documentUrl: 'https://cloudinary.com',
          verificationStatus: i < 7 ? 'verified' : 'pending'
        }
      });
      if (doc.providerProfile.verificationStatus === 'verified') createdProviders.push(doc);
    }

    for (let i = 0; i < Math.min(rawCustomers.length, 15); i++) {
      const c = rawCustomers[i];
      const email = c.email || `customer${i + 1}@sahulat.pk`;
      if (email === 'customer@sahulat.pk') continue;
      await User.create({
        externalId: c.customer_id || c.id || `CUST-${i + 1}`,
        name: c.name || c.full_name || `Customer ${i + 1}`,
        email,
        password: hashedPassword,
        role: 'customer',
        area: c.area || c.city_area || 'Clifton',
        walletBalance: 10000
      });
    }

    // 3. Seed Services
    const servicesToInsert = [
      {
        provider: demoProvider._id,
        title: 'Split AC Master Service & Gas Check',
        category: 'Home Services',
        description: 'Complete indoor & outdoor AC pressure wash and cooling diagnostics.',
        price: 2500,
        area: 'Gulshan-e-Iqbal'
      },
      {
        provider: demoProvider._id,
        title: 'UPS & Home Electrical Wiring Repair',
        category: 'Home Services',
        description: 'Breaker box inspection, inverter setup, and short-circuit repair.',
        price: 1800,
        area: 'PECHS'
      },
      {
        provider: createdProviders[createdProviders.length - 1]._id,
        title: 'Home Nursing & IV Drip Care',
        category: 'Health',
        description: 'Certified nurse visit for vitals check, injection, or post-op care.',
        price: 3000,
        area: 'DHA'
      },
      {
        provider: createdProviders[createdProviders.length - 1]._id,
        title: 'Full Body Lab Sample Collection at Home',
        category: 'Health',
        description: 'Safe home blood & diagnostic sample collection with digital report.',
        price: 2200,
        area: 'Clifton'
      }
    ];

    rawServices.forEach((s, idx) => {
      const assignedProvider = createdProviders[idx % createdProviders.length];
      servicesToInsert.push({
        externalId: s.service_id || s.id,
        provider: assignedProvider._id,
        title: s.service_name || s.title || s.name || `Sahulat Service ${idx + 1}`,
        category: (s.category || '').toLowerCase().includes('health') ? 'Health' : 'Home Services',
        description: s.description || 'Standard Sahulat guaranteed service.',
        price: Number(s.base_price || s.price || 2000),
        area: s.area || assignedProvider.area
      });
    });

    const seededServices = await Service.insertMany(servicesToInsert);

    // 4. Create 1 Initial Booking (SH-2026-0001)
    await Booking.create({
      trackingNumber: 'SH-2026-0001',
      customer: demoCustomer._id,
      provider: demoProvider._id,
      service: seededServices[0]._id,
      scheduledDate: new Date(Date.now() + 86400000),
      address: 'House 42-B, Block 13-D, Gulshan-e-Iqbal, Karachi',
      area: 'Gulshan-e-Iqbal',
      amount: seededServices[0].price,
      currentStatus: 'Requested',
      statusHistory: [
        {
          status: 'Requested',
          updatedBy: demoCustomer._id,
          note: 'Initial booking created'
        }
      ]
    });

    console.log('🎉 Database Seeded Successfully!');
    console.log('Admin Login:    admin@sahulat.pk    / Password@123');
    console.log('Provider Login: provider@sahulat.pk / Password@123');
    console.log('Customer Login: customer@sahulat.pk / Password@123');
    process.exit();
  } catch (error) {
    console.error('❌ Seeding Error:', error);
    process.exit(1);
  }
};

seedDatabase();

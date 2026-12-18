const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../Models/user');

dotenv.config({
    path: path.join(__dirname, '..', '.env'),
    quiet: true,
});

const seedUsers = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        const defaults = [
            {
                name: 'Anandhu Saji(Admin)',
                email: 'anandhusajiedamattathil2007@gmail.com',
                mobile: '9747065524',
                pin: '5524',
                role: 'admin',
            },
            {
                name: 'Sajimon E.K',
                email: 'kinjumonsajimon@gmail.com',
                mobile: '9747065528',
                pin: '5528',
                role: 'member',
            },
        ];

        for (const account of defaults) {
            const exists = await User.findOne({ email: account.email });
            if (!exists) {
                await User.create(account);
                console.log(
                    `Seeded ${account.role}: ${account.email} (PIN: ${account.pin})`
                );
            } else {
                console.log(`Already exists: ${account.email}`);
            }
        }

        await mongoose.disconnect();
        process.exit(0);
    } catch (error) {
        console.error('Seed failed:', error.message);
        process.exit(1);
    }
};

seedUsers();

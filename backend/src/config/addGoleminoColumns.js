const db = require('../database');

try {
    console.log('Adding Golemino columns to user_profile...');

    db.exec(`
    ALTER TABLE user_profile ADD COLUMN last_golemino_interaction DATETIME DEFAULT CURRENT_TIMESTAMP;
    ALTER TABLE user_profile ADD COLUMN golemino_status TEXT DEFAULT 'healthy'; -- healthy, sick
  `);

    console.log('Columns added successfully.');
} catch (error) {
    if (error.message.includes('duplicate column')) {
        console.log('Columns already exist.');
    } else {
        console.error('Error migrating database:', error);
    }
}

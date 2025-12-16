import db from './database.js';

try {
    console.log('🔄 Incorporating Education Module tables...');

    db.exec(`
    CREATE TABLE IF NOT EXISTS user_education_progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        topic_id TEXT NOT NULL,
        completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        brotos_earned INTEGER DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE(user_id, topic_id)
    );
  `);

    console.log('✅ Education table created successfully.');
} catch (error) {
    console.error('❌ Error creating education table:', error);
}

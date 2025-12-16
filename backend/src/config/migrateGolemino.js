import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const db = new Database(join(__dirname, '../../database.sqlite'));

console.log('🔄 Migrating database for Golemino Pet Module...');

try {
    // Check if columns already exist
    const tableInfo = db.prepare("PRAGMA table_info(user_profile)").all();
    const columnNames = tableInfo.map(col => col.name);

    if (!columnNames.includes('golemino_phase')) {
        console.log('  Adding Golemino columns to user_profile...');

        db.exec(`
            ALTER TABLE user_profile ADD COLUMN golemino_phase TEXT DEFAULT 'baby';
        `);
        db.exec(`
            ALTER TABLE user_profile ADD COLUMN golemino_health INTEGER DEFAULT 100;
        `);
        db.exec(`
            ALTER TABLE user_profile ADD COLUMN golemino_status TEXT DEFAULT 'healthy';
        `);
        db.exec(`
            ALTER TABLE user_profile ADD COLUMN last_golemino_interaction DATETIME;
        `);
        db.exec(`
            ALTER TABLE user_profile ADD COLUMN golemino_fed_count INTEGER DEFAULT 0;
        `);

        // Update last_golemino_interaction for existing users
        db.exec(`
            UPDATE user_profile 
            SET last_golemino_interaction = CURRENT_TIMESTAMP 
            WHERE last_golemino_interaction IS NULL;
        `);

        console.log('  ✓ Golemino columns added successfully');
    } else {
        console.log('  ✓ Golemino columns already exist');
    }

    // Check if evolution history table exists
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='golemino_evolution_history'").all();

    if (tables.length === 0) {
        console.log('  Creating golemino_evolution_history table...');

        db.exec(`
            CREATE TABLE golemino_evolution_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                from_phase TEXT NOT NULL,
                to_phase TEXT NOT NULL,
                brotos_spent INTEGER NOT NULL,
                evolved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);

        console.log('  ✓ Evolution history table created');
    } else {
        console.log('  ✓ Evolution history table already exists');
    }

    console.log('✅ Migration completed successfully!');
    console.log('🔄 Please restart the backend server for changes to take effect.');

} catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
}

db.close();

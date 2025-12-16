import db from './database.js';

console.log('🔄 Starting database adjustments...');

try {
    // 1. Remove activity_type column from challenges
    // SQLite supports DROP COLUMN in newer versions. If this fails, we catch it.
    try {
        console.log('  Dropping activity_type column...');
        db.prepare('ALTER TABLE challenges DROP COLUMN activity_type').run();
        console.log('  ✓ Column dropped');
    } catch (err) {
        console.warn('  ! Could not drop column (might not be supported in this SQLite version or already dropped). Ignoring.', err.message);
    }

    // 2. Add progress tracking columns to user_missions
    console.log('  Adding progress columns to user_missions...');

    try {
        db.prepare('ALTER TABLE user_missions ADD COLUMN current_progress INTEGER DEFAULT 0').run();
        db.prepare('ALTER TABLE user_missions ADD COLUMN target_progress INTEGER DEFAULT 1').run();
        db.prepare('ALTER TABLE user_missions ADD COLUMN last_check_in DATE').run(); // To prevent multiple checks per day
        console.log('  ✓ Progress columns added');
    } catch (err) {
        console.warn('  ! Columns might already check or error:', err.message);
    }

    // 3. Clear existing missions to reset with new logic
    console.log('  Clearing current missions to apply new structure...');
    db.prepare('DELETE FROM user_missions').run();

    // 4. Update challenges duration validation
    // Make sure we have 7 days for the weekly missions we added
    db.prepare("UPDATE challenges SET duration_days = 7 WHERE mission_type = 'weekly'").run();

    console.log('✅ Adjustments database migration completed!');

} catch (error) {
    console.error('❌ Migration failed:', error);
}

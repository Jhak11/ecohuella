import db from '../config/database.js';

export const completeTopic = (req, res) => {
    const { topicId } = req.body;
    const userId = req.user.userId;
    const REWARD_AMOUNT = 50; // Brotos for completing a topic

    if (!topicId) {
        return res.status(400).json({ error: 'Topic ID is required' });
    }

    try {
        // Check if already completed
        const existing = db.prepare('SELECT id FROM user_education_progress WHERE user_id = ? AND topic_id = ?').get(userId, topicId);

        if (existing) {
            return res.json({
                success: true,
                firstTime: false,
                message: 'Topic already completed',
                brotosEarned: 0
            });
        }

        // Transaction: Mark as complete & Add Brotos
        const transaction = db.transaction(() => {
            db.prepare(`
                INSERT INTO user_education_progress (user_id, topic_id, brotos_earned)
                VALUES (?, ?, ?)
            `).run(userId, topicId, REWARD_AMOUNT);

            db.prepare(`
                UPDATE user_profile 
                SET coins = coins + ? 
                WHERE user_id = ?
            `).run(REWARD_AMOUNT, userId);
        });

        transaction();

        res.json({
            success: true,
            firstTime: true,
            message: 'Topic completed! Brotos awarded.',
            brotosEarned: REWARD_AMOUNT
        });

    } catch (error) {
        console.error('Error completing topic:', error);
        res.status(500).json({ error: 'Failed to complete topic' });
    }
};

export const getProgress = (req, res) => {
    const userId = req.user.userId;

    try {
        const completedTopics = db.prepare('SELECT topic_id, completed_at FROM user_education_progress WHERE user_id = ?').all(userId);
        res.json(completedTopics);
    } catch (error) {
        console.error('Error getting education progress:', error);
        res.status(500).json({ error: 'Failed to get progress' });
    }
};

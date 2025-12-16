import db from '../config/database.js';

/**
 * Gamification Service
 * Handles all gamification logic: XP, levels, ranks, rewards
 */

/**
 * Calculate user level based on experience
 */
export function calculateLevel(experience) {
    const levels = db.prepare(`
    SELECT level, experience_required 
    FROM levels 
    WHERE experience_required <= ? 
    ORDER BY level DESC 
    LIMIT 1
  `).get(experience);

    return levels ? levels.level : 1;
}

/**
 * Get next level information
 */
export function getNextLevelInfo(currentLevel) {
    const nextLevel = db.prepare(`
    SELECT level, experience_required, coins_reward
    FROM levels
    WHERE level > ?
    ORDER BY level ASC
    LIMIT 1
  `).get(currentLevel);

    return nextLevel;
}

/**
 * Calculate user rank based on level and missions completed
 */
export function calculateRank(level, missionsCompleted) {
    const rank = db.prepare(`
    SELECT name, icon, color, description
    FROM ranks
    WHERE min_level <= ? AND min_missions <= ?
    ORDER BY min_level DESC, min_missions DESC
    LIMIT 1
  `).get(level, missionsCompleted);

    return rank || { name: 'Semilla', icon: '🌱', color: '#8BC34A', description: 'Estás comenzando tu viaje ecológico' };
}

/**
 * Add experience to user and handle level ups
 */
export function addExperience(userId, xpAmount, source = 'unknown') {
    const profile = db.prepare('SELECT level, experience FROM user_profile WHERE user_id = ?').get(userId);

    if (!profile) {
        throw new Error('User profile not found');
    }

    const newExperience = profile.experience + xpAmount;
    const newLevel = calculateLevel(newExperience);
    const leveledUp = newLevel > profile.level;

    // Update profile
    db.prepare(`
    UPDATE user_profile 
    SET experience = ?, level = ?, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ?
  `).run(newExperience, newLevel, userId);

    // Record reward
    db.prepare(`
    INSERT INTO rewards_history (user_id, reward_type, reward_source, amount, description)
    VALUES (?, 'xp', ?, ?, ?)
  `).run(userId, source, xpAmount, `Ganaste ${xpAmount} XP`);

    // If leveled up, grant level rewards
    if (leveledUp) {
        const levelReward = db.prepare('SELECT coins_reward FROM levels WHERE level = ?').get(newLevel);
        if (levelReward && levelReward.coins_reward > 0) {
            addCoins(userId, levelReward.coins_reward, 'level_up');
        }

        // Check for level badges
        checkAndUnlockBadges(userId);
    }

    return {
        newExperience,
        newLevel,
        leveledUp,
        xpGained: xpAmount
    };
}

/**
 * Add coins to user
 */
export function addCoins(userId, coinAmount, source = 'unknown') {
    const profile = db.prepare('SELECT coins FROM user_profile WHERE user_id = ?').get(userId);

    if (!profile) {
        throw new Error('User profile not found');
    }

    const newCoins = profile.coins + coinAmount;

    db.prepare(`
    UPDATE user_profile 
    SET coins = ?, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ?
  `).run(newCoins, userId);

    // Record reward
    db.prepare(`
    INSERT INTO rewards_history (user_id, reward_type, reward_source, amount, description)
    VALUES (?, 'coins', ?, ?, ?)
  `).run(userId, source, coinAmount, `Ganaste ${coinAmount} monedas`);

    return newCoins;
}

/**
 * Update user rank based on current stats
 */
export function updateUserRank(userId) {
    const profile = db.prepare(`
    SELECT level, total_missions_completed 
    FROM user_profile 
    WHERE user_id = ?
  `).get(userId);

    if (!profile) {
        throw new Error('User profile not found');
    }

    const newRank = calculateRank(profile.level, profile.total_missions_completed);

    db.prepare(`
    UPDATE user_profile 
    SET rank = ?, rank_icon = ?, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ?
  `).run(newRank.name, newRank.icon, userId);

    return newRank;
}

/**
 * Check and unlock badges for user
 */
export function checkAndUnlockBadges(userId) {
    const profile = db.prepare(`
    SELECT level, total_missions_completed, streak_days
    FROM user_profile
    WHERE user_id = ?
  `).get(userId);

    if (!profile) return [];

    // Get questionnaire count
    const questionnaireCount = db.prepare(`
    SELECT COUNT(*) as count 
    FROM questionnaire_results 
    WHERE user_id = ?
  `).get(userId);

    // Get all badges
    const badges = db.prepare('SELECT * FROM badges WHERE is_active = 1').all();

    const unlockedBadges = [];

    for (const badge of badges) {
        // Check if already unlocked
        const alreadyUnlocked = db.prepare(`
      SELECT id FROM user_badges 
      WHERE user_id = ? AND badge_id = ?
    `).get(userId, badge.id);

        if (alreadyUnlocked) continue;

        // Parse unlock condition
        const condition = JSON.parse(badge.unlock_condition);
        let shouldUnlock = false;

        if (condition.missions_completed && profile.total_missions_completed >= condition.missions_completed) {
            shouldUnlock = true;
        } else if (condition.level && profile.level >= condition.level) {
            shouldUnlock = true;
        } else if (condition.streak_days && profile.streak_days >= condition.streak_days) {
            shouldUnlock = true;
        } else if (condition.questionnaire_completed && questionnaireCount.count >= condition.questionnaire_completed) {
            shouldUnlock = true;
        }

        if (shouldUnlock) {
            // Unlock badge
            db.prepare(`
        INSERT INTO user_badges (user_id, badge_id)
        VALUES (?, ?)
      `).run(userId, badge.id);

            // Grant bonus rewards
            if (badge.xp_bonus > 0) {
                addExperience(userId, badge.xp_bonus, 'badge_unlock');
            }
            if (badge.coins_bonus > 0) {
                addCoins(userId, badge.coins_bonus, 'badge_unlock');
            }

            unlockedBadges.push(badge);
        }
    }

    return unlockedBadges;
}

/**
 * Update streak for user
 */
export function updateStreak(userId) {
    const profile = db.prepare(`
    SELECT streak_days, last_activity_date 
    FROM user_profile 
    WHERE user_id = ?
  `).get(userId);

    if (!profile) return 0;

    const today = new Date().toISOString().split('T')[0];
    const lastActivity = profile.last_activity_date;

    let newStreak = profile.streak_days;

    if (!lastActivity) {
        // First activity
        newStreak = 1;
    } else {
        const lastDate = new Date(lastActivity);
        const todayDate = new Date(today);
        const diffDays = Math.floor((todayDate - lastDate) / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
            // Same day, no change
            return newStreak;
        } else if (diffDays === 1) {
            // Consecutive day
            newStreak += 1;
        } else {
            // Streak broken
            newStreak = 1;
        }
    }

    db.prepare(`
    UPDATE user_profile 
    SET streak_days = ?, last_activity_date = ?, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ?
  `).run(newStreak, today, userId);

    // Check for streak badges
    checkAndUnlockBadges(userId);

    return newStreak;
}

/**
 * Get user's gamification stats
 */
export function getUserStats(userId) {
    const profile = db.prepare(`
    SELECT * FROM user_profile WHERE user_id = ?
  `).get(userId);

    if (!profile) return null;

    // Get next level info
    const nextLevel = getNextLevelInfo(profile.level);

    // Get badges
    const badges = db.prepare(`
    SELECT b.*, ub.unlocked_at, ub.is_equipped
    FROM badges b
    JOIN user_badges ub ON b.id = ub.badge_id
    WHERE ub.user_id = ?
    ORDER BY ub.unlocked_at DESC
  `).all(userId);

    // Get active missions count
    const activeMissions = db.prepare(`
    SELECT COUNT(*) as count 
    FROM user_missions 
    WHERE user_id = ? AND status = 'active'
  `).get(userId);

    // Calculate progress to next level
    const currentLevelXP = db.prepare(`
    SELECT experience_required 
    FROM levels 
    WHERE level = ?
  `).get(profile.level);

    const progressToNextLevel = nextLevel ?
        ((profile.experience - currentLevelXP.experience_required) /
            (nextLevel.experience_required - currentLevelXP.experience_required) * 100) : 100;

    return {
        ...profile,
        nextLevel,
        badges,
        activeMissionsCount: activeMissions.count,
        progressToNextLevel: Math.min(100, Math.max(0, progressToNextLevel))
    };
}

export default {
    calculateLevel,
    getNextLevelInfo,
    calculateRank,
    addExperience,
    addCoins,
    updateUserRank,
    checkAndUnlockBadges,
    updateStreak,
    getUserStats
};

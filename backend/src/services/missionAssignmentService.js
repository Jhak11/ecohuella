import db from '../config/database.js';

/**
 * Mission Assignment Service
 * Intelligent assignment based on user preferences and behavior
 */

/**
 * Get or create user mission preferences
 */
export function getUserPreferences(userId) {
  let prefs = db.prepare(`
    SELECT * FROM user_mission_preferences WHERE user_id = ?
  `).get(userId);

  if (!prefs) {
    // Create default preferences
    db.prepare(`
      INSERT INTO user_mission_preferences (user_id)
      VALUES (?)
    `).run(userId);

    prefs = db.prepare(`
      SELECT * FROM user_mission_preferences WHERE user_id = ?
    `).get(userId);
  }

  return prefs;
}

/**
 * Decision tree to select mission difficulty
 * Based on user experience and completion rate
 */
export function selectMissionDifficulty(userPrefs) {
  const isNewUser = userPrefs.total_missions_completed < 5;
  const completionRate = userPrefs.completion_rate || 0;

  if (isNewUser) {
    // New users start with easy missions
    return 'easy';
  } else {
    if (completionRate >= 0.7) {
      // High performers get medium/hard missions
      return Math.random() > 0.5 ? 'medium' : 'hard';
    } else if (completionRate >= 0.4) {
      // Average performers get easy/medium
      return Math.random() > 0.5 ? 'easy' : 'medium';
    } else {
      // Low performers stick to easy
      return 'easy';
    }
  }
}

/**
 * Get category with least completions (for mandatory mission)
 */
export function getLeastCompletedCategory(userPrefs) {
  const categories = [
    { id: 1, count: userPrefs.energy_completed },
    { id: 2, count: userPrefs.water_completed },
    { id: 3, count: userPrefs.transport_completed },
    { id: 4, count: userPrefs.food_completed },
    { id: 5, count: userPrefs.waste_completed }
  ];

  // Sort by count ascending
  categories.sort((a, b) => a.count - b.count);

  return categories[0].id;
}

/**
 * Get priority order of categories (least completed first)
 */
export function getCategoryPriority(userPrefs) {
  const categories = [
    { id: 1, count: userPrefs.energy_completed },
    { id: 2, count: userPrefs.water_completed },
    { id: 3, count: userPrefs.transport_completed },
    { id: 4, count: userPrefs.food_completed },
    { id: 5, count: userPrefs.waste_completed }
  ];

  // Sort by count ascending, then randomize ties
  categories.sort((a, b) => {
    if (a.count === b.count) return Math.random() - 0.5;
    return a.count - b.count;
  });

  return categories.map(c => c.id);
}

/**
 * Get missions assigned in last N days
 */
export function getRecentMissionIds(userId, days = 7) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);

  const missions = db.prepare(`
    SELECT DISTINCT challenge_id
    FROM user_missions
    WHERE user_id = ? AND pool_date >= ?
  `).all(userId, cutoffDate.toISOString().split('T')[0]);

  return missions.map(m => m.challenge_id);
}

/**
 * Generate daily mandatory mission
 */
export function generateMandatoryMission(userId) {
  const prefs = getUserPreferences(userId);
  const categoryId = getLeastCompletedCategory(prefs);
  const difficulty = selectMissionDifficulty(prefs);
  const recentIds = getRecentMissionIds(userId, 3); // Avoid last 3 days

  // Get a mission from the least completed category
  let mission = db.prepare(`
    SELECT * FROM challenges
    WHERE category_id = ?
      AND difficulty = ?
      AND mission_type = 'daily'
      AND is_active = 1
      AND id NOT IN (${recentIds.length > 0 ? recentIds.join(',') : '0'})
    ORDER BY RANDOM()
    LIMIT 1
  `).get(categoryId, difficulty);

  // Fallback: Any difficulty if preferred not found
  if (!mission) {
    mission = db.prepare(`
      SELECT * FROM challenges
      WHERE category_id = ?
        AND mission_type = 'daily'
        AND is_active = 1
        AND id NOT IN (${recentIds.length > 0 ? recentIds.join(',') : '0'})
      ORDER BY RANDOM()
      LIMIT 1
    `).get(categoryId);
  }

  return mission;
}

/**
 * Generate pool of 3 optional daily missions
 */
export function generateDailyPool(userId) {
  const prefs = getUserPreferences(userId);
  const difficulty = selectMissionDifficulty(prefs);
  const categoryPriority = getCategoryPriority(prefs);
  const recentIds = getRecentMissionIds(userId, 7); // Avoid last 7 days

  // Simplified Logic: 3 Random missions, preferably from different categories
  // 1. Try to get 3 unique missions
  const pool = [];
  const usedIds = new Set(recentIds);

  // Categories to try (randomize order)
  const shuffledCategories = categoryPriority.sort(() => 0.5 - Math.random());

  for (let i = 0; i < 5 && pool.length < 3; i++) {
    // Try getting a mission from a category (or random if we ran out of specific prefs)
    let query = `
            SELECT * FROM challenges 
            WHERE mission_type = 'daily' 
            AND is_active = 1 
            AND id NOT IN (${Array.from(usedIds).join(',') || '0'})
            ORDER BY RANDOM() 
            LIMIT 1
        `;

    // If we still have categories to try, add filter
    if (i < shuffledCategories.length) {
      const categoryId = shuffledCategories[i];
      // Try specific difficulty first
      let specificMission = db.prepare(`
                SELECT * FROM challenges 
                WHERE category_id = ? 
                AND difficulty = ?
                AND mission_type = 'daily' 
                AND is_active = 1 
                AND id NOT IN (${Array.from(usedIds).join(',') || '0'})
                ORDER BY RANDOM() 
                LIMIT 1
             `).get(categoryId, difficulty);

      if (specificMission) {
        pool.push(specificMission);
        usedIds.add(specificMission.id);
        continue;
      }
    }

    // Fallback: Just get ANY valid daily mission
    const fallback = db.prepare(query).get();
    if (fallback) {
      pool.push(fallback);
      usedIds.add(fallback.id);
    } else {
      // If we can't find ANY mission, the DB is likely empty or everything is in 'recentIds'
      // We can break or try clearing 'recentIds' check if really desperate, but let's assume DB has content
      break;
    }
  }

  return pool;
}

/**
 * Generate pool of weekly missions (Random)
 */
export function generateWeeklyPool(userId) {
  const recentIds = getRecentMissionIds(userId, 30); // Avoid last month

  // Completely random selection for weekly, ignoring difficulty preference as requested
  const pool = db.prepare(`
    SELECT * FROM challenges
    WHERE mission_type = 'weekly'
      AND is_active = 1
      AND id NOT IN (${recentIds.length > 0 ? recentIds.join(',') : '0'})
    ORDER BY RANDOM()
    LIMIT 1
  `).all();

  return pool;
}

/**
 * Assign daily missions to user
 * Called automatically at 00:00 or manually
 */
export function assignDailyMissions(userId) {
  // Use local date string for pool_date
  // Important: ensure consistent local date usage
  const now = new Date();
  // Get YYYY-MM-DD in local time
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const poolDate = `${year}-${month}-${day}`;

  // Check if already assigned today
  const existing = db.prepare(`
    SELECT COUNT(*) as count FROM user_missions
    WHERE user_id = ? AND pool_date = ? AND mission_type = 'daily'
  `).get(userId, poolDate);

  if (existing.count > 0) {
    return { message: 'Missions already assigned for today' };
  }

  // Generate missions
  const mandatory = generateMandatoryMission(userId);
  const pool = generateDailyPool(userId);

  const insertStmt = db.prepare(`
    INSERT INTO user_missions (user_id, challenge_id, mission_type, is_mandatory, pool_date, expires_at, target_progress)
    VALUES (?, ?, 'daily', ?, ?, ?, 1)
  `);

  // Expires at end of today local time
  const expiresAt = new Date();
  expiresAt.setHours(23, 59, 59, 999);

  // Assign mandatory mission
  if (mandatory) {
    insertStmt.run(userId, mandatory.id, 1, poolDate, expiresAt.toISOString());
  }

  // Assign pool missions (not accepted yet)
  pool.forEach(mission => {
    insertStmt.run(userId, mission.id, 0, poolDate, expiresAt.toISOString());
  });

  // Update user preferences
  db.prepare(`
    UPDATE user_mission_preferences
    SET total_missions_assigned = total_missions_assigned + ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ?
  `).run(1 + pool.length, userId);

  return {
    mandatory,
    pool,
    expiresAt: expiresAt.toISOString()
  };
}

/**
 * Assign weekly missions to user
 * Called automatically on Sundays at 00:00 or manually
 */
export function assignWeeklyMissions(userId) {
  const today = new Date();

  // Calculate start of week (Sunday)
  const dayOfWeek = today.getDay(); // 0 is Sunday
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - dayOfWeek);
  startOfWeek.setHours(0, 0, 0, 0);

  const year = startOfWeek.getFullYear();
  const month = String(startOfWeek.getMonth() + 1).padStart(2, '0');
  const day = String(startOfWeek.getDate()).padStart(2, '0');
  const poolDate = `${year}-${month}-${day}`;

  // Check if already assigned this week
  const existing = db.prepare(`
    SELECT COUNT(*) as count FROM user_missions
    WHERE user_id = ? AND pool_date = ? AND mission_type = 'weekly'
  `).get(userId, poolDate);

  if (existing.count > 0) {
    return { message: 'Missions already assigned for this week' };
  }

  // Generate weekly pool
  const pool = generateWeeklyPool(userId);

  const insertStmt = db.prepare(`
    INSERT INTO user_missions (user_id, challenge_id, mission_type, is_mandatory, pool_date, expires_at, target_progress)
    VALUES (?, ?, 'weekly', 0, ?, ?, 7)
  `);

  // Expires at end of Saturday (6 days after Sunday)
  const expiresAt = new Date(startOfWeek);
  expiresAt.setDate(startOfWeek.getDate() + 6);
  expiresAt.setHours(23, 59, 59, 999);

  pool.forEach(mission => {
    insertStmt.run(userId, mission.id, poolDate, expiresAt.toISOString());
  });

  return {
    pool,
    expiresAt: expiresAt.toISOString()
  };
}

/**
 * Update user preferences after mission completion
 */
export function updatePreferencesAfterCompletion(userId, categoryId) {
  const categoryMap = {
    1: 'energy_completed',
    2: 'water_completed',
    3: 'transport_completed',
    4: 'food_completed',
    5: 'waste_completed'
  };

  const column = categoryMap[categoryId];

  if (column) {
    db.prepare(`
      UPDATE user_mission_preferences
      SET ${column} = ${column} + 1,
          total_missions_completed = total_missions_completed + 1,
          completion_rate = CAST(total_missions_completed + 1 AS REAL) / CAST(total_missions_assigned AS REAL),
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ?
    `).run(userId);
  }
}

export default {
  getUserPreferences,
  selectMissionDifficulty,
  getLeastCompletedCategory,
  getCategoryPriority,
  getRecentMissionIds,
  generateMandatoryMission,
  generateDailyPool,
  generateWeeklyPool,
  assignDailyMissions,
  assignWeeklyMissions,
  updatePreferencesAfterCompletion
};

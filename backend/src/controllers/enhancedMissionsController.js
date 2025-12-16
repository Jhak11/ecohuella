import db from '../config/database.js';
import * as gamificationService from '../services/gamificationService.js';
import * as assignmentService from '../services/missionAssignmentService.js';

/**
 * Get today's missions (mandatory + pool)
 */
export async function getTodayMissions(req, res) {
    try {
        const userId = req.user.userId;
        // Use local YYYY-MM-DD to match assignment service
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const today = `${year}-${month}-${day}`;

        // Get or assign today's missions
        let missions = db.prepare(`
      SELECT 
        um.*,
        c.title,
        c.description,
        c.difficulty,
        c.xp_reward,
        c.coins_reward,
        c.co2_impact,
        c.direct_benefits,
        cc.name as category_name,
        cc.icon as category_icon,
        cc.color as category_color
      FROM user_missions um
      JOIN challenges c ON um.challenge_id = c.id
      JOIN challenge_categories cc ON c.category_id = cc.id
      WHERE um.user_id = ? 
        AND um.pool_date = ? 
        AND um.mission_type = 'daily'
        AND um.mission_type = 'daily'
        -- We want all statuses to show history
    `).all(userId, today);

        // If no missions for today, assign them
        if (missions.length === 0) {
            const assigned = assignmentService.assignDailyMissions(userId);

            // Fetch the newly assigned missions
            missions = db.prepare(`
        SELECT 
          um.*,
          c.title,
          c.description,
          c.difficulty,
          c.xp_reward,
          c.coins_reward,
          c.co2_impact,
          c.direct_benefits,
          cc.name as category_name,
          cc.icon as category_icon,
          cc.color as category_color
        FROM user_missions um
        JOIN challenges c ON um.challenge_id = c.id
        JOIN challenge_categories cc ON c.category_id = cc.id
        WHERE um.user_id = ? 
          AND um.pool_date = ? 
          AND um.mission_type = 'daily'
      `).all(userId, today);
        }

        // Parse direct_benefits JSON
        missions = missions.map(m => ({
            ...m,
            direct_benefits: m.direct_benefits ? JSON.parse(m.direct_benefits) : {}
        }));

        // Separate mandatory and pool
        const mandatory = missions.find(m => m.is_mandatory === 1);
        const pool = missions.filter(m => m.is_mandatory === 0);

        // Calculate time remaining
        // Calculate time remaining using explicit local time end-of-day
        const expiresAt = new Date(year, month - 1, day, 23, 59, 59, 999);

        const nowMs = new Date().getTime();
        const expiresMs = expiresAt.getTime();
        const hoursRemaining = Math.max(0, Math.floor((expiresMs - nowMs) / (1000 * 60 * 60)));

        res.json({
            mandatory,
            pool,
            expiresAt: expiresAt.toISOString(),
            hoursRemaining
        });
    } catch (error) {
        console.error('Get today missions error:', error);
        res.status(500).json({ error: 'Error al obtener misiones del día' });
    }
}

/**
 * Get this week's missions
 */
export async function getWeeklyMissions(req, res) {
    try {
        const userId = req.user.userId;
        const today = new Date();
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - today.getDay());
        const weekStartStr = weekStart.toISOString().split('T')[0];

        // Get or assign this week's missions
        let missions = db.prepare(`
      SELECT 
        um.*,
        c.title,
        c.description,
        c.difficulty,
        c.xp_reward,
        c.coins_reward,
        c.co2_impact,
        c.direct_benefits,
        cc.name as category_name,
        cc.icon as category_icon,
        cc.color as category_color
      FROM user_missions um
      JOIN challenges c ON um.challenge_id = c.id
      JOIN challenge_categories cc ON c.category_id = cc.id
      WHERE um.user_id = ? 
        AND um.pool_date = ? 
        AND um.mission_type = 'weekly'
    `).all(userId, weekStartStr);

        // If no missions for this week, assign them
        if (missions.length === 0) {
            assignmentService.assignWeeklyMissions(userId);

            missions = db.prepare(`
        SELECT 
          um.*,
          c.title,
          c.description,
          c.difficulty,
          c.xp_reward,
          c.coins_reward,
          c.co2_impact,
          c.direct_benefits,
          cc.name as category_name,
          cc.icon as category_icon,
          cc.color as category_color
        FROM user_missions um
        JOIN challenges c ON um.challenge_id = c.id
        JOIN challenge_categories cc ON c.category_id = cc.id
        WHERE um.user_id = ? 
          AND um.pool_date = ? 
          AND um.mission_type = 'weekly'
      `).all(userId, weekStartStr);
        }

        // Parse direct_benefits JSON
        missions = missions.map(m => ({
            ...m,
            direct_benefits: m.direct_benefits ? JSON.parse(m.direct_benefits) : {}
        }));

        // Calculate time remaining
        const expiresAt = new Date(weekStart);
        expiresAt.setDate(expiresAt.getDate() + 7);
        expiresAt.setHours(23, 59, 59);
        const now = new Date();
        const daysRemaining = Math.max(0, Math.floor((expiresAt - now) / (1000 * 60 * 60 * 24)));

        res.json({
            pool: missions,
            expiresAt: expiresAt.toISOString(),
            daysRemaining
        });
    } catch (error) {
        console.error('Get weekly missions error:', error);
        res.status(500).json({ error: 'Error al obtener misiones semanales' });
    }
}

/**
 * Accept a mission from the pool
 */
export async function acceptMission(req, res) {
    try {
        const userId = req.user.userId;
        const { missionId } = req.params;

        // Check if mission exists and belongs to user
        const mission = db.prepare(`
      SELECT * FROM user_missions
      WHERE id = ? AND user_id = ? AND status = 'active' AND is_mandatory = 0
    `).get(missionId, userId);

        if (!mission) {
            return res.status(404).json({ error: 'Misión no encontrada' });
        }

        // Mark as accepted
        db.prepare(`
      UPDATE user_missions
      SET accepted_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(missionId);

        res.json({ message: 'Misión aceptada' });
    } catch (error) {
        console.error('Accept mission error:', error);
        res.status(500).json({ error: 'Error al aceptar misión' });
    }
}

/**
 * Increment mission progress (Check-in for daily/weekly missions)
 */
export async function incrementMissionProgress(req, res) {
    try {
        const userId = req.user.userId;
        const { missionId } = req.params;

        const mission = db.prepare(`
            SELECT um.*, c.duration_days 
            FROM user_missions um
            JOIN challenges c ON um.challenge_id = c.id
            WHERE um.id = ? AND um.user_id = ? AND um.status = 'active'
        `).get(missionId, userId);

        if (!mission) {
            return res.status(404).json({ error: 'Misión no encontrada o no activa' });
        }

        // Check date validation to prevent multiple check-ins same day
        const today = new Date().toISOString().split('T')[0];
        if (mission.last_check_in === today) {
            return res.status(400).json({ error: 'Ya registraste el progreso de hoy' });
        }

        // Update progress
        const newProgress = (mission.current_progress || 0) + 1;

        db.prepare(`
            UPDATE user_missions 
            SET current_progress = ?, 
                last_check_in = ?
            WHERE id = ?
        `).run(newProgress, today, missionId);

        // Check if fully completed
        // For weekly missions, target is usually duration_days (7)
        // For daily missions, target is 1
        const target = mission.target_progress || 1;

        let completed = false;
        let rewards = null;

        if (newProgress >= target) {
            // Auto complete if progress target reached
            completed = true;
            // Call internal completion logic re-using the code would be better, but for now let's return a flag
            // Actually, let's just complete it here logic to keep it simple or redirect
            // Reuse logic is best but we need response. Let's rely on frontend calling complete or handle it here
            // Handling here is better UX for auto-completion upon last check-in
        }

        res.json({
            message: 'Progreso registrado',
            progress: newProgress,
            target: target,
            completed: completed
        });

    } catch (error) {
        console.error('Increment progress error:', error);
        res.status(500).json({ error: 'Error al registrar progreso' });
    }
}

/**
 * Complete a mission
 */
export async function completeMission(req, res) {
    try {
        const userId = req.user.userId;
        const { missionId } = req.params;

        // Get mission with challenge details
        const mission = db.prepare(`
      SELECT um.*, c.xp_reward, c.coins_reward, c.co2_impact, c.category_id
      FROM user_missions um
      JOIN challenges c ON um.challenge_id = c.id
      WHERE um.id = ? AND um.user_id = ? AND um.status = 'active'
    `).get(missionId, userId);

        if (!mission) {
            return res.status(404).json({ error: 'Misión no encontrada o ya completada' });
        }

        // Update mission status
        db.prepare(`
      UPDATE user_missions 
      SET status = 'completed', 
          completed_at = CURRENT_TIMESTAMP,
          xp_earned = ?,
          coins_earned = ?
      WHERE id = ?
    `).run(mission.xp_reward, mission.coins_reward, missionId);

        // Add to mission history
        db.prepare(`
      INSERT INTO mission_history (user_id, challenge_id, completed_at, xp_earned, coins_earned, co2_saved)
      VALUES (?, ?, CURRENT_TIMESTAMP, ?, ?, ?)
    `).run(userId, mission.challenge_id, mission.xp_reward, mission.coins_reward, mission.co2_impact);

        // Update user profile stats
        db.prepare(`
      UPDATE user_profile 
      SET total_missions_completed = total_missions_completed + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ?
    `).run(userId);

        // Update user preferences
        assignmentService.updatePreferencesAfterCompletion(userId, mission.category_id);

        // Grant rewards
        const xpResult = gamificationService.addExperience(userId, mission.xp_reward, 'mission');
        gamificationService.addCoins(userId, mission.coins_reward, 'mission');

        // Update streak
        const newStreak = gamificationService.updateStreak(userId);

        // Update rank
        const newRank = gamificationService.updateUserRank(userId);

        // Check for new badges
        const newBadges = gamificationService.checkAndUnlockBadges(userId);

        res.json({
            message: '¡Misión completada!',
            rewards: {
                xp: mission.xp_reward,
                coins: mission.coins_reward,
                co2_saved: mission.co2_impact,
                leveledUp: xpResult.leveledUp,
                newLevel: xpResult.newLevel,
                newStreak,
                newRank,
                newBadges
            }
        });
    } catch (error) {
        console.error('Complete mission error:', error);
        res.status(500).json({ error: 'Error al completar misión' });
    }
}

/**
 * Get/Update user mission preferences
 */
export async function getPreferences(req, res) {
    try {
        const userId = req.user.userId;
        const prefs = assignmentService.getUserPreferences(userId);
        res.json(prefs);
    } catch (error) {
        console.error('Get preferences error:', error);
        res.status(500).json({ error: 'Error al obtener preferencias' });
    }
}

export async function updatePreferences(req, res) {
    try {
        const userId = req.user.userId;
        const { time_availability, zone_type } = req.body;

        db.prepare(`
      UPDATE user_mission_preferences
      SET time_availability = ?,
          zone_type = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ?
    `).run(time_availability, zone_type, userId);

        const prefs = assignmentService.getUserPreferences(userId);
        res.json(prefs);
    } catch (error) {
        console.error('Update preferences error:', error);
        res.status(500).json({ error: 'Error al actualizar preferencias' });
    }
}


/**
 * Refresh daily missions pool (Cost: Brotos)
 */
export async function refreshDailyPool(req, res) {
    try {
        const userId = req.user.userId;
        const REFRESH_COST = 20;

        // Check balance
        const user = db.prepare('SELECT coins FROM user_profile WHERE user_id = ?').get(userId);
        if (!user || user.coins < REFRESH_COST) {
            return res.status(400).json({ error: `Necesitas ${REFRESH_COST} Brotos para refrescar.` });
        }

        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const today = `${year}-${month}-${day}`;

        // DB Transaction
        db.transaction(() => {
            // Deduct coins
            db.prepare('UPDATE user_profile SET coins = coins - ? WHERE user_id = ?').run(REFRESH_COST, userId);

            // Delete existing pool missions (Active but NOT accepted, type daily, not mandatory)
            // Note: If accepted_at IS NULL it means it's still in the pool
            db.prepare(`
                DELETE FROM user_missions 
                WHERE user_id = ? 
                  AND mission_type = 'daily' 
                  AND is_mandatory = 0 
                  AND pool_date = ? 
                  AND accepted_at IS NULL
            `).run(userId, today);

            // Re-generate pool
            const newPool = assignmentService.generateDailyPool(userId);

            // Insert new missions
            const insertStmt = db.prepare(`
                INSERT INTO user_missions (user_id, challenge_id, mission_type, is_mandatory, pool_date, expires_at, target_progress)
                VALUES (?, ?, 'daily', ?, ?, ?, 1)
            `);

            const expiresAt = new Date(now);
            expiresAt.setHours(23, 59, 59, 999);

            newPool.forEach(mission => {
                insertStmt.run(userId, mission.id, 0, today, expiresAt.toISOString());
            });

            // Force update preferences to count this re-roll? Optional.
        })();

        // Return new pool for frontend update
        const refreshedMissions = db.prepare(`
            SELECT 
                um.*,
                c.title,
                c.description,
                c.difficulty,
                c.xp_reward,
                c.coins_reward,
                c.co2_impact,
                c.direct_benefits,
                cc.name as category_name,
                cc.icon as category_icon,
                cc.color as category_color
            FROM user_missions um
            JOIN challenges c ON um.challenge_id = c.id
            JOIN challenge_categories cc ON c.category_id = cc.id
            WHERE um.user_id = ? 
              AND um.pool_date = ? 
              AND um.mission_type = 'daily'
              AND um.is_mandatory = 0
              AND um.accepted_at IS NULL
        `).all(userId, today);

        // Parse benefits
        const parsedMissions = refreshedMissions.map(m => ({
            ...m,
            direct_benefits: m.direct_benefits ? JSON.parse(m.direct_benefits) : {}
        }));

        res.json({
            message: 'Misiones refrescadas',
            pool: parsedMissions,
            newBalance: user.coins - REFRESH_COST
        });

    } catch (error) {
        console.error('Refresh pool error:', error);
        res.status(500).json({ error: 'Error al refrescar misiones' });
    }
}

// Keep old endpoints for backward compatibility
export { getAvailableChallenges, getActiveMissions, getMissionHistory, assignChallenge, skipMission, getCategories, getDailyMissions } from './missionsController.js';

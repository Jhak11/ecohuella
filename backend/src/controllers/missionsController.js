import db from '../config/database.js';
import * as gamificationService from '../services/gamificationService.js';

/**
 * Get available challenges for user
 */
export async function getAvailableChallenges(req, res) {
    try {
        const userId = req.user.userId;
        const { category_id } = req.query;

        let query = `
      SELECT c.*, cc.name as category_name, cc.icon as category_icon, cc.color as category_color
      FROM challenges c
      JOIN challenge_categories cc ON c.category_id = cc.id
      WHERE c.is_active = 1
    `;

        const params = [];

        if (category_id) {
            query += ' AND c.category_id = ?';
            params.push(category_id);
        }

        query += ' ORDER BY c.difficulty, c.xp_reward DESC';

        const challenges = db.prepare(query).all(...params);

        res.json(challenges);
    } catch (error) {
        console.error('Get available challenges error:', error);
        res.status(500).json({ error: 'Error al obtener retos disponibles' });
    }
}

/**
 * Get user's active missions
 */
export async function getActiveMissions(req, res) {
    try {
        const userId = req.user.userId;

        const missions = db.prepare(`
      SELECT 
        um.*,
        c.title,
        c.description,
        c.difficulty,
        c.xp_reward,
        c.coins_reward,
        c.co2_impact,
        cc.name as category_name,
        cc.icon as category_icon,
        cc.color as category_color
      FROM user_missions um
      JOIN challenges c ON um.challenge_id = c.id
      JOIN challenge_categories cc ON c.category_id = cc.id
      WHERE um.user_id = ? AND um.status = 'active'
      ORDER BY um.assigned_at DESC
    `).all(userId);

        res.json(missions);
    } catch (error) {
        console.error('Get active missions error:', error);
        res.status(500).json({ error: 'Error al obtener misiones activas' });
    }
}

/**
 * Get mission history
 */
export async function getMissionHistory(req, res) {
    try {
        const userId = req.user.userId;
        const { limit = 20 } = req.query;

        const history = db.prepare(`
      SELECT 
        mh.*,
        c.title,
        c.description,
        cc.name as category_name,
        cc.icon as category_icon
      FROM mission_history mh
      JOIN challenges c ON mh.challenge_id = c.id
      JOIN challenge_categories cc ON c.category_id = cc.id
      WHERE mh.user_id = ?
      ORDER BY mh.completed_at DESC
      LIMIT ?
    `).all(userId, parseInt(limit));

        res.json(history);
    } catch (error) {
        console.error('Get mission history error:', error);
        res.status(500).json({ error: 'Error al obtener historial de misiones' });
    }
}

/**
 * Get mission heatmap data (GitHub style)
 */
export async function getMissionHeatmap(req, res) {
    try {
        const userId = req.user.userId;

        // Group by date (YYYY-MM-DD) count
        const heatmap = db.prepare(`
            SELECT 
                strftime('%Y-%m-%d', completed_at) as date,
                COUNT(*) as count
            FROM mission_history
            WHERE user_id = ?
            AND completed_at >= date('now', '-365 days')
            GROUP BY date
        `).all(userId);

        // Convert to object map for easy lookup { "2023-10-25": 5 }
        const heatmapMap = {};
        heatmap.forEach(item => {
            heatmapMap[item.date] = item.count;
        });

        res.json(heatmapMap);
    } catch (error) {
        console.error('Get mission heatmap error:', error);
        res.status(500).json({ error: 'Error al obtener mapa de calor' });
    }
}

/**
 * Assign a challenge to user
 */
export async function assignChallenge(req, res) {
    try {
        const userId = req.user.userId;
        const { challengeId } = req.params;

        // Check if challenge exists
        const challenge = db.prepare('SELECT * FROM challenges WHERE id = ? AND is_active = 1').get(challengeId);

        if (!challenge) {
            return res.status(404).json({ error: 'Reto no encontrado' });
        }

        // Check if user already has this mission active
        const existingMission = db.prepare(`
      SELECT id FROM user_missions 
      WHERE user_id = ? AND challenge_id = ? AND status = 'active'
    `).get(userId, challengeId);

        if (existingMission) {
            return res.status(400).json({ error: 'Ya tienes esta misión activa' });
        }

        // Calculate expiration date
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + challenge.duration_days);

        // Assign mission
        const result = db.prepare(`
      INSERT INTO user_missions (user_id, challenge_id, expires_at)
      VALUES (?, ?, ?)
    `).run(userId, challengeId, expiresAt.toISOString());

        // Get the created mission
        const mission = db.prepare(`
      SELECT 
        um.*,
        c.title,
        c.description,
        c.xp_reward,
        c.coins_reward,
        cc.name as category_name,
        cc.icon as category_icon
      FROM user_missions um
      JOIN challenges c ON um.challenge_id = c.id
      JOIN challenge_categories cc ON c.category_id = cc.id
      WHERE um.id = ?
    `).get(result.lastInsertRowid);

        res.status(201).json(mission);
    } catch (error) {
        console.error('Assign challenge error:', error);
        res.status(500).json({ error: 'Error al asignar misión' });
    }
}

/**
 * Complete a mission
 */
export async function completeMission(req, res) {
    try {
        const userId = req.user.userId;
        const { missionId } = req.params;

        // Get mission
        const mission = db.prepare(`
      SELECT um.*, c.xp_reward, c.coins_reward, c.co2_impact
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
            message: 'Misión completada exitosamente',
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
 * Skip a mission
 */
export async function skipMission(req, res) {
    try {
        const userId = req.user.userId;
        const { missionId } = req.params;

        const result = db.prepare(`
      UPDATE user_missions 
      SET status = 'skipped'
      WHERE id = ? AND user_id = ? AND status = 'active'
    `).run(missionId, userId);

        if (result.changes === 0) {
            return res.status(404).json({ error: 'Misión no encontrada' });
        }

        res.json({ message: 'Misión omitida' });
    } catch (error) {
        console.error('Skip mission error:', error);
        res.status(500).json({ error: 'Error al omitir misión' });
    }
}

/**
 * Get challenge categories
 */
export async function getCategories(req, res) {
    try {
        const categories = db.prepare('SELECT * FROM challenge_categories').all();
        res.json(categories);
    } catch (error) {
        console.error('Get categories error:', error);
        res.status(500).json({ error: 'Error al obtener categorías' });
    }
}

/**
 * Get daily recommended missions
 */
export async function getDailyMissions(req, res) {
    try {
        const userId = req.user.userId;

        // Get 3 random challenges from different categories
        const dailyMissions = db.prepare(`
      SELECT c.*, cc.name as category_name, cc.icon as category_icon, cc.color as category_color
      FROM challenges c
      JOIN challenge_categories cc ON c.category_id = cc.id
      WHERE c.is_active = 1
      AND c.id NOT IN (
        SELECT challenge_id FROM user_missions 
        WHERE user_id = ? AND status = 'active'
      )
      ORDER BY RANDOM()
      LIMIT 3
    `).all(userId);

        res.json(dailyMissions);
    } catch (error) {
        console.error('Get daily missions error:', error);
        res.status(500).json({ error: 'Error al obtener misiones diarias' });
    }
}

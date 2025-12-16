import db from '../config/database.js';

// Get user profile
export function getProfile(req, res) {
    try {
        const user = db.prepare(`
      SELECT id, email, name, avatar, age, regional_footprint, created_at
      FROM users WHERE id = ?
    `).get(req.user.userId);

        if (!user) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        res.json(user);
    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({ error: 'Error al obtener perfil' });
    }
}

// Update user profile
export function updateProfile(req, res) {
    try {
        const { name, avatar, age } = req.body;
        const userId = req.user.userId;

        // Build update query dynamically
        const updates = [];
        const values = [];

        if (name !== undefined) {
            updates.push('name = ?');
            values.push(name);
        }
        if (avatar !== undefined) {
            updates.push('avatar = ?');
            values.push(avatar);
        }
        if (age !== undefined) {
            updates.push('age = ?');
            values.push(age);
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No hay datos para actualizar' });
        }

        values.push(userId);

        db.prepare(`
      UPDATE users SET ${updates.join(', ')}
      WHERE id = ?
    `).run(...values);

        // Get updated user
        const user = db.prepare(`
      SELECT id, email, name, avatar, age, regional_footprint, created_at
      FROM users WHERE id = ?
    `).get(userId);

        res.json(user);
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ error: 'Error al actualizar perfil' });
    }
}

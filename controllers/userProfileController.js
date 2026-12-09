const { db } = require('../db.js');

const retrieveMyProfile = async (req, res) => {
    try {
        const [users] = await db.query(
            'SELECT id, name, email, role, created_at FROM users WHERE id = ? AND status = ?',
            [req.user.id, 'active']
        );

        if (users.length === 0) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        return res.status(200).json({
            data: users[0]
        });

    } catch (error) {
        return res.status(500).json({
            message: 'Database error'
        });
    }
};

const updateMyProfile = async (req, res) => {
    const { name, email } = req.body || {};

    if (typeof name !== 'string' || !name.trim() ||
        typeof email !== 'string' || !email.trim()) {
        return res.status(400).json({
            message: 'Name and email are required'
        });
    }

    if (name.trim().length > 120 ||
        email.trim().length > 255 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return res.status(400).json({
            message: 'Invalid name or email'
        });
    }

    try {
        const [result] = await db.query(
            'UPDATE users SET name = ?, email = ? WHERE id = ? AND status = ?',
            [name.trim(), email.trim().toLowerCase(),
             req.user.id, 'active']
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        return res.status(200).json({
            message: 'Profile updated successfully'
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Email already exists'
            });
        }

        return res.status(500).json({
            message: 'Database error'
        });
    }
};

module.exports = {
    retrieveMyProfile,
    updateMyProfile
};  
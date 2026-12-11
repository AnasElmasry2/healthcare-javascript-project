
const { db } = require('../db.js');

const createRating = async (req, res) => {
  const { appointment_id, stars } = req.body || {};
  const patientId = req.user.id;

  if (!Number.isInteger(appointment_id) || appointment_id <= 0 ||
      !Number.isInteger(stars) || stars < 1 || stars > 5) {
    return res.status(400).json({
      message: 'Valid appointment ID and stars from 1 to 5 required'
    });
  }

  try {
    const [appointments] = await db.query(
      `SELECT a.id, dc.doctor_id
       FROM appointments a
       JOIN doctor_clinics dc ON a.doctor_clinic_id = dc.id
       WHERE a.id = ?
       AND a.patient_id = ?
       AND a.status = 'completed'
       AND TIMESTAMP(a.appointment_date, a.end_time) <= NOW()`,
      [appointment_id, patientId]
    );

    if (appointments.length === 0) {
      return res.status(404).json({
        message: 'Completed appointment not found'
      });
    }

    const [result] = await db.query(
      `INSERT INTO ratings
       (appointment_id, patient_id, doctor_id, stars)
       VALUES (?, ?, ?, ?)`,
      [appointment_id, patientId, appointments[0].doctor_id, stars]
    );

    return res.status(201).json({
      message: 'Rating created successfully',
      id: result.insertId
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'Appointment already rated'
      });
    }

    return res.status(500).json({
      message: 'Database error'
    });
  }
};

const retrieveDoctorRatings = async (req, res) => {
  const doctorId = req.params.id;

  try {
    const [doctors] = await db.query(
      'SELECT id FROM doctors WHERE id = ? AND is_active = TRUE',
      [doctorId]
    );

    if (doctors.length === 0) {
      return res.status(404).json({
        message: 'Doctor not found'
      });
    }

    const [ratings] = await db.query(
      'SELECT stars FROM ratings WHERE doctor_id = ? AND status = ?',
      [doctorId, 'visible']
    );

    let total = 0;
    let average = null;

    for (const rating of ratings) {
      total = total + rating.stars;
    }

    if (ratings.length > 0) {
      average = (total / ratings.length).toFixed(1);
    }

    return res.status(200).json({
      data: {
        total_ratings: ratings.length,
        average_rating: average
      }
    });

  } catch (error) {
    return res.status(500).json({
      message: 'Database error'
    });
  }
};

const updateRating = async (req, res) => {
  const { stars } = req.body || {};

  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return res.status(400).json({
      message: 'Stars must be between 1 and 5'
    });
  }

  try {
    const [result] = await db.query(
      `UPDATE ratings SET stars = ?
       WHERE id = ? AND patient_id = ?
       AND status = 'visible'`,
      [stars, req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Editable rating not found'
      });
    }

    return res.status(200).json({
      message: 'Rating updated successfully'
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Database error'
    });
  }
};

const deleteRating = async (req, res) => {
  try {
    const [result] = await db.query(
      `DELETE FROM ratings
       WHERE id = ? AND patient_id = ?
       AND status = 'visible'`,
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Deletable rating not found'
      });
    }

    return res.status(200).json({
      message: 'Rating deleted successfully'
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Database error'
    });
  }
};

const moderateRating = async (req, res) => {
  const { status, moderation_reason } = req.body || {};

  if (status !== 'visible' && status !== 'hidden') {
    return res.status(400).json({
      message: 'Invalid rating status'
    });
  }

  if (status === 'hidden' &&
      (typeof moderation_reason !== 'string' ||
       !moderation_reason.trim() ||
       moderation_reason.length > 255)) {
    return res.status(400).json({
      message: 'Valid moderation reason required'
    });
  }

  try {
    const [result] = await db.query(
      `UPDATE ratings
       SET status = ?, moderation_reason = ?
       WHERE id = ?`,
      [
        status,
        status === 'hidden' ? moderation_reason.trim() : null,
        req.params.id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Rating not found'
      });
    }

    return res.status(200).json({
      message: 'Rating status updated successfully'
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Database error'
    });
  }
};

module.exports = {
  createRating,
  retrieveDoctorRatings,
  updateRating,
  deleteRating,
  moderateRating
};

const { db } = require('../db.js');

const validSchedule = (day, start, end, slot) => {
  if (!Number.isInteger(day) || day < 0 || day > 6) {
    return false;
  }

  if (!Number.isInteger(slot) || slot <= 0) {
    return false;
  }

  const timeFormat = /^([01]\d|2[0-3]):[0-5]\d$/;

  if (typeof start !== 'string' || typeof end !== 'string') {
    return false;
  }

  if (!timeFormat.test(start) || !timeFormat.test(end)) {
    return false;
  }

  const startParts = start.split(':');
  const endParts = end.split(':');

  const startMinutes = Number(startParts[0]) * 60 + Number(startParts[1]);
  const endMinutes = Number(endParts[0]) * 60 + Number(endParts[1]);

  if (startMinutes >= endMinutes) {
    return false;
  }

  return (endMinutes - startMinutes) % slot === 0;
};

const retrieveAllSchedules = async (req, res) => {
  try {
    const [schedules] = await db.query(
      `SELECT s.*, d.name AS doctor_name, c.name AS clinic_name
       FROM schedules s
       JOIN doctor_clinics dc ON s.doctor_clinic_id = dc.id
       JOIN doctors d ON dc.doctor_id = d.id
       JOIN clinics c ON dc.clinic_id = c.id
       WHERE d.is_active = TRUE AND c.is_active = TRUE
       ORDER BY s.day_of_week, s.start_time`
    );

    return res.status(200).json({
      results: schedules.length,
      data: schedules
    });
  } catch (error) {
    return res.status(500).json({ message: 'Database error' });
  }
};

const retrieveScheduleById = async (req, res) => {
  try {
    const [schedules] = await db.query(
      'SELECT * FROM schedules WHERE id = ?',
      [req.params.id]
    );

    if (schedules.length === 0) {
      return res.status(404).json({
        message: 'Schedule not found'
      });
    }

    return res.status(200).json({
      data: schedules[0]
    });
  } catch (error) {
    return res.status(500).json({ message: 'Database error' });
  }
};

const checkFutureBookings = async (conn, schedule) => {
  const [bookings] = await conn.query(
    `SELECT id FROM appointments
     WHERE doctor_clinic_id = ?
     AND status = 'booked'
     AND appointment_date >= CURDATE()
     AND DAYOFWEEK(appointment_date) - 1 = ?
     LIMIT 1`,
    [schedule.doctor_clinic_id, schedule.day_of_week]
  );

  return bookings.length > 0;
};

const createSchedule = async (req, res) => {
  const {
    doctor_clinic_id,
    day_of_week,
    start_time,
    end_time,
    slot_minutes
  } = req.body || {};

  if (!Number.isSafeInteger(doctor_clinic_id) ||
      doctor_clinic_id <= 0 ||
      !validSchedule(day_of_week, start_time, end_time, slot_minutes)) {
    return res.status(400).json({
      message: 'Invalid schedule information'
    });
  }

  let conn;

  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [doctors] = await conn.query(
      `SELECT d.id FROM doctor_clinics dc
       JOIN doctors d ON dc.doctor_id = d.id
       JOIN clinics c ON dc.clinic_id = c.id
       WHERE dc.id = ?
       AND d.is_active = TRUE
       AND c.is_active = TRUE`,
      [doctor_clinic_id]
    );

    if (doctors.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: 'Active doctor or clinic not found'
      });
    }

    await conn.query(
      'SELECT id FROM doctors WHERE id = ? FOR UPDATE',
      [doctors[0].id]
    );

    const [overlap] = await conn.query(
      `SELECT id FROM schedules
       WHERE doctor_clinic_id = ?
       AND day_of_week = ?
       AND start_time < ?
       AND end_time > ?`,
      [doctor_clinic_id, day_of_week, end_time, start_time]
    );

    if (overlap.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        message: 'Schedule overlaps existing working hours'
      });
    }

    const [result] = await conn.query(
      `INSERT INTO schedules
       (doctor_clinic_id, day_of_week, start_time, end_time, slot_minutes)
       VALUES (?, ?, ?, ?, ?)`,
      [doctor_clinic_id, day_of_week, start_time, end_time, slot_minutes]
    );

    await conn.commit();

    return res.status(201).json({
      message: 'Schedule created successfully',
      id: result.insertId
    });
  } catch (error) {
    if (conn) await conn.rollback();
    return res.status(500).json({ message: 'Database error' });
  } finally {
    if (conn) conn.release();
  }
};

const updateSchedule = async (req, res) => {
  const {
    day_of_week,
    start_time,
    end_time,
    slot_minutes
  } = req.body || {};

  if (!validSchedule(day_of_week, start_time, end_time, slot_minutes)) {
    return res.status(400).json({
      message: 'Invalid schedule information'
    });
  }

  let conn;

  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [schedules] = await conn.query(
      `SELECT s.*, dc.doctor_id
       FROM schedules s
       JOIN doctor_clinics dc ON s.doctor_clinic_id = dc.id
       WHERE s.id = ?`,
      [req.params.id]
    );

    if (schedules.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: 'Schedule not found'
      });
    }

    const schedule = schedules[0];

    await conn.query(
      'SELECT id FROM doctors WHERE id = ? FOR UPDATE',
      [schedule.doctor_id]
    );

    const [current] = await conn.query(
      'SELECT * FROM schedules WHERE id = ? FOR UPDATE',
      [req.params.id]
    );

    if (current.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: 'Schedule not found'
      });
    }

    const hasBookings = await checkFutureBookings(conn, current[0]);

    if (hasBookings) {
      await conn.rollback();
      return res.status(409).json({
        message: 'Cannot update schedule with future bookings'
      });
    }

    const [overlap] = await conn.query(
      `SELECT id FROM schedules
       WHERE doctor_clinic_id = ?
       AND day_of_week = ?
       AND start_time < ?
       AND end_time > ?
       AND id != ?`,
      [
        schedule.doctor_clinic_id,
        day_of_week,
        end_time,
        start_time,
        req.params.id
      ]
    );

    if (overlap.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        message: 'Schedule overlaps existing working hours'
      });
    }

    await conn.query(
      `UPDATE schedules
       SET day_of_week = ?, start_time = ?,
       end_time = ?, slot_minutes = ?
       WHERE id = ?`,
      [day_of_week, start_time, end_time, slot_minutes, req.params.id]
    );

    await conn.commit();

    return res.status(200).json({
      message: 'Schedule updated successfully'
    });
  } catch (error) {
    if (conn) await conn.rollback();
    return res.status(500).json({ message: 'Database error' });
  } finally {
    if (conn) conn.release();
  }
};

const deleteSchedule = async (req, res) => {
  let conn;

  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [schedules] = await conn.query(
      `SELECT s.*, dc.doctor_id
       FROM schedules s
       JOIN doctor_clinics dc ON s.doctor_clinic_id = dc.id
       WHERE s.id = ?`,
      [req.params.id]
    );

    if (schedules.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: 'Schedule not found'
      });
    }

    const schedule = schedules[0];

    await conn.query(
      'SELECT id FROM doctors WHERE id = ? FOR UPDATE',
      [schedule.doctor_id]
    );

    const [current] = await conn.query(
      'SELECT * FROM schedules WHERE id = ? FOR UPDATE',
      [req.params.id]
    );

    if (current.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: 'Schedule not found'
      });
    }

    const hasBookings = await checkFutureBookings(conn, current[0]);

    if (hasBookings) {
      await conn.rollback();
      return res.status(409).json({
        message: 'Cannot delete schedule with future bookings'
      });
    }

    await conn.query(
      'DELETE FROM schedules WHERE id = ?',
      [req.params.id]
    );

    await conn.commit();

    return res.status(200).json({
      message: 'Schedule deleted successfully'
    });
  } catch (error) {
    if (conn) await conn.rollback();
    return res.status(500).json({ message: 'Database error' });
  } finally {
    if (conn) conn.release();
  }
};

module.exports = {
  retrieveAllSchedules,
  retrieveScheduleById,
  createSchedule,
  updateSchedule,
  deleteSchedule
};
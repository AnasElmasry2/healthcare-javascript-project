const { db } = require('../db.js');

const retrieveAvailableSlots = async (req, res) => {
  const doctorId = Number(req.query.doctor_clinic_id);
  const date = req.query.date;

  if (!Number.isSafeInteger(doctorId) || doctorId <= 0 ||
      !date || typeof date !== 'string') {
    return res.status(400).json({ message: 'Invalid information' });
  }

  const selectedDate = new Date(date + 'T00:00:00Z');

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      isNaN(selectedDate.getTime()) ||
      selectedDate.toISOString().slice(0, 10) !== date) {
    return res.status(400).json({ message: 'Invalid date' });
  }

  try {
    const day = selectedDate.getUTCDay();

    const [schedules] = await db.query(
      `SELECT s.*
       FROM schedules s
       JOIN doctor_clinics dc ON s.doctor_clinic_id = dc.id
       JOIN doctors d ON dc.doctor_id = d.id
       JOIN clinics c ON dc.clinic_id = c.id
       WHERE s.doctor_clinic_id = ?
       AND s.day_of_week = ?
       AND d.is_active = TRUE
       AND c.is_active = TRUE`,
      [doctorId, day]
    );

    const [bookings] = await db.query(
      `SELECT start_time, end_time FROM appointments
       WHERE doctor_clinic_id = ?
       AND appointment_date = ?
       AND status = 'booked'`,
      [doctorId, date]
    );

    const slots = [];

    for (const schedule of schedules) {
      let start = schedule.start_time.slice(0, 5);
      const finish = schedule.end_time.slice(0, 5);

      let current = Number(start.slice(0, 2)) * 60 +
                    Number(start.slice(3, 5));

      const end = Number(finish.slice(0, 2)) * 60 +
                  Number(finish.slice(3, 5));

      while (current + schedule.slot_minutes <= end) {
        const next = current + schedule.slot_minutes;

        const startTime =
          String(Math.floor(current / 60)).padStart(2, '0') + ':' +
          String(current % 60).padStart(2, '0');

        const endTime =
          String(Math.floor(next / 60)).padStart(2, '0') + ':' +
          String(next % 60).padStart(2, '0');

        let available = true;

        for (const booking of bookings) {
          if (booking.start_time.slice(0, 5) < endTime &&
              booking.end_time.slice(0, 5) > startTime) {
            available = false;
          }
        }

        if (new Date(date + 'T' + startTime + ':00') <= new Date()) {
          available = false;
        }

        if (available) {
          slots.push({
            start_time: startTime,
            end_time: endTime
          });
        }

        current = next;
      }
    }

    return res.status(200).json({
      results: slots.length,
      data: slots
    });
  } catch (error) {
    return res.status(500).json({ message: 'Database error' });
  }
};

const createAppointment = async (req, res) => {
  const doctorId = Number(req.body.doctor_clinic_id);
  const date = req.body.appointment_date;
  const startTime = req.body.start_time;

  if (!Number.isSafeInteger(doctorId) || doctorId <= 0 ||
      typeof date !== 'string' ||
      typeof startTime !== 'string') {
    return res.status(400).json({ message: 'Invalid information' });
  }

  const selectedDate = new Date(date + 'T00:00:00Z');

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      isNaN(selectedDate.getTime()) ||
      selectedDate.toISOString().slice(0, 10) !== date ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
    return res.status(400).json({ message: 'Invalid date or time' });
  }

  if (new Date(date + 'T' + startTime + ':00') <= new Date()) {
    return res.status(400).json({
      message: 'Cannot book in the past'
    });
  }

  let conn;

  try {
    conn = await db.getConnection();

await conn.query(
  'SET TRANSACTION ISOLATION LEVEL READ COMMITTED'
);

await conn.beginTransaction();

    const [doctors] = await conn.query(
      `SELECT dc.doctor_id
       FROM doctor_clinics dc
       JOIN doctors d ON dc.doctor_id = d.id
       JOIN clinics c ON dc.clinic_id = c.id
       WHERE dc.id = ?
       AND d.is_active = TRUE
       AND c.is_active = TRUE`,
      [doctorId]
    );

    if (doctors.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Doctor not found' });
    }

    await conn.query(
      'SELECT id FROM doctors WHERE id = ? FOR UPDATE',
      [doctors[0].doctor_id]
    );

    const day = selectedDate.getUTCDay();

    const [schedules] = await conn.query(
      `SELECT * FROM schedules
       WHERE doctor_clinic_id = ? AND day_of_week = ?`,
      [doctorId, day]
    );

    let endTime = null;

    const startMinutes =
      Number(startTime.slice(0, 2)) * 60 +
      Number(startTime.slice(3, 5));

    for (const schedule of schedules) {
      const opening =
        Number(schedule.start_time.slice(0, 2)) * 60 +
        Number(schedule.start_time.slice(3, 5));

      const closing =
        Number(schedule.end_time.slice(0, 2)) * 60 +
        Number(schedule.end_time.slice(3, 5));

      const duration = schedule.slot_minutes;

      if (startMinutes >= opening &&
          startMinutes + duration <= closing &&
          (startMinutes - opening) % duration === 0) {
        const finish = startMinutes + duration;

        endTime =
          String(Math.floor(finish / 60)).padStart(2, '0') + ':' +
          String(finish % 60).padStart(2, '0');

        break;
      }
    }

    if (!endTime) {
      await conn.rollback();
      return res.status(400).json({
        message: 'Time is outside doctor working hours'
      });
    }

    const [bookings] = await conn.query(
      `SELECT id FROM appointments
       WHERE doctor_clinic_id = ?
       AND appointment_date = ?
       AND status = 'booked'
       AND start_time < ?
       AND end_time > ?`,
      [doctorId, date, endTime, startTime]
    );

    if (bookings.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        message: 'Appointment already booked'
      });
    }

    const [result] = await conn.query(
      `INSERT INTO appointments
       (patient_id, doctor_clinic_id, appointment_date,
        start_time, end_time)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, doctorId, date, startTime, endTime]
    );

    await conn.commit();

    return res.status(201).json({
      message: 'Appointment booked successfully',
      id: result.insertId
    });
  } catch (error) {
    if (conn) await conn.rollback();
    return res.status(500).json({ message: 'Database error' });
  } finally {
    if (conn) conn.release();
  }
};

const retrieveMyAppointments = async (req, res) => {
  try {
    const [appointments] = await db.query(
      `SELECT a.*, d.name AS doctor_name,
       c.name AS clinic_name,
       r.id AS rating_id,
       r.stars AS rating_stars
       FROM appointments a
       JOIN doctor_clinics dc ON a.doctor_clinic_id = dc.id
       JOIN doctors d ON dc.doctor_id = d.id
       JOIN clinics c ON dc.clinic_id = c.id
       LEFT JOIN ratings r ON a.id = r.appointment_id
       AND a.patient_id = r.patient_id
       WHERE a.patient_id = ?
       ORDER BY a.appointment_date DESC, a.start_time DESC`,
      [req.user.id]
    );

    return res.status(200).json({
      results: appointments.length,
      data: appointments
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Database error'
    });
  }
};

const cancelAppointment = async (req, res) => {
  try {
    const [result] = await db.query(
      `UPDATE appointments
       SET status = 'cancelled'
       WHERE id = ?
       AND patient_id = ?
       AND status = 'booked'
       AND TIMESTAMP(appointment_date, start_time) > NOW()`,
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Active future appointment not found'
      });
    }

    return res.status(200).json({
      message: 'Appointment cancelled successfully'
    });
  } catch (error) {
    return res.status(500).json({ message: 'Database error' });
  }
};

const retrieveAllAppointments = async (req, res) => {
  try {
    const [appointments] = await db.query(
      `SELECT a.*, u.name AS patient_name,
       d.name AS doctor_name, c.name AS clinic_name
       FROM appointments a
       JOIN users u ON a.patient_id = u.id
       JOIN doctor_clinics dc ON a.doctor_clinic_id = dc.id
       JOIN doctors d ON dc.doctor_id = d.id
       JOIN clinics c ON dc.clinic_id = c.id
       ORDER BY a.appointment_date DESC, a.start_time DESC`
    );

    return res.status(200).json({
      results: appointments.length,
      data: appointments
    });
  } catch (error) {
    return res.status(500).json({ message: 'Database error' });
  }
};

const updateAppointmentStatus = async (req, res) => {
  const status = req.body.status;

  if (status !== 'completed' && status !== 'cancelled') {
    return res.status(400).json({
      message: 'Invalid status'
    });
  }

  try {
    const [result] = await db.query(
      `UPDATE appointments
       SET status = ?
       WHERE id = ?
       AND status = 'booked'
       AND (
         ? = 'cancelled'
         OR TIMESTAMP(appointment_date, end_time) <= NOW()
       )`,
      [status, req.params.id, status]
    );

    if (result.affectedRows === 0) {
      const [appointments] = await db.query(
        `SELECT id FROM appointments
         WHERE id = ? AND status = 'booked'`,
        [req.params.id]
      );

      if (appointments.length === 0) {
        return res.status(404).json({
          message: 'Booked appointment not found'
        });
      }

      return res.status(409).json({
        message: 'Cannot complete an appointment before it ends'
      });
    }

    return res.status(200).json({
      message: 'Appointment status updated successfully'
    });

  } catch (error) {
    return res.status(500).json({
      message: 'Database error'
    });
  }
};

module.exports = {
  retrieveAvailableSlots,
  createAppointment,
  retrieveMyAppointments,
  cancelAppointment,
  retrieveAllAppointments,
  updateAppointmentStatus
};
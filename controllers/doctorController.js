
const { db } = require('../db.js');

const validId = (id) => {
  return Number.isSafeInteger(Number(id)) && Number(id) > 0;
};

const retrieveAllDoctors = async (req, res) => {
  const specialtyId = req.query.specialtyId;
  const clinicId = req.query.clinicId;

  if ((specialtyId !== undefined && !validId(specialtyId)) ||
      (clinicId !== undefined && !validId(clinicId))) {
    return res.status(400).json({ message: 'Invalid search filter' });
  }

  try {
    const [doctors] = await db.query(
      `SELECT d.id, d.name, d.specialty_id,
       s.name AS specialty_name, d.bio, d.is_active
       FROM doctors d
       JOIN specialties s ON d.specialty_id = s.id
       LEFT JOIN doctor_clinics dc ON d.id = dc.doctor_id
       LEFT JOIN clinics c ON dc.clinic_id = c.id
       WHERE d.is_active = TRUE
       AND (? IS NULL OR d.specialty_id = ?)
       AND (? IS NULL OR (c.id = ? AND c.is_active = TRUE))
       ORDER BY d.name`,
      [
        specialtyId || null,
        specialtyId || null,
        clinicId || null,
        clinicId || null
      ]
    );

    return res.status(200).json({
      results: doctors.length,
      data: doctors
    });
  } catch (error) {
    return res.status(500).json({ message: 'Database error' });
  }
};

const retrieveDoctorById = async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid doctor ID' });
  }

  try {
    const [doctors] = await db.query(
      `SELECT d.id, d.name, d.specialty_id,
       s.name AS specialty_name, d.bio
       FROM doctors d
       JOIN specialties s ON d.specialty_id = s.id
       WHERE d.id = ? AND d.is_active = TRUE`,
      [req.params.id]
    );

    if (doctors.length === 0) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

const [clinics] = await db.query(
  `SELECT c.id, c.name, c.address, c.phone,
   dc.id AS doctor_clinic_id
   FROM clinics c
   JOIN doctor_clinics dc ON c.id = dc.clinic_id
   WHERE dc.doctor_id = ? AND c.is_active = TRUE`,
  [req.params.id]
); 

    return res.status(200).json({
      data: {
        ...doctors[0],
        clinics
      }
    });
  } catch (error) {
    return res.status(500).json({ message: 'Database error' });
  }
};

const createDoctor = async (req, res) => {
  const { name, specialty_id, bio } = req.body || {};

  if (typeof name !== 'string' || !name.trim() ||
      name.trim().length > 120 || !validId(specialty_id) ||
      (bio != null && typeof bio !== 'string')) {
    return res.status(400).json({
      message: 'Invalid doctor information'
    });
  }

  try {
    const [specialties] = await db.query(
      'SELECT id FROM specialties WHERE id = ?',
      [specialty_id]
    );

    if (specialties.length === 0) {
      return res.status(404).json({ message: 'Specialty not found' });
    }

    const [result] = await db.query(
      'INSERT INTO doctors (name, specialty_id, bio) VALUES (?, ?, ?)',
      [name.trim(), specialty_id, bio || null]
    );

    return res.status(201).json({
      message: 'Doctor created successfully',
      id: result.insertId
    });
  } catch (error) {
    return res.status(500).json({ message: 'Database error' });
  }
};

const updateDoctor = async (req, res) => {
  const { name, specialty_id, bio } = req.body || {};

  if (!validId(req.params.id) ||
      typeof name !== 'string' || !name.trim() ||
      name.trim().length > 120 || !validId(specialty_id) ||
      (bio != null && typeof bio !== 'string')) {
    return res.status(400).json({
      message: 'Invalid doctor information'
    });
  }

  try {
    const [specialties] = await db.query(
      'SELECT id FROM specialties WHERE id = ?',
      [specialty_id]
    );

    if (specialties.length === 0) {
      return res.status(404).json({ message: 'Specialty not found' });
    }

    const [result] = await db.query(
      `UPDATE doctors
       SET name = ?, specialty_id = ?, bio = ?
       WHERE id = ? AND is_active = TRUE`,
      [name.trim(), specialty_id, bio || null, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    return res.status(200).json({
      message: 'Doctor updated successfully'
    });
  } catch (error) {
    return res.status(500).json({ message: 'Database error' });
  }
};

const deactivateDoctor = async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid doctor ID' });
  }

  try {
    const [result] = await db.query(
      'UPDATE doctors SET is_active = FALSE WHERE id = ? AND is_active = TRUE',
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    return res.status(200).json({
      message: 'Doctor deactivated successfully'
    });
  } catch (error) {
    return res.status(500).json({ message: 'Database error' });
  }
};

const assignDoctorToClinic = async (req, res) => {
  const doctorId = req.params.id;
  const clinicId = req.body?.clinic_id;

  if (!validId(doctorId) || !validId(clinicId)) {
    return res.status(400).json({ message: 'Invalid ID' });
  }

  try {
    const [doctors] = await db.query(
      'SELECT id FROM doctors WHERE id = ? AND is_active = TRUE',
      [doctorId]
    );

    const [clinics] = await db.query(
      'SELECT id FROM clinics WHERE id = ? AND is_active = TRUE',
      [clinicId]
    );

    if (doctors.length === 0 || clinics.length === 0) {
      return res.status(404).json({
        message: 'Active doctor or clinic not found'
      });
    }

    const [existing] = await db.query(
      'SELECT id FROM doctor_clinics WHERE doctor_id = ?',
      [doctorId]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        message: 'Doctor is already assigned to a clinic'
      });
    }

    const [result] = await db.query(
      'INSERT INTO doctor_clinics (doctor_id, clinic_id) VALUES (?, ?)',
      [doctorId, clinicId]
    );

    return res.status(201).json({
      message: 'Doctor assigned to clinic successfully',
      id: result.insertId
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'Doctor is already assigned to a clinic'
      });
    }

    return res.status(500).json({ message: 'Database error' });
  }
};

const removeDoctorFromClinic = async (req, res) => {
  const doctorId = req.params.id;
  const clinicId = req.params.clinicId;

  if (!validId(doctorId) || !validId(clinicId)) {
    return res.status(400).json({ message: 'Invalid ID' });
  }

  try {
    const [result] = await db.query(
      'DELETE FROM doctor_clinics WHERE doctor_id = ? AND clinic_id = ?',
      [doctorId, clinicId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    return res.status(200).json({
      message: 'Doctor removed from clinic successfully'
    });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        message: 'Cannot remove assignment with related schedules or appointments'
      });
    }

    return res.status(500).json({ message: 'Database error' });
  }
};

module.exports = {
  retrieveAllDoctors,
  retrieveDoctorById,
  createDoctor,
  updateDoctor,
  deactivateDoctor,
  assignDoctorToClinic,
  removeDoctorFromClinic
}; 
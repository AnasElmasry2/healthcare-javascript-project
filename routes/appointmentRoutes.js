const express = require('express');

const {
  retrieveAvailableSlots,
  createAppointment,
  retrieveMyAppointments,
  cancelAppointment,
  retrieveAllAppointments,
  updateAppointmentStatus
} = require('../controllers/appointmentController.js');

const {
  verifyToken,
  verifyAdmin
} = require('../middlewares/authMiddlewares.js');

const appointmentRouter = express.Router();

appointmentRouter.get('/available', retrieveAvailableSlots);

appointmentRouter.post('/', verifyToken, (req, res, next) => {
  if (req.user.role !== 'patient') {
    return res.status(403).json({ message: 'Patients only' });
  }
  next();
}, createAppointment);

appointmentRouter.get('/my', verifyToken, retrieveMyAppointments);

appointmentRouter.put('/:id/cancel', verifyToken, cancelAppointment);

appointmentRouter.get('/', verifyToken, verifyAdmin, retrieveAllAppointments);

appointmentRouter.put('/:id/status', verifyToken, verifyAdmin, updateAppointmentStatus);

module.exports = appointmentRouter;
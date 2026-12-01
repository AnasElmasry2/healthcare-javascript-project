const express = require('express');

const {
  retrieveAllSchedules,
  retrieveScheduleById,
  createSchedule,
  updateSchedule,
  deleteSchedule
} = require('../controllers/scheduleController.js');

const {
  verifyToken,
  verifyAdmin
} = require('../middlewares/authMiddlewares.js');

const scheduleRouter = express.Router();

scheduleRouter.get('/', retrieveAllSchedules);
scheduleRouter.get('/:id', retrieveScheduleById);

scheduleRouter.post('/', verifyToken, verifyAdmin, createSchedule);
scheduleRouter.put('/:id', verifyToken, verifyAdmin, updateSchedule);
scheduleRouter.delete('/:id', verifyToken, verifyAdmin, deleteSchedule);

module.exports = scheduleRouter;
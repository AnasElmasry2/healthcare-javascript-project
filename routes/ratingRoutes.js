
const express = require('express');

const {
  createRating,
  updateRating,
  deleteRating,
  moderateRating
} = require('../controllers/ratingController.js');

const {
  verifyToken,
  verifyAdmin
} = require('../middlewares/authMiddlewares.js');

const ratingRouter = express.Router();

const verifyPatient = (req, res, next) => {
  if (req.user.role !== 'patient') {
    return res.status(403).json({
      message: 'Patients only'
    });
  }
  next();
};

ratingRouter.post('/', verifyToken, verifyPatient, createRating);

ratingRouter.put('/:id', verifyToken, verifyPatient, updateRating);

ratingRouter.delete('/:id', verifyToken, verifyPatient, deleteRating);

ratingRouter.put('/:id/status', verifyToken, verifyAdmin, moderateRating);

module.exports = ratingRouter;

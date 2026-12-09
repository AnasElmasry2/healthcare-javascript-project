const express = require('express');

const {
    retrieveMyProfile,
    updateMyProfile
} = require('../controllers/userProfileController.js'); 

const {
    verifyToken
} = require('../middlewares/authMiddlewares.js');

const userRouter = express.Router();

userRouter.get('/me', verifyToken, retrieveMyProfile);

userRouter.put('/me', verifyToken, updateMyProfile);

module.exports = userRouter;
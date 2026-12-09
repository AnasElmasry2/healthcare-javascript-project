const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');

const authRouter = require('./routes/authRoutes.js');
const clinicRouter = require('./routes/clinicRoutes.js');
const specialtyRouter = require('./routes/specialtyRoutes.js');
const doctorRouter = require('./routes/doctorRoutes.js');
const scheduleRouter = require('./routes/scheduleRoutes.js');
const appointmentRouter = require('./routes/appointmentRoutes.js'); 
const ratingRouter = require('./routes/ratingRoutes.js');
const userRouter = require('./routes/userRoutes.js');
const app = express();

app.use(express.json());
app.use(cors({
  origin: 'http://127.0.0.1:5500',
  credentials: true
}));

app.use(cookieParser());

app.use('/api/auth', authRouter);
app.use('/api/clinics', clinicRouter); 
app.use('/api/specialties', specialtyRouter);
app.use('/api/doctors', doctorRouter);
app.use('/api/schedules', scheduleRouter);
app.use('/api/appointments', appointmentRouter);
app.use('/api/ratings', ratingRouter);
app.use('/api/users', userRouter);
module.exports = {
  app
};
 
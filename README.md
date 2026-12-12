# Healthcare Appointment Booking System - Backend

1. Project Description:

The Healthcare Appointment Booking System is a web application developed to help patients find doctors, view their working schedules and book medical appointments online.

Patients can register, log in, update their profiles, search for doctors, view available appointment slots, book appointments, cancel appointments and rate doctors after completed appointments.

Administrators can create, update and manage doctors, clinics, specialties, working schedules and appointment statuses.

The backend was developed using Node.js, Express.js and MySQL. It provides a REST API that communicates with the frontend using HTTP requests and JSON responses.

2. Technologies Used:

- JavaScript
- Node.js
- Express.js
- MySQL
- REST API
- JSON
- Git and GitHub

3. Third-Party Libraries:

express: Creates the server and API routes 
mysql2: Connects the backend to the MySQL database
bcrypt: Hashes passwords and verifies login passwords 
jsonwebtoken: Generates and verifies JWT authentication tokens 
cookie-parser: Reads cookies received from the frontend 
cors:Supports communication between the frontend and backend 
dotenv: Loads environment variables from the .env file 
express-rate-limit: Provides request rate-limiting functionality 

4. Project Structure:

- controllers: Contains the application logic and database queries.
- routes: Defines the REST API endpoints.
- middlewares: Contains authentication and authorization middleware.
- utils: Contains input validation and JWT generation functions.
- db.js: Handles the database connection and initialization.
- index.js: Contains application configuration.
- server.js: Starts the backend server.
- package.json: Contains project information and dependencies.
- .gitignore: Excludes private and unnecessary files from Git.

5.  Installation Instructions:

1. Requirements

Make sure the following software is installed:

- Node.js
- npm
- MySQL Server
- Git

2. Clone the Repository

git clone https://github.com/AnasElmasry2/healthcare-javascript-project.git
cd healthcare-javascript-project

3. Install Dependencies
npm install

4. Create the Database

Open MySQL Workbench and execute:
sql
CREATE DATABASE IF NOT EXISTS HEALTHCARE;

5. Configure Environment Variables:

Create a .env file in the backend project folder with the following variables:

DB_NAME=HEALTHCARE
DB_USER=your_mysql_username
DB_PASSWORD=your_mysql_password
HOSTNAME=127.0.0.1
PORT=3000
JWT_SECRET=your_generated_secret
JWT_EXPIRES_IN=1h

these are example values add your own database credentials and a the generated JWT secret.

The .env file must not be uploaded to GitHub.

6. Run the Backend:
bash
node server.js

The backend initializes the required database tables and runs at:

http://127.0.0.1:3000

Main Features:

Patient Features:

- Register, log in and log out.
- View and update account information.
- Search for doctors by specialty and clinic.
- View doctor profiles and working schedules.
- Retrieve available appointment slots.
- Book and cancel appointments.
- View appointment history.
- Rate doctors after completed appointments.

Administrator Features:

- Create and update specialties.
- Manage clinics and doctors.
- Manage doctor-clinic assignments.
- Create, update and delete working schedules.
- View all patient appointments.
- Complete or cancel appointments.

Security Features:

- Password hashing using bcrypt.
- Password strength validation.
- JWT-based authentication.
- One-hour token and cookie expiration.
- Role-based access control.
- Parameterized SQL queries.
- Server-side input validation.
- Duplicate email prevention.
- Authentication event logging.
- Protection against unauthorized appointment access.
- Prevention of overlapping working schedules.
- Prevention of concurrent double-booking using database transactions and row locking.
- Prevention of appointment completion before the appointment ends.
- Protection against schedule modification or deletion when future bookings exist.

The application uses HTTP for local coursework development.

Testing:
The application was tested using Postman, the web browser and MySQL Workbench.
Testing included authentication, authorization, input validation, appointment booking, cancellation, double-booking prevention, schedule management and database verification.

Frontend Repository: 

https://github.com/AnasElmasry2/healthcare-frontend

Developer:
Anas Elmasry
Developed for web development coursework project.
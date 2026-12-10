

\# TeamFlow â€“ Task \& Work Management System



TeamFlow is a web-based Task and Work Management System developed using Python Flask and MySQL. It helps organizations manage employees, teams, projects, tasks, notifications, and problem reports from one centralized platform.



\## Features



\- User Authentication and Role-Based Access Control

\- Dashboard with project and task statistics

\- Employee Management

\- Team Management

\- Project Creation and Management

\- Task Assignment and Status Tracking

\- Task Comments

\- Notifications

\- Help Center and FAQs

\- Problem Reporting and Administrator Responses

\- My Problem Reports Status Tracking

\- Light Mode and Dark Mode



\## Technology Stack



\### Backend

\- Python

\- Flask

\- PyMySQL



\### Frontend

\- HTML5

\- CSS3

\- JavaScript

\- Bootstrap 5.3.3

\- Bootstrap Icons



\### Database

\- MySQL 8.0



\## Project Structure



```text

TeamFlow/

â”‚

â”œâ”€â”€ app/

â”‚   â”œâ”€â”€ routes/

â”‚   â”‚   â”œâ”€â”€ auth\_routes.py

â”‚   â”‚   â”œâ”€â”€ main\_routes.py

â”‚   â”‚   â”œâ”€â”€ notification\_routes.py

â”‚   â”‚   â”œâ”€â”€ problem\_report\_routes.py

â”‚   â”‚   â”œâ”€â”€ project\_routes.py

â”‚   â”‚   â”œâ”€â”€ task\_routes.py

â”‚   â”‚   â”œâ”€â”€ team\_routes.py

â”‚   â”‚   â””â”€â”€ user\_routes.py

â”‚   â”‚

â”‚   â”œâ”€â”€ services/

â”‚   â”‚   â”œâ”€â”€ activity\_service.py

â”‚   â”‚   â”œâ”€â”€ auth\_service.py

â”‚   â”‚   â”œâ”€â”€ dashboard\_service.py

â”‚   â”‚   â”œâ”€â”€ database.py

â”‚   â”‚   â”œâ”€â”€ notification\_service.py

â”‚   â”‚   â”œâ”€â”€ problem\_report\_service.py

â”‚   â”‚   â”œâ”€â”€ project\_service.py

â”‚   â”‚   â”œâ”€â”€ task\_service.py

â”‚   â”‚   â”œâ”€â”€ team\_service.py

â”‚   â”‚   â””â”€â”€ user\_service.py

â”‚   â”‚

â”‚   â”œâ”€â”€ static/

â”‚   â”œâ”€â”€ templates/

â”‚   â””â”€â”€ \_\_init\_\_.py

â”‚

â”œâ”€â”€ config.py

â”œâ”€â”€ run.py

â”œâ”€â”€ requirements.txt

â”œâ”€â”€ .env

â”œâ”€â”€ .gitignore

â””â”€â”€ README.md

```



\## User Roles



TeamFlow supports role-based access for:



\- Admin

\- Manager

\- Team Leader

\- Employee



Each role has permissions based on its responsibilities.



\## Installation and Setup



\### 1. Clone the Repository



```bash

git clone YOUR\_GITHUB\_REPOSITORY\_URL

cd TeamFlow

```



\### 2. Create a Virtual Environment



```bash

python -m venv venv

```



\### 3. Activate Virtual Environment



Windows PowerShell:



```powershell

.\\venv\\Scripts\\Activate.ps1

```



\### 4. Install Dependencies



```bash

pip install -r requirements.txt

```



\### 5. Configure Environment Variables



Create a `.env` file in the project root directory.



Add the following configuration:



```env

SECRET\_KEY=your\_secret\_key

DB\_HOST=localhost

DB\_PORT=3306

DB\_USER=your\_mysql\_username

DB\_PASSWORD=your\_mysql\_password

DB\_NAME=task\_management\_db



\### 6. Create the MySQL Database



Create a MySQL database named:



```sql

CREATE DATABASE task\_management\_db;

```



Import the provided database backup if available:



```bash

mysql -u root -p task\_management\_db < teamflow\_final\_backup.sql

```



\### 7. Run the Application



```bash

python run.py

```



Open the application in your browser:



```text

http://127.0.0.1:5000

```



\## Security



\- Password-based user authentication

\- Role-based authorization

\- Server-side access control

\- Environment variables for database configuration

\- Sensitive files excluded through `.gitignore`



\## Developer



\*\*Saurabh Shivaji Shinde\*\*



B.E. â€“ Information Technology



Sinhgad Academy of Engineering, Pune



\## Project Purpose



TeamFlow was developed as a practical web application to demonstrate Python Flask development, MySQL database integration, REST API development, frontend integration, and role-based access management.
